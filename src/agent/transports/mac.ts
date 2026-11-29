// Mac transport: reads ~/Library/Messages/chat.db and sends with AppleScript (osascript).
// Free, but the Mac must stay on and signed in to Messages, and it can't send tapbacks (so the agent sends none).
// Only group chats listed in the config are touched, and private messages only from members of those groups,
// because the Mac's Apple ID may also be someone's personal account.
// What only a real Mac can confirm is listed in docs/IMESSAGE-FIRST-SEND.md.

import type { Action, Inbound, Person } from "../types";
import { lookup, reactionFromText, remember, type SentRef } from "./reactions";

export interface MacConfig {
  groups: string[]; // chat guids the agent may act in, e.g. "iMessage;+;chat123456789"
  names: Record<string, string>; // handle -> first name (contacts aren't readable from chat.db)
}

/** Minimal SQLite surface (node:sqlite's DatabaseSync fits it). */
export interface Db { prepare(sql: string): { all(...args: unknown[]): unknown[]; get(...args: unknown[]): unknown } }

const APPLE_EPOCH_MS = Date.UTC(2001, 0, 1);

/** Newer macOS leaves message.text empty and keeps the text in an NSAttributedString typedstream. */
export function decodeAttributedBody(blob: Uint8Array | null | undefined): string | null {
  if (!blob) return null;
  const b = Buffer.from(blob);
  const i = b.indexOf("NSString");
  if (i < 0) return null;
  let j = b.indexOf(Buffer.from([0x01, 0x2b]), i);
  if (j < 0) return null;
  j += 2;
  if (j >= b.length) return null;
  // typedstream lengths: one byte, or 0x81 then a 2-byte length, or 0x82 then a 4-byte length (little-endian).
  let n = b[j++];
  if (n === 0x81) { if (j + 2 > b.length) return null; n = b.readUInt16LE(j); j += 2; }
  else if (n === 0x82) { if (j + 4 > b.length) return null; n = b.readUInt32LE(j); j += 4; }
  return b.subarray(j, Math.min(b.length, j + n)).toString("utf8");
}

interface Row {
  ROWID: number; guid: string; text: string | null; attributedBody: Uint8Array | null; is_from_me: number; date_ms: number;
  associated_message_type: number | null; associated_message_guid: string | null; item_type: number | null; handle: string | null;
  chat_guid: string; chat_id: number; style: number; service: string | null; emoji: string | null; edited_ms: number | null;
}

export interface ReadResult {
  inbound: Inbound[];
  /** The chat.db row of each inbound message, so the runner can record each one as handled before sending its replies. */
  rowids: number[];
  /** Members of the groups read whose only handle in chat.db is SMS: their private texts must go through the SMS account. */
  smsOnly: string[];
  /** guid -> edit time (ms since 2001) of messages read already edited, so the same edit isn't handed over again. */
  editedAt: Record<string, number>;
  lastRowid: number;
  ownSent: { guid: string; chat: string; text: string }[];
}

const columnCache = new WeakMap<Db, Map<string, Set<string>>>();
/** Column names of a chat.db table. Messages adds columns across macOS versions, so the query uses only what is there. */
function columns(db: Db, table: string): Set<string> {
  let m = columnCache.get(db);
  if (!m) columnCache.set(db, (m = new Map()));
  let s = m.get(table);
  if (!s) m.set(table, (s = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((r) => r.name))));
  return s;
}

/** Strips the placeholder characters Messages leaves where an attachment or a rich link was. */
const clean = (s: string) => s.replace(/[\uFFFC\uFFFD\u0000]/g, "").trim();

// associated_message_type: 2000 love, 2001 like, 2002 dislike, 2003 laugh, 2004 emphasize, 2005 question, 2006 any emoji
// (newer macOS, the emoji in associated_message_emoji); 3000-3006 remove one; others (stickers, edits) are not messages to
// the agent. Only love, like, emphasize and a positive emoji count as a vote: a dislike or a question on option 2 is not
// a vote for it. item_type other than 0 is a group event (renamed, someone added or left).
const POSITIVE_EMOJI = /^(👍|❤️|❤|‼️|‼|🔥|😍|🙌|💯)/u;
const isVoteTapback = (t: number, emoji: string | null) => t === 2000 || t === 2001 || t === 2004 || (t === 2006 && !!emoji && POSITIVE_EMOJI.test(emoji));

