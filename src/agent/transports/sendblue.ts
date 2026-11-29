// Relay transport for Sendblue. Field names are checked against the official SDK's request and response types
// (npm `sendblue` 3.24.2, read 2026-11-28) and the docs as quoted in docs/IMESSAGE-RELAY-API.md.
// What is still UNCONFIRMED is marked here, in this one file, so it can be fixed after the first live send
// (checklist: docs/IMESSAGE-FIRST-SEND.md).
import type { Action, Inbound, Person } from "../types";
import { canonicalHandle, lookup, reactionFromText, remember, sameHandle, type SentRef } from "./reactions";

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
 * `ownLine` is the configured line (SENDBLUE_FROM_NUMBER): it is never a member, whatever the webhook's own fields say.
 */
export function parseWebhook(body: unknown, seen: SeenMembers, names: Record<string, string> = {}, sent: SentRef[] = [], ownLine = ""): Inbound | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (truthy(b.is_outbound)) return null;
  const content = (typeof b.content === "string" ? b.content : "").replace(/[￼\u0000]/g, "").slice(0, 2000).trim();
  // SDK: from_number is the sender; number is "from_number for inbound"; to_number / sendblue_number is the line.
  // UNCONFIRMED for group messages: the SDK gives no group-specific rule, so the same fields are assumed.
  const lines = [ownLine, str(b.sendblue_number), str(b.to_number)].filter(Boolean);
  const isLine = (h: string) => lines.some((l) => sameHandle(l, h));
  // Every handle is stored in one spelling (E.164 or a lowercased email), so one person is never two members.
  const rawFrom = str(b.from_number) || str(b.number);
  const from = canonicalHandle(rawFrom);
  if (!from || isLine(from)) return null;
  // Dedupe on the relay's handle; without one, on the message's own fields, so a retry is recognised (SECURITY-REVIEW-2 m6).
  const id = str(b.message_handle) || `${from}|${str(b.group_id)}|${str(b.date_sent)}|${content.slice(0, 200)}`;
  const at = Date.parse(str(b.date_sent)) || Date.now();
  const groupId = str(b.group_id) || null; // "" for 1:1 in the docs, null in one sample: both mean not a group
  const sms = /^(sms|rcs)$/i.test(str(b.service)) ? { sms: true } : {}; // UNCONFIRMED field: the SDK's `service` values were not seen
  // SDK: is_reaction is "present as true only for positively identified inbound reaction additions or removals" and
  // names no target or kind. UNCONFIRMED what `content` holds then; if it quotes an option bubble it counts as a vote.
  const tr = reactionFromText(content);
  if (truthy(b.is_reaction) || tr) {
    if (!groupId || !tr || tr.remove || !tr.positive) return null; // never an answer; only a like, love or emphasis is a vote
    const ref = lookup(sent, groupThreadId(groupId), tr.quoted);
    if (!ref) return null;
    return { id, thread: { kind: "group", id: groupThreadId(groupId) }, from, text: "", at, ...membersFor(b, groupId, isLine, seen, from, names), reaction: { targetRef: ref, emoji: "👍" }, ...sms };
  }
  if (!content) return null; // media only (media_url) with no words: nothing to read
  if (!groupId) return { id, thread: { kind: "private", id: from }, from, text: content, at, ...sms };
  return { id, thread: { kind: "group", id: groupThreadId(groupId) }, from, text: content, at, ...membersFor(b, groupId, isLine, seen, from, names), ...sms };
}

/**
 * The group's members. SDK: group webhooks carry `participants` ("List of participants for group messages"); when it is
 * there and readable it is the whole group, so the agent texts everyone once, as on a Mac, and knows a group of three is
 * three. The line itself is removed (UNCONFIRMED whether the list includes it). The list is trusted only if every entry
 * reads as a handle and the sender is in it; otherwise members are learned as they speak and the group counts as
 * incomplete, as before.
 */
