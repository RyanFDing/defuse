// The Mac transport against a fake chat.db (same tables and columns Messages uses), with the real agent.
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { Agent } from "../src/agent/agent";
import { appleScriptFor, decodeAttributedBody, readNew } from "../src/agent/transports/mac";
import { emptyTables, memoryStore } from "../src/core/memoryStore";

const GROUP = "iMessage;+;chat111";
const OTHER = "iMessage;+;chat999";

function fakeDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT);
    CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, guid TEXT, style INTEGER, display_name TEXT);
    CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
    CREATE TABLE message (ROWID INTEGER PRIMARY KEY, guid TEXT, text TEXT, attributedBody BLOB, handle_id INTEGER, is_from_me INTEGER, date INTEGER,
                          associated_message_type INTEGER, associated_message_guid TEXT);
    CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
    INSERT INTO handle VALUES (1, '+15105550001'), (2, '+15105550002'), (3, '+15105550003'), (9, '+19999999999');
    INSERT INTO chat VALUES (1, '${GROUP}', 43, 'Study group'), (2, '+15105550002', 45, NULL), (3, '${OTHER}', 43, 'Family'), (4, '+19999999999', 45, NULL);
    INSERT INTO chat_handle_join VALUES (1,1),(1,2),(1,3),(3,9);
  `);
  let n = 0;
  const add = (chat: number, handle: number | null, text: string | null, extra: { blob?: Uint8Array; fromMe?: boolean; react?: string } = {}) => {
    n++;
    db.prepare(`INSERT INTO message VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(n, `g${n}`, text, extra.blob ?? null, handle, extra.fromMe ? 1 : 0, 786000000000000000 + n, extra.react ? 2001 : 0, extra.react ? `p:0/${extra.react}` : null);
    db.prepare(`INSERT INTO chat_message_join VALUES (?, ?)`).run(chat, n);
  };
  return { db, add };
}

describe("Mac transport", () => {
  it("decodes attributedBody text", () => {
    const raw = Buffer.from("Keep it around $12");
    const blob = Buffer.concat([Buffer.from("\x04\x0bstreamtyped\x81\xe8\x03\x84\x01@\x84\x84\x84\x12NSAttributedString\x00\x84\x84\x08NSObject\x00\x85\x92\x84\x84\x84\x08NSString\x01\x94\x84", "latin1"), Buffer.from([0x01, 0x2b, raw.length]), raw, Buffer.from([0x86])]);
    expect(decodeAttributedBody(blob)).toBe("Keep it around $12");
  });

  it("only reads the allowed group and its members' private texts", () => {
    const { db, add } = fakeDb();
    add(1, 1, "defuse plan dinner friday");
    add(3, 9, "family chat message");
    add(4, 9, "stranger 1:1");
    add(2, 2, null, { blob: Buffer.concat([Buffer.from("NSString\x01\x94\x84", "latin1"), Buffer.from([0x01, 0x2b, 9]), Buffer.from("up to $15")]) });
    add(1, null, "Hi, I'm Defuse", { fromMe: true });
    const r = readNew(db, 0, { groups: [GROUP], names: { "+15105550001": "Alex" } });
    expect(r.inbound.map((m) => [m.thread.kind, m.text])).toEqual([["group", "defuse plan dinner friday"], ["private", "up to $15"]]);
    expect(r.inbound[0].members?.map((m) => m.handle)).toEqual(["+15105550001", "+15105550002", "+15105550003"]);
    expect(r.ownSent).toEqual([{ guid: "g5", chat: GROUP, text: "Hi, I'm Defuse" }]);
    expect(r.lastRowid).toBe(5);
  });

  it("reads a tapback as a reaction to the target message", () => {
    const { db, add } = fakeDb();
    add(1, 2, "", { react: "g42" });
    const r = readNew(db, 0, { groups: [GROUP], names: {} });
    expect(r.inbound[0].reaction).toEqual({ targetRef: "g42", emoji: "👍" });
  });

  it("writes AppleScript with quotes escaped, and none for tapbacks", () => {
    expect(appleScriptFor({ type: "text", thread: { kind: "group", id: GROUP }, text: 'Plan: "Café" \\ ok' })).toBe(`tell application "Messages" to send "Plan: \\"Café\\" \\\\ ok" to chat id "${GROUP}"`);
    expect(appleScriptFor({ type: "text", thread: { kind: "private", id: "+15105550002" }, text: "Hi" })).toContain('send "Hi" to participant "+15105550002" of svc');
    expect(appleScriptFor({ type: "tapback", thread: { kind: "private", id: "x" }, messageId: "g1", emoji: "✅" })).toBeNull();
  });

  it("runs the agent end to end on the fake database (dry run)", async () => {
    const { db, add } = fakeDb();
    let now = Date.parse("2026-12-01T20:00:00Z");
    let k = 0;
    const agent = new Agent({ store: memoryStore(emptyTables(), () => {}, () => now), now: () => now, newKey: () => `KEY-${String(++k).padStart(18, "0")}`, siteUrl: "https://x/", tapbacks: false });
    add(1, 1, "defuse plan dinner friday");
    const sent: string[] = [];
    let last = 0;
    const step = async () => {
      const r = readNew(db, last, { groups: [GROUP], names: { "+15105550001": "Alex", "+15105550002": "Blake", "+15105550003": "Casey" } });
      last = r.lastRowid;
      for (const m of r.inbound) for (const a of await agent.handle({ ...m, at: now })) sent.push(appleScriptFor(a) ?? "");
      for (const a of await agent.tick()) sent.push(appleScriptFor(a) ?? "");
    };
    await step();
    now += 2 * 60_000;
    await step();
    expect(sent.filter((s) => s.includes("chat id"))).toHaveLength(2);
    expect(sent.filter((s) => s.includes("participant"))).toHaveLength(6);
    expect(sent.join("\n")).not.toContain("+19999999999");
  });
});