/** New messages since `after`, as Inbound for the agent. Messages the Mac sent come back in `ownSent` (for matching tapbacks to options). */
export function readNew(db: Db, after: number, cfg: MacConfig, sentBook: SentRef[] = []): ReadResult {
  const mc = columns(db, "message");
  const cc = columns(db, "chat");
  const col = (name: string, fallback: string) => (mc.has(name) ? `m.${name}` : fallback);
  // Dates are nanoseconds since 2001 on current macOS (divided in SQL: the raw value is too big for a JS number), seconds on old ones.
  const rows = db.prepare(`
    SELECT m.ROWID, m.guid, m.text, ${col("attributedBody", "NULL")} AS attributedBody, m.is_from_me,
           CASE WHEN m.date > 100000000000 THEN m.date / 1000000 ELSE m.date * 1000 END AS date_ms,
           ${col("associated_message_type", "0")} AS associated_message_type, ${col("associated_message_guid", "NULL")} AS associated_message_guid,
           ${col("item_type", "0")} AS item_type, ${col("associated_message_emoji", "NULL")} AS emoji, ${col("date_edited", "0")} / 1000000 AS edited_ms,
           h.id AS handle, c.guid AS chat_guid, c.ROWID AS chat_id, c.style, ${cc.has("service_name") ? "c.service_name" : "NULL"} AS service
    FROM message m
    JOIN chat_message_join cmj ON cmj.message_id = m.ROWID
    JOIN chat c ON c.ROWID = cmj.chat_id
    LEFT JOIN handle h ON h.ROWID = m.handle_id
    WHERE m.ROWID IN (SELECT ROWID FROM message WHERE ROWID > ? ORDER BY ROWID LIMIT 500)
    ORDER BY m.ROWID`).all(after) as Row[];
  // The limit counts messages, not joined rows, so a message joined to two chats is never split across two reads.
  const out: ReadResult = { inbound: [], rowids: [], lastRowid: after, ownSent: [], smsOnly: [], editedAt: {} };
  const hc = columns(db, "handle");
  const smsOnly = new Set<string>();
  const checked = new Set<string>();
  const markSms = (members: Person[]) => {
    if (!hc.has("service")) return;
    for (const m of members) {
      if (checked.has(m.handle)) continue; // once per read, not once per message
      checked.add(m.handle);
      const services = (db.prepare(`SELECT service FROM handle WHERE id = ?`).all(m.handle) as { service: string | null }[]).map((x) => (x.service ?? "").toUpperCase());
      if (services.length && !services.includes("IMESSAGE")) smsOnly.add(m.handle); // SMS or RCS only
    }
  };
  // One person can have two handle rows (iMessage and SMS) both joined to the group: list them once, or they'd be texted twice.
  const memberCache = new Map<number, Person[]>();
  const membersOf = (chatId: number): Person[] => {
    let m = memberCache.get(chatId);
    if (!m) memberCache.set(chatId, (m = (db.prepare(`SELECT DISTINCT h.id FROM chat_handle_join chj JOIN handle h ON h.ROWID = chj.handle_id WHERE chj.chat_id = ?`).all(chatId) as { id: string }[])
      .map((r) => ({ handle: r.id, name: cfg.names[r.id] ?? "" }))));
    return m.map((p) => ({ ...p }));
  };
  const allowedMembers = new Set<string>();
  for (const g of cfg.groups) {
    const chat = db.prepare(`SELECT ROWID FROM chat WHERE guid = ?`).get(g) as { ROWID: number } | undefined;
    if (chat) for (const m of membersOf(chat.ROWID)) allowedMembers.add(m.handle);
  }
  // One message joined to two chats is handled once, through the chat the agent may act in (a configured group, else a 1:1).
  const rank = (r: Row) => (cfg.groups.includes(r.chat_guid) ? 0 : r.style !== 43 ? 1 : 2);
  const best = new Map<number, Row>();
  for (const r of rows) { const b = best.get(r.ROWID); if (!b || rank(r) < rank(b)) best.set(r.ROWID, r); }
  for (const r of best.values()) {
    out.lastRowid = Math.max(out.lastRowid, r.ROWID);
    if (Number(r.edited_ms) > 0) out.editedAt[r.guid] = Number(r.edited_ms);
    const text = clean(r.text ?? decodeAttributedBody(r.attributedBody) ?? "");
    const isGroup = r.style === 43;
    const assoc = Number(r.associated_message_type ?? 0);
    if (r.is_from_me) { if (!assoc) out.ownSent.push({ guid: r.guid, chat: r.chat_guid, text }); continue; }
    if (!r.handle || Number(r.item_type ?? 0) !== 0) continue;
    if (isGroup && !cfg.groups.includes(r.chat_guid)) continue; // not a group the agent was added to
    if (!isGroup && !allowedMembers.has(r.handle)) continue; // a stranger's 1:1 text: ignored
    const at = APPLE_EPOCH_MS + Number(r.date_ms);
    // RCS (green bubbles on newer macOS) is sent the same way as SMS. UNCONFIRMED: AppleScript's service type name for RCS.
    const sms = /^(SMS|RCS)$/i.test(r.service ?? "") || /^(SMS|RCS);/.test(r.chat_guid);
    const base = { id: r.guid, from: r.handle, at, text, ...(sms ? { sms: true } : {}) };
    if (!isGroup) {
      // A tapback on the agent's private text ("Liked “Hi…”") is not an answer: reading it as one would save the quoted words.
      if (assoc || reactionFromText(text) || !text) continue;
      out.inbound.push({ ...base, thread: { kind: "private", id: r.handle } });
      out.rowids.push(r.ROWID);
      continue;
    }
    const msg: Inbound = { ...base, thread: { kind: "group", id: r.chat_guid }, members: membersOf(r.chat_id), membersComplete: true };
    markSms(msg.members!);
    if (assoc) {
      // Only an added like/love/emphasis counts; taking one back doesn't change a vote (the agent has no "unvote").
      if (!isVoteTapback(assoc, r.emoji) || !r.associated_message_guid) continue;
      msg.reaction = { targetRef: r.associated_message_guid.replace(/^(p:\d+\/|bp:)/, ""), emoji: "👍" };
      msg.text = "";
    } else {
      const tr = reactionFromText(text);
      if (tr) {
        // An SMS member's tapback arrives as text quoting the bubble. Matched to an option it's a vote; otherwise it's dropped.
        const ref = tr.remove || !tr.positive ? null : lookup(sentBook, r.chat_guid, tr.quoted);
        if (!ref) continue;
        msg.reaction = { targetRef: `ref:${ref}`, emoji: "👍" };
        msg.text = "";
      } else if (!text) continue; // a photo or sticker with no words
    }
    out.inbound.push(msg);
    out.rowids.push(r.ROWID);
  }
  out.smsOnly = [...smsOnly];
  return out;
}

