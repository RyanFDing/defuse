// Relay transport for Sendblue. Field names are checked against the official SDK's request and response types
// (npm `sendblue` 3.24.2, read 2026-11-28) and the docs as quoted in docs/IMESSAGE-RELAY-API.md.
// What is still UNCONFIRMED is marked here, in this one file, so it can be fixed after the first live send
// (checklist: docs/IMESSAGE-FIRST-SEND.md).
import type { Action, Inbound, Person } from "../types";
import { lookup, reactionFromText, remember, type SentRef } from "./reactions";

export interface SendblueConfig {
  apiKeyId: string;
  apiSecret: string;
  fromNumber: string; // the Defuse line, E.164
  baseUrl?: string; // default https://api.sendblue.com
}

/** People seen in each group so far. Kept for webhooks without a participants list. */
export type SeenMembers = Record<string, Person[]>;

export const groupThreadId = (groupId: string) => `sendblue-group:${groupId}`;
export const groupIdOf = (threadId: string) => threadId.replace(/^sendblue-group:/, "");

const str = (x: unknown) => (typeof x === "string" ? x.trim() : typeof x === "number" ? String(x) : "");
const truthy = (x: unknown) => x === true || x === "true";

/**
 * Turns a webhook body into an Inbound for the agent, or null for things the agent ignores: its own messages, status
 * callbacks, reactions it can't place, and photos with no words.
 * `sent` holds the agent's recent option bubbles, so a tapback that arrives as quoted text can count as a vote.
 */
export function parseWebhook(body: unknown, seen: SeenMembers, names: Record<string, string> = {}, sent: SentRef[] = []): Inbound | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (truthy(b.is_outbound)) return null;
  const content = (typeof b.content === "string" ? b.content : "").replace(/[￼\u0000]/g, "").slice(0, 2000).trim();
  // SDK: from_number is the sender; number is "from_number for inbound"; to_number / sendblue_number is the line.
  // UNCONFIRMED for group messages: the SDK gives no group-specific rule, so the same fields are assumed.
  const line = str(b.sendblue_number) || str(b.to_number);
  const from = str(b.from_number) || str(b.number);
  if (!from || from === line || (!b.from_number && from === str(b.to_number))) return null;
  // Dedupe on the relay's handle; without one, on the message's own fields, so a retry is recognised (SECURITY-REVIEW-2 m6).
  const id = str(b.message_handle) || `${from}|${str(b.group_id)}|${str(b.date_sent)}|${content.slice(0, 200)}`;
  const at = Date.parse(str(b.date_sent)) || Date.now();
  const groupId = str(b.group_id) || null; // "" for 1:1 in the docs, null in one sample: both mean not a group
  const sms = /^(sms|rcs)$/i.test(str(b.service)) ? { sms: true } : {}; // UNCONFIRMED field: the SDK's `service` values were not seen
  // SDK: is_reaction is "present as true only for positively identified inbound reaction additions or removals" and
  // names no target or kind. UNCONFIRMED what `content` holds then; if it quotes an option bubble it counts as a vote.
  const tr = reactionFromText(content);
  if (truthy(b.is_reaction) || tr) {
    if (!groupId || !tr || tr.remove) return null; // a tapback in a private thread is never an answer
    const ref = lookup(sent, groupThreadId(groupId), tr.quoted);
    if (!ref) return null;
    return { id, thread: { kind: "group", id: groupThreadId(groupId) }, from, text: "", at, members: membersFor(b, groupId, line, seen, from, names), membersComplete: Array.isArray(b.participants) && b.participants.length > 0, reaction: { targetRef: ref, emoji: "👍" }, ...sms };
  }
  if (!content) return null; // media only (media_url) with no words: nothing to read
  if (!groupId) return { id, thread: { kind: "private", id: from }, from, text: content, at, ...sms };
  const members = membersFor(b, groupId, line, seen, from, names);
  return { id, thread: { kind: "group", id: groupThreadId(groupId) }, from, text: content, at, members, membersComplete: Array.isArray(b.participants) && b.participants.length > 0, ...sms };
}

/**
 * The group's members. SDK: group webhooks carry `participants` ("List of participants for group messages"); when it is
 * there it is the whole group, so the agent texts everyone once, as on a Mac, and knows a group of three is three.
 * UNCONFIRMED whether the line itself is in that list (it is filtered out either way). Without the list, members are
 * learned as they speak.
 */
