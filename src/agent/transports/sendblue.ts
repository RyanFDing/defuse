// Relay transport for Sendblue, written against its public docs as read on 2026-11-28 (docs/IMESSAGE-RELAY-API.md).
// Fields marked UNCONFIRMED there are isolated here so they can be fixed in one place after a live test.
import type { Action, Inbound, Person } from "../types";

export interface SendblueConfig {
  apiKeyId: string;
  apiSecret: string;
  fromNumber: string; // the Defuse line
  baseUrl?: string; // default https://api.sendblue.com
}

/** People seen in each group so far. The webhook names only the sender, so a group's members are learned as they speak. */
export type SeenMembers = Record<string, Person[]>;

export const groupThreadId = (groupId: string) => `sendblue-group:${groupId}`;
export const groupIdOf = (threadId: string) => threadId.replace(/^sendblue-group:/, "");

/** Turns a webhook body into an Inbound for the agent, or null for things the agent ignores (its own messages, status callbacks). */
export function parseWebhook(body: unknown, seen: SeenMembers, names: Record<string, string> = {}): Inbound | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (b.is_outbound === true || b.is_outbound === "true") return null;
  const content = typeof b.content === "string" ? b.content.slice(0, 2000) : "";
  // UNCONFIRMED which field carries the sender: newer docs show from_number for the sender, older ones number.
  const from = String(b.from_number || b.number || "").trim();
  if (!from || from === b.sendblue_number || from === b.to_number && !b.from_number) return null;
  // Dedupe on the relay's handle; without one, on the message's own fields, so a retry is recognised (SECURITY-REVIEW-2 m6).
  const id = String(b.message_handle || `${from}|${b.group_id ?? ""}|${b.date_sent ?? ""}|${content.slice(0, 200)}`);
  const at = Date.parse(String(b.date_sent ?? "")) || Date.now();
  const groupId = typeof b.group_id === "string" && b.group_id ? b.group_id : null;
  const me: Person = { handle: from, name: names[from] ?? "" };
  if (!groupId) return { id, thread: { kind: "private", id: from }, from, text: content, at };
  const members = (seen[groupId] ??= []);
  if (!members.some((m) => m.handle === from)) members.push(me);
  return { id, thread: { kind: "group", id: groupThreadId(groupId) }, from, text: content, at, members: [...members] };
}

export interface HttpRequest { url: string; method: "POST"; headers: Record<string, string>; body: string }

/** The HTTP request for one agent action. Tapbacks need the received message's handle, which the agent passes as messageId. */
export function requestFor(a: Action, cfg: SendblueConfig): HttpRequest {
  const base = (cfg.baseUrl ?? "https://api.sendblue.com").replace(/\/$/, "");
  const headers = { "content-type": "application/json", "sb-api-key-id": cfg.apiKeyId, "sb-api-secret-key": cfg.apiSecret };
  if (a.type === "tapback") {
    return { url: `${base}/api/send-reaction`, method: "POST", headers, body: JSON.stringify({ from_number: cfg.fromNumber, message_handle: a.messageId, reaction: a.emoji }) };
  }
  if (a.thread.kind === "group") {
    return { url: `${base}/api/send-group-message`, method: "POST", headers, body: JSON.stringify({ group_id: groupIdOf(a.thread.id), from_number: cfg.fromNumber, content: a.text }) };
  }
  // UNCONFIRMED body for 1:1 sends (number, from_number, content): check against a sandbox send.
  return { url: `${base}/api/send-message`, method: "POST", headers, body: JSON.stringify({ number: a.thread.id, from_number: cfg.fromNumber, content: a.text }) };
}

/** Sends actions in order. Returns how many failed; a failed send is logged by the caller, never retried into a loop. */
export async function sendAll(actions: Action[], cfg: SendblueConfig, fetchFn: typeof fetch = fetch): Promise<number> {
  let failed = 0;
  for (const a of actions) {
    const r = requestFor(a, cfg);
    try {
      const res = await fetchFn(r.url, { method: r.method, headers: r.headers, body: r.body });
      if (!res.ok) failed++;
    } catch {
      failed++;
    }
  }
  return failed;
}