const q = (s: string) => '"' + s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

/**
 * The AppleScript for one action, or null (tapbacks can't be sent from AppleScript). A private text to someone seen on
 * SMS goes through the SMS account (needs Text Message Forwarding from an iPhone); everyone else through iMessage.
 */
export function appleScriptFor(a: Action, opts: { sms?: boolean } = {}): string | null {
  if (a.type === "tapback") return null;
  if (a.thread.kind === "group") return `tell application "Messages" to send ${q(a.text)} to chat id ${q(a.thread.id)}`;
  const service = opts.sms ? "SMS" : "iMessage";
  return `tell application "Messages"\nset svc to 1st account whose service type = ${service}\nsend ${q(a.text)} to participant ${q(a.thread.id)} of svc\nend tell`;
}

/**
 * Private texts a member edited after sending (iOS 16+ keeps the row and sets date_edited), newest edit after `sinceMs`.
 * Only private threads: an edited group message is not re-run (it could re-trigger a command). The edited words are read
 * from `text`, then `attributedBody`. UNCONFIRMED on a real Mac: that those columns hold the edited text rather than the
 * original (docs/IMESSAGE-FIRST-SEND.md M9). Returns nothing on a chat.db without date_edited.
 */
export function readEdits(db: Db, sinceMs: number, cfg: MacConfig, handledUpTo = Number.MAX_SAFE_INTEGER, seen: Record<string, number> = {}): { inbound: Inbound[]; lastEditMs: number } {
  const mc = columns(db, "message");
  if (!mc.has("date_edited")) return { inbound: [], lastEditMs: sinceMs };
  const assoc = mc.has("associated_message_type") ? "COALESCE(m.associated_message_type, 0)" : "0";
  // An unsent message also sets date_edited; it is not an answer.
  const retracted = mc.has("date_retracted") ? "COALESCE(m.date_retracted, 0)" : "0";
  // Compared in whole ms in SQL: nanoseconds don't fit a JS number, and a rounded bound could re-read the same edit.
  const rows = db.prepare(`
    SELECT m.ROWID, m.guid, m.text, ${mc.has("attributedBody") ? "m.attributedBody" : "NULL"} AS attributedBody, m.date_edited / 1000000 AS edited_ms, h.id AS handle, c.style
    FROM message m JOIN chat_message_join cmj ON cmj.message_id = m.ROWID JOIN chat c ON c.ROWID = cmj.chat_id LEFT JOIN handle h ON h.ROWID = m.handle_id
    WHERE m.date_edited / 1000000 > ? AND m.ROWID <= ? AND m.is_from_me = 0 AND ${assoc} = 0 AND ${retracted} = 0 AND c.style != 43
    ORDER BY m.date_edited LIMIT 50`).all(Math.max(0, Math.floor(sinceMs - APPLE_EPOCH_MS)), handledUpTo) as { ROWID: number; guid: string; text: string | null; attributedBody: Uint8Array | null; edited_ms: number; handle: string | null; style: number }[];
  const allowed = new Set<string>();
  for (const g of cfg.groups) {
    for (const r of db.prepare(`SELECT h.id FROM chat c JOIN chat_handle_join chj ON chj.chat_id = c.ROWID JOIN handle h ON h.ROWID = chj.handle_id WHERE c.guid = ?`).all(g) as { id: string }[]) allowed.add(r.id);
  }
  const out: Inbound[] = [];
  let last = sinceMs;
  const once = new Set<string>(); // a message joined to two 1:1 chats (iMessage and SMS) is one edit
  for (const r of rows) {
    const at = APPLE_EPOCH_MS + Number(r.edited_ms);
    last = Math.max(last, at);
    if (once.has(r.guid) || (seen[r.guid] ?? -1) >= Number(r.edited_ms)) continue; // this edit was already read
    once.add(r.guid);
    seen[r.guid] = Number(r.edited_ms);
    const text = clean(r.text ?? decodeAttributedBody(r.attributedBody) ?? "");
    if (!r.handle || !allowed.has(r.handle) || !text || reactionFromText(text)) continue;
    out.push({ id: `${r.guid}:edit:${r.edited_ms}`, thread: { kind: "private", id: r.handle }, from: r.handle, text, at });
  }
  return { inbound: out, lastEditMs: last };
}

