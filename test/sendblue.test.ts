import { describe, expect, it } from "vitest";
import { parseWebhook, requestFor, sendAll, type SeenMembers } from "../src/agent/transports/sendblue";

const cfg = { apiKeyId: "id", apiSecret: "secret", fromNumber: "+15100000000" };

describe("Sendblue relay transport", () => {
  it("reads a 1:1 message and a group message, learning group members as they speak", () => {
    const seen: SeenMembers = {};
    const dm = parseWebhook({ content: "up to $15", from_number: "+15105550002", is_outbound: false, message_handle: "h1", group_id: "", sendblue_number: cfg.fromNumber }, seen, { "+15105550002": "Blake" });
    expect(dm).toMatchObject({ id: "h1", thread: { kind: "private", id: "+15105550002" }, from: "+15105550002", text: "up to $15" });
    const g1 = parseWebhook({ content: "defuse plan dinner friday", from_number: "+15105550001", is_outbound: false, message_handle: "h2", group_id: "grp-9" }, seen, { "+15105550001": "Alex" });
    const g2 = parseWebhook({ content: "1", from_number: "+15105550002", is_outbound: false, message_handle: "h3", group_id: "grp-9" }, seen, { "+15105550002": "Blake" });
    expect(g1?.thread).toEqual({ kind: "group", id: "sendblue-group:grp-9" });
    expect(g2?.members?.map((m) => m.name)).toEqual(["Alex", "Blake"]);
  });

  it("ignores its own outbound messages and empty bodies", () => {
    expect(parseWebhook({ content: "x", from_number: "+1", is_outbound: true }, {})).toBeNull();
    expect(parseWebhook(null, {})).toBeNull();
    expect(parseWebhook({ content: "x" }, {})).toBeNull();
  });

  it("builds documented requests for group text, private text and tapbacks", () => {
    const g = requestFor({ type: "text", thread: { kind: "group", id: "sendblue-group:grp-9" }, text: "Plan: X" }, cfg);
    expect(g.url).toBe("https://api.sendblue.com/api/send-group-message");
    expect(JSON.parse(g.body)).toEqual({ group_id: "grp-9", from_number: cfg.fromNumber, content: "Plan: X" });
    expect(g.headers["sb-api-key-id"]).toBe("id");
    const d = requestFor({ type: "text", thread: { kind: "private", id: "+15105550002" }, text: "Hi" }, cfg);
    expect(JSON.parse(d.body)).toEqual({ number: "+15105550002", from_number: cfg.fromNumber, content: "Hi" });
    const t = requestFor({ type: "tapback", thread: { kind: "private", id: "+1" }, messageId: "h1", emoji: "✅" }, cfg);
    expect(t.url).toMatch(/send-reaction$/);
    expect(JSON.parse(t.body)).toEqual({ from_number: cfg.fromNumber, message_handle: "h1", reaction: "✅" });
  });

  it("counts failed sends without throwing", async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => { calls.push(url); return { ok: !url.includes("reaction") }; }) as unknown as typeof fetch;
    const failed = await sendAll([
      { type: "text", thread: { kind: "private", id: "+1" }, text: "a" },
      { type: "tapback", thread: { kind: "private", id: "+1" }, messageId: "h", emoji: "✅" },
    ], cfg, fake);
    expect(failed).toBe(1);
    expect(calls).toHaveLength(2);
  });
});