function membersFor(b: Record<string, unknown>, groupId: string, line: string, seen: SeenMembers, from: string, names: Record<string, string>): Person[] {
  const list = (seen[groupId] ??= []);
  const add = (h: string) => { if (h && h !== line && !list.some((m) => m.handle === h)) list.push({ handle: h, name: names[h] ?? "" }); };
  if (Array.isArray(b.participants) && b.participants.length) {
    const now = b.participants.map(str).filter((h) => h && h !== line);
    if (!now.includes(from)) now.push(from);
    seen[groupId] = now.map((h) => list.find((m) => m.handle === h) ?? { handle: h, name: names[h] ?? "" });
    return [...seen[groupId]];
  }
  add(from);
  return [...list];
}

export interface HttpRequest { url: string; method: "POST"; headers: Record<string, string>; body: string }

/** The HTTP request for one agent action. Tapbacks need the received message's handle, which the agent passes as messageId. */
export function requestFor(a: Action, cfg: SendblueConfig): HttpRequest {
  const base = (cfg.baseUrl ?? "https://api.sendblue.com").replace(/\/$/, "");
  const headers = { "content-type": "application/json", "sb-api-key-id": cfg.apiKeyId, "sb-api-secret-key": cfg.apiSecret };
  if (a.type === "tapback") {
    // Docs: `reaction` is a named tapback or "exactly one complete emoji"; iMessage only (SMS returns 422, which is fine:
    // the agent sends nothing in place of a tapback).
    return { url: `${base}/api/send-reaction`, method: "POST", headers, body: JSON.stringify({ from_number: cfg.fromNumber, message_handle: a.messageId, reaction: a.emoji }) };
  }
  if (a.thread.kind === "group") {
    // SDK GroupSendMessageParams: content and from_number required, group_id for an existing group.
    return { url: `${base}/api/send-group-message`, method: "POST", headers, body: JSON.stringify({ group_id: groupIdOf(a.thread.id), from_number: cfg.fromNumber, content: a.text }) };
  }
  // SDK MessageSendParams: number (E.164), content, from_number. UNCONFIRMED: whether `number` may be an Apple ID email
  // (some senders arrive as one; the SDK says E.164 only). If not, those people can't get a private text on the relay.
  return { url: `${base}/api/send-message`, method: "POST", headers, body: JSON.stringify({ number: a.thread.id, from_number: cfg.fromNumber, content: a.text }) };
}

/** Why a send failed, without the message text or the number (logs must not hold anyone's answers). */
export interface SendFailure { kind: Action["type"]; thread: "group" | "private"; http: number; key: string }

const TIMEOUT_MS = 15_000;

/**
 * Sends actions in order. Returns how many failed; a failed send is reported to `onFail`, never retried (a retry after a
 * timeout could text someone twice). SDK: a send over the line's new-contact cap is HTTP 400 with status ERROR and
 * error_key LINE_HOURLY_LIMIT_REACHED / LINE_DAILY_LIMIT_REACHED; a 200 whose status is ERROR or DECLINED is also a failure.
 */
export async function sendAll(actions: Action[], cfg: SendblueConfig, fetchFn: typeof fetch = fetch, onFail: (f: SendFailure) => void = () => {}): Promise<number> {
  let failed = 0;
  for (const a of actions) {
    const r = requestFor(a, cfg);
    const fail = (http: number, key: string) => { failed++; onFail({ kind: a.type, thread: a.thread.kind, http, key: key.slice(0, 60) }); };
    try {
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), TIMEOUT_MS) : null;
      let res: Response;
      try { res = await fetchFn(r.url, { method: r.method, headers: r.headers, body: r.body, ...(ctl ? { signal: ctl.signal } : {}) }); }
      finally { if (timer) clearTimeout(timer); }
      let j: Record<string, unknown> = {};
      try { j = typeof res.json === "function" ? ((await res.json()) as Record<string, unknown>) ?? {} : {}; } catch { /* not JSON */ }
      const status = str(j.status).toUpperCase();
      if (!res.ok || status === "ERROR" || status === "DECLINED") fail(res.status ?? 0, str(j.error_key) || str(j.error_code) || status || "http");
    } catch (e) {
      fail(0, (e as Error)?.name === "AbortError" ? "timeout" : "network");
    }
  }
  return failed;
}

/** Records the option bubbles about to be sent, so a quoted tapback on one can be matched back (see parseWebhook). */
export function rememberSent(actions: Action[], sent: SentRef[]): SentRef[] {
  for (const a of actions) if (a.type === "text" && a.ref) remember(sent, a.thread.id, a.text, a.ref);
  return sent;
}