/** What the runner keeps between cycles (imessage/mac/state/cursor.json). */
export interface MacCursor {
  lastRowid: number;
  refs: Record<string, string>; // guid of a sent option bubble -> the agent's ref for it
  pending: { text: string; chat: string; ref: string }[]; // sent with a ref, not yet seen back in chat.db
  sent?: SentRef[]; // recent option bubbles by text, for tapbacks that arrive as text
  sms?: Record<string, true>; // handles last seen on SMS
  lastEditMs?: number; // newest edit of a private text already handed to the agent
  editSeen?: Record<string, number>; // guid -> the edit already read (as a new message or as an edit), kept short
}

export interface AgentLike { handle(m: Inbound): Promise<Action[]>; tick(): Promise<Action[]>; state?: { stopped?: Record<string, unknown> } }

export interface CycleDeps {
  db: Db;
  cfg: MacConfig;
  cursor: MacCursor;
  agent: AgentLike;
  /** Sends one action; resolves when done or given up (never rejects). */
  send(a: Action, opts: { sms: boolean }): Promise<void>;
  /** Writes the agent state and the cursor to disk. Called after the agent handles a message and before its replies go out. */
  persist(): void;
  dry?: boolean;
  now?: () => number;
}

const REFS_KEPT = 300;
const PENDING_KEPT = 50;

/**
 * One poll: read new rows, run the agent on each, send its replies. Each message is recorded as handled before its
 * replies are sent, so a crash mid-send loses those replies instead of texting anyone twice on restart.
 */