function membersFor(b: Record<string, unknown>, groupId: string, isLine: (h: string) => boolean, seen: SeenMembers, from: string, names: Record<string, string>): { members: Person[]; membersComplete: boolean } {
  const list = (seen[groupId] ??= []);
  const nameOf = (h: string) => names[h] ?? Object.entries(names).find(([k]) => sameHandle(k, h))?.[1] ?? "";
  const person = (h: string) => list.find((m) => m.handle === h) ?? { handle: h, name: nameOf(h) };
  if (Array.isArray(b.participants) && b.participants.length) {
    // Every entry must read as a phone number or an email; one that doesn't ("Ann") means the list can't be trusted as whole.
    const read = b.participants.map((x) => canonicalHandle(x && typeof x === "object" ? str((x as Record<string, unknown>).number ?? (x as Record<string, unknown>).phone ?? (x as Record<string, unknown>).handle) : str(x)));
    const handles = [...new Set(read.filter((h) => h && !isLine(h)))];
    if (read.every(Boolean) && handles.includes(from)) {
      seen[groupId] = handles.map(person);
      return { members: [...seen[groupId]], membersComplete: true };
    }
  }
  if (!list.some((m) => m.handle === from)) list.push({ handle: from, name: nameOf(from) });
  return { members: [...list], membersComplete: false };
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
 * Sends actions in order. Returns how many failed; each failure is reported to `onFail`.
 * SDK: a send over the line's new-contact cap is HTTP 400 with status ERROR and error_key LINE_HOURLY_LIMIT_REACHED /
 * LINE_DAILY_LIMIT_REACHED; a 200 whose status is ERROR or DECLINED is also a failure. Neither is retried.
 * Only a 429 (request rate: the relay did nothing) is retried, up to twice, with the same `Idempotency-Key` header
 * (SDK: accepted on send-message and send-group-message). A timeout, a dropped connection or a 5xx may come after the
 * relay queued the text, so it is not retried until the first live send confirms the key is honoured
 * (docs/IMESSAGE-FIRST-SEND.md R11); then add those cases to `retryable`.
 * `budgetMs` caps the whole call (Convex stops an action at 10 minutes): actions not started in time count as failed.
 */
export async function sendAll(actions: Action[], cfg: SendblueConfig, fetchFn: typeof fetch = fetch, onFail: (f: SendFailure) => void = () => {}, opts: { delays?: number[]; budgetMs?: number } = {}): Promise<number> {
  const delays = opts.delays ?? [1000, 4000];
  const stopAt = Date.now() + (opts.budgetMs ?? 8 * 60_000);
  const retryable = (status: number) => status === 429;
  let failed = 0;
  for (const a of actions) {
    if (Date.now() > stopAt) { failed++; onFail({ kind: a.type, thread: a.thread.kind, http: 0, key: "out of time" }); continue; }
    const r = requestFor(a, cfg);
    const headers = { ...r.headers, "Idempotency-Key": newIdempotencyKey() };
    let last: { http: number; key: string } = { http: 0, key: "network" };
    let done = false;
    for (let attempt = 0; attempt <= delays.length && !done; attempt++) {
      if (attempt) await new Promise((res) => setTimeout(res, delays[attempt - 1]));
      try {
        const ctl = typeof AbortController === "function" ? new AbortController() : null;
        const timer = ctl ? setTimeout(() => ctl.abort(), TIMEOUT_MS) : null;
        let res: Response;
        let j: Record<string, unknown> = {};
        try {
          res = await fetchFn(r.url, { method: r.method, headers, body: r.body, ...(ctl ? { signal: ctl.signal } : {}) });
          // The timeout covers reading the body too, so a stalled response can't hang the action.
          try { j = typeof res.json === "function" ? ((await res.json()) as Record<string, unknown>) ?? {} : {}; } catch (e) { if ((e as Error)?.name === "AbortError") throw e; }
        } finally { if (timer) clearTimeout(timer); }
        const status = str(j.status).toUpperCase();
        if (res.ok && status !== "ERROR" && status !== "DECLINED") { done = true; break; }
        last = { http: res.status ?? 0, key: str(j.error_key) || str(j.error_code) || status || "http" };
        if (!retryable(res.status ?? 0)) break;
      } catch (e) {
        last = { http: 0, key: (e as Error)?.name === "AbortError" ? "timeout" : "network" };
        break; // the text may have gone out: don't send it again (see above)
      }
    }
    if (!done) { failed++; onFail({ kind: a.type, thread: a.thread.kind, http: last.http, key: last.key.slice(0, 60) }); }
  }
  return failed;
}

function newIdempotencyKey(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** Records the option bubbles about to be sent, so a quoted tapback on one can be matched back (see parseWebhook). */
export function rememberSent(actions: Action[], sent: SentRef[]): SentRef[] {
  for (const a of actions) if (a.type === "text" && a.ref) remember(sent, a.thread.id, a.text, a.ref);
  return sent;
}

/**
 * The shape of a webhook body with every value removed: field names, types, string lengths, list sizes, and whether
 * a number field looks like the line. Logged when SENDBLUE_LOG_SHAPE=1, so the first live send can settle the UNCONFIRMED
 * fields (docs/IMESSAGE-FIRST-SEND.md R2, R3, R5) without anyone's words or numbers in the logs.
 */
export function shapeOf(body: unknown, ownLine = ""): string {
  const one = (v: unknown, depth: number): string => {
    if (v === null) return "null";
    if (Array.isArray(v)) return `array(${v.length})${v.length && depth < 2 ? `<${one(v[0], depth + 1)}>` : ""}`;
    // Keys that aren't plain field names (a number, an email) are masked too.
    const key = (k: string) => (/^[a-z_][a-z0-9_]{0,40}$/i.test(k) ? k : "<key>");
    if (typeof v === "object") return depth >= 2 ? "object" : `{${Object.keys(v as object).sort().map((k) => `${key(k)}:${one((v as Record<string, unknown>)[k], depth + 1)}`).join(",")}}`;
    // String lengths are bucketed, so a short answer's length ("no" vs "yes") isn't logged.
    const len = (n: number) => (n === 0 ? "empty" : n < 20 ? "short" : n < 200 ? "medium" : "long");
    if (typeof v === "string") return ownLine && sameHandle(v, ownLine) ? "line" : canonicalHandle(v).includes("@") ? "email" : canonicalHandle(v) ? "phone" : `string(${len(v.length)})`;
    return typeof v === "boolean" ? String(v) : typeof v;
  };
  return one(body, 0);
}
