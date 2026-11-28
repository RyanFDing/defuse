// Mac transport: reads ~/Library/Messages/chat.db and sends with AppleScript (osascript).
// Free, but the Mac must stay on and signed in to Messages, and it can't send tapbacks (so the agent sends none).
// Only group chats listed in the config are touched, and private messages only from members of those groups,
// because the Mac's Apple ID may also be someone's personal account.

import type { Action, Inbound, Person } from "../types";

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
  let n = b[j++];
  if (n === 0x81) { n = b.readUInt16LE(j); j += 2; }
  else if (n === 0x82) { n = b.readUIntLE(j, 3); j += 3; }
  return b.subarray(j, j + n).toString("utf8");
}

interface Row {
  ROWID: number; guid: string; text: string | null; attributedBody: Uint8Array | null; is_from_me: number; date_ms: number; // ns since 2001 / 1e6, divided in SQL: the raw value is too big for a JS number
  associated_message_type: number | null; associated_message_guid: string | null; handle: string | null;
  chat_guid: string; chat_id: number; style: number;
}

export interface ReadResult { inbound: Inbound[]; lastRowid: number; ownSent: { guid: string; chat: string; text: string }[] }

/** New messages since `after`, as Inbound for the agent. Messages the Mac sent come back in `ownSent` (for matching tapbacks to options). */
export function readNew(db: Db, after: number, cfg: MacConfig): ReadResult {
  const rows = db.prepare(`
    SELECT m.ROWID, m.guid, m.text, m.attributedBody, m.is_from_me, m.date / 1000000 AS date_ms, m.associated_message_type, m.associated_message_guid,
           h.id AS handle, c.guid AS chat_guid, c.ROWID AS chat_id, c.style
    FROM message m
    JOIN chat_message_join cmj ON cmj.message_id = m.ROWID
    JOIN chat c ON c.ROWID = cmj.chat_id
    LEFT JOIN handle h ON h.ROWID = m.handle_id
    WHERE m.ROWID > ? ORDER BY m.ROWID LIMIT 500`).all(after) as Row[];
  const out: ReadResult = { inbound: [], lastRowid: after, ownSent: [] };
  const membersOf = (chatId: number): Person[] =>
    (db.prepare(`SELECT h.id FROM chat_handle_join chj JOIN handle h ON h.ROWID = chj.handle_id WHERE chj.chat_id = ?`).all(chatId) as { id: string }[])
      .map((r) => ({ handle: r.id, name: cfg.names[r.id] ?? "" }));
  const allowedMembers = new Set<string>();
  for (const g of cfg.groups) {
    const chat = db.prepare(`SELECT ROWID FROM chat WHERE guid = ?`).get(g) as { ROWID: number } | undefined;
    if (chat) for (const m of membersOf(chat.ROWID)) allowedMembers.add(m.handle);
  }
  for (const r of rows) {
    out.lastRowid = r.ROWID;
    const text = (r.text ?? decodeAttributedBody(r.attributedBody) ?? "").trim();
    const isGroup = r.style === 43;
    if (r.is_from_me) { out.ownSent.push({ guid: r.guid, chat: r.chat_guid, text }); continue; }
    if (!r.handle) continue;
    if (isGroup && !cfg.groups.includes(r.chat_guid)) continue; // not a group the agent was added to
    if (!isGroup && !allowedMembers.has(r.handle)) continue; // a stranger's 1:1 text: ignored
    const at = APPLE_EPOCH_MS + Number(r.date_ms);
    const base = { id: r.guid, from: r.handle, at, text };
    if (isGroup) {
      const msg: Inbound = { ...base, thread: { kind: "group", id: r.chat_guid }, members: membersOf(r.chat_id), membersComplete: true };
      // Tapbacks: associated_message_type 2000-2005 add a reaction; the target guid follows "p:N/" or "bp:".
      if (r.associated_message_type && r.associated_message_type >= 2000 && r.associated_message_type <= 2005 && r.associated_message_guid) {
        msg.reaction = { targetRef: r.associated_message_guid.replace(/^(p:\d+\/|bp:)/, ""), emoji: "👍" };
        msg.text = "";
      }
      out.inbound.push(msg);
    } else out.inbound.push({ ...base, thread: { kind: "private", id: r.handle } });
  }
  return out;
}

const q = (s: string) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

/** The AppleScript for one action, or null (tapbacks can't be sent from AppleScript). */
export function appleScriptFor(a: Action): string | null {
  if (a.type === "tapback") return null;
  if (a.thread.kind === "group") return `tell application "Messages" to send ${q(a.text)} to chat id ${q(a.thread.id)}`;
  return `tell application "Messages"\nset svc to 1st account whose service type = iMessage\nsend ${q(a.text)} to participant ${q(a.thread.id)} of svc\nend tell`;
}