export async function macCycle(d: CycleDeps): Promise<number> {
  const c = d.cursor;
  const handledBefore = c.lastRowid; // edits are read only for messages handled in an earlier cycle
  c.sent ??= [];
  c.sms ??= {};
  const r = readNew(d.db, c.lastRowid, d.cfg, c.sent);
  c.editSeen ??= {};
  Object.assign(c.editSeen, r.editedAt);
  // The agent texts people first, so whether someone is SMS-only is learned from the group's handles, not only from their replies.
  for (const h of r.smsOnly) c.sms[h] = true;
  // Match our own sent option bubbles to their message guids, so a tapback on one counts as a vote for it.
  for (const own of r.ownSent) {
    const i = c.pending.findIndex((p) => p.chat === own.chat && p.text.trim() === own.text);
    if (i >= 0) { c.refs[own.guid] = c.pending[i].ref; c.pending.splice(i, 1); }
  }
  const refKeys = Object.keys(c.refs);
  for (const k of refKeys.slice(0, Math.max(0, refKeys.length - REFS_KEPT))) delete c.refs[k];
  if (c.pending.length > PENDING_KEPT) c.pending.splice(0, c.pending.length - PENDING_KEPT);

  const run = async (actions: Action[]) => {
    for (const a of actions) {
      if (a.type === "text" && a.ref && !d.dry) {
        c.pending.push({ text: a.text, chat: a.thread.id, ref: a.ref });
        remember(c.sent!, a.thread.id, a.text, a.ref);
      }
    }
    d.persist();
    for (const a of actions) await d.send(a, { sms: a.thread.kind === "private" && !!c.sms![a.thread.id] });
  };

  let sent = 0;
  for (let i = 0; i < r.inbound.length; i++) {
    const m = r.inbound[i];
    if (m.thread.kind === "private") { if (m.sms) c.sms[m.from] = true; else delete c.sms[m.from]; }
    if (m.reaction) {
      const t = m.reaction.targetRef;
      const ref = t.startsWith("ref:") ? t.slice(4) : c.refs[t];
      if (!ref) { c.lastRowid = r.rowids[i]; continue; }
      m.reaction.targetRef = ref;
    }
    const actions = await d.agent.handle(m);
    c.lastRowid = r.rowids[i];
    await run(actions);
    sent += actions.length;
  }
  c.lastRowid = r.lastRowid;
  // An edited private answer ("$15" corrected to "$12") reaches the agent as a new private message. Edits made before the
  // runner first started are not replayed.
  c.lastEditMs ??= d.now?.() ?? Date.now();
  const edits = readEdits(d.db, c.lastEditMs, d.cfg, handledBefore, c.editSeen);
  const ek = Object.keys(c.editSeen);
  for (const k of ek.slice(0, Math.max(0, ek.length - 200))) delete c.editSeen[k];
  for (const m of edits.inbound) {
    // Someone who said stop is left alone: an edit to an old answer must not count as texting again.
    if (d.agent.state?.stopped?.[m.from]) { c.lastEditMs = Math.max(c.lastEditMs, m.at); continue; }
    const actions = await d.agent.handle(m);
    c.lastEditMs = Math.max(c.lastEditMs, m.at);
    await run(actions);
    sent += actions.length;
  }
  c.lastEditMs = Math.max(c.lastEditMs, edits.lastEditMs);
  const later = await d.agent.tick();
  await run(later);
  return sent + later.length;
}

/**
 * `run.js --check`: what a non-engineer needs to know before a dry run, read from chat.db without sending anything.
 * Returns lines to print and whether the setup can work. Phone numbers are shown only as their last 4 digits.
 */
export function checkSetup(db: Db, cfg: MacConfig): { ok: boolean; lines: string[] } {
  const lines: string[] = [];
  let ok = true;
  const tail = (h: string) => (h.includes("@") ? h.replace(/^(.).*@/, "$1…@") : "…" + h.replace(/\D/g, "").slice(-4));
  const idOf = (g: string) => (/^(iMessage|SMS|RCS|any);\+;/.test(g) ? g : g.replace(/[^;]+$/, (x) => tail(x))); // a 1:1 id ends in a number
  const cc = columns(db, "chat");
  for (const g of cfg.groups) {
    const chat = db.prepare(`SELECT ROWID, style${cc.has("display_name") ? ", display_name" : ""} FROM chat WHERE guid = ?`).get(g) as { ROWID: number; style: number; display_name?: string | null } | undefined;
    if (!chat) { ok = false; lines.push(`✗ ${idOf(g)}: not found in Messages on this Mac. Send a message in the group from your phone, then copy the id again (step 7).`); continue; }
    if (chat.style !== 43) { ok = false; lines.push(`✗ ${idOf(g)}: this is a one-to-one chat, not a group.`); continue; }
    const members = (db.prepare(`SELECT h.id FROM chat_handle_join chj JOIN handle h ON h.ROWID = chj.handle_id WHERE chj.chat_id = ?`).all(chat.ROWID) as { id: string }[]).map((r) => r.id);
    const unique = [...new Set(members)];
    lines.push(`✓ ${chat.display_name ? `"${chat.display_name}"` : "Unnamed group"}: ${unique.length} people besides Defuse.`);
    const unnamed = unique.filter((h) => !cfg.names[h]);
    if (unnamed.length) lines.push(`  No first name in "names" for ${unnamed.map(tail).join(", ")}; the agent will say "Hi" to them. Optional.`);
    if (unique.length > 12) { ok = false; lines.push(`  ✗ More than 12 people: the agent plans for at most 12.`); }
    if (unique.length < 2) lines.push(`  Only ${unique.length} other person: the plan would be for two, where answers are easy to guess.`);
  }
  if (!cfg.groups.length) { ok = false; lines.push(`✗ No groups in config.json.`); }
  return { ok, lines };
}
