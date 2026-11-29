// Transport hardening (lane D2): rows chat.db holds that aren't messages, tapbacks written out as text, the Mac runner's
// record-before-send order, and the relay's participants list, reactions and failure bodies.
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { appleScriptFor, decodeAttributedBody, macCycle, readNew, type MacCursor } from "../src/agent/transports/mac";
import { lookup, reactionFromText, remember, type SentRef } from "../src/agent/transports/reactions";
import { parseWebhook, rememberSent, sendAll, type SendFailure, type SeenMembers } from "../src/agent/transports/sendblue";
import type { Action, Inbound } from "../src/agent/types";

const GROUP = "iMessage;+;chat111";
const SMSGROUP = "SMS;+;chat222";
const OPTION = "2. Cheese Board Pizza, open till 9, fits every budget";

/** A chat.db with the columns current macOS has (item_type, service_name), unlike the older fake in mac.test.ts. */
function db() {
  const d = new DatabaseSync(":memory:");
  d.exec(`
    CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT, service TEXT);
    CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, guid TEXT, style INTEGER, display_name TEXT, service_name TEXT);
    CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
    CREATE TABLE message (ROWID INTEGER PRIMARY KEY, guid TEXT, text TEXT, attributedBody BLOB, handle_id INTEGER, is_from_me INTEGER, date INTEGER,
                          associated_message_type INTEGER, associated_message_guid TEXT, item_type INTEGER, associated_message_emoji TEXT);
    CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
    INSERT INTO handle VALUES (1, '+15105550001', 'iMessage'), (2, '+15105550002', 'iMessage'), (3, '+15105550003', 'SMS');
    INSERT INTO chat VALUES (1, '${GROUP}', 43, 'Study group', 'iMessage'), (2, '+15105550002', 45, NULL, 'iMessage'),
                            (3, '${SMSGROUP}', 43, NULL, 'SMS'), (4, 'SMS;-;+15105550003', 45, NULL, 'SMS');
    INSERT INTO chat_handle_join VALUES (1,1),(1,2),(1,3),(3,1),(3,3),(4,3);
  `);
  let n = 0;
  const add = (chat: number, handle: number | null, text: string | null, x: { fromMe?: boolean; assoc?: number; target?: string; item?: number; date?: number; guid?: string; emoji?: string } = {}) => {
    n++;
    d.prepare(`INSERT INTO message VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`).run(n, x.guid ?? `g${n}`, text, handle, x.fromMe ? 1 : 0, x.date ?? 786000000000000000 + n, x.assoc ?? 0, x.target ?? null, x.item ?? 0, x.emoji ?? null);
    d.prepare(`INSERT INTO chat_message_join VALUES (?, ?)`).run(chat, n);
    return n;
  };
  return { d, add };
}
const cfg = { groups: [GROUP, SMSGROUP], names: {} };

describe("tapbacks written out as text", () => {
  it("reads add and remove forms, curly or straight quotes, and leaves ordinary text alone", () => {
    expect(reactionFromText(`Liked “${OPTION}”`)).toEqual({ remove: false, quoted: OPTION, positive: true });
    expect(reactionFromText(`Loved "2. Cheese Board Pizza, open…"`)).toEqual({ remove: false, quoted: "2. Cheese Board Pizza, open…", positive: true });
    expect(reactionFromText(`Reacted 🔥 to “2. Cheese Board”`)).toMatchObject({ remove: false, positive: true });
    expect(reactionFromText(`Reacted 🤢 to “2. Cheese Board”`)).toMatchObject({ remove: false, positive: false });
    expect(reactionFromText(`Disliked “2. Cheese Board”`)).toMatchObject({ remove: false, positive: false });
    expect(reactionFromText(`Questioned “2. Cheese Board”`)).toMatchObject({ positive: false });
    expect(reactionFromText(`Removed a like from “2. Cheese Board”`)).toEqual({ remove: true, quoted: "2. Cheese Board", positive: false });
    // Ordinary answers that look a little like tapbacks are kept (lane D2 review finding 5).
    for (const t of ["2", "I liked the first one", "Loved it", "up to $15, no dairy", 'He said "hi"', 'Loved "Dune", hated "Tenet"', "Questioned 'why'", 'removed nuts from "everything"', '🍕 to "the first place"'])
      expect(reactionFromText(t), t).toBeNull();
  });

  it("matches a cut-short quote to the newest bubble in the same chat, and refuses short or foreign quotes", () => {
    const book: SentRef[] = [];
    remember(book, GROUP, OPTION, "p1:r1:2");
    remember(book, "other", OPTION, "p9:r1:2");
    expect(lookup(book, GROUP, "2. Cheese Board Pizza, open…")).toBe("p1:r1:2");
    expect(lookup(book, GROUP, "2.")).toBeNull();
    expect(lookup(book, GROUP, "3. Something else entirely")).toBeNull();
    for (let i = 0; i < 100; i++) remember(book, GROUP, `filler ${i}`, `x${i}`);
    expect(book.length).toBeLessThanOrEqual(60);
  });
});

describe("Mac transport: rows that aren't messages to the agent", () => {
  it("skips private tapbacks, removed tapbacks, group events and photo-only messages", () => {
    const { d, add } = db();
    add(2, 2, "Liked “Hi Blake, it's Defuse…”", { assoc: 2001, target: "p:0/gX" });
    add(2, 2, "Liked “Hi Blake, it's Defuse…”"); // the same, as plain text (SMS-style)
    add(1, 2, "Removed a like from “2. Cheese…”", { assoc: 3001, target: "p:0/gY" });
    add(1, 3, null, { item: 1 }); // someone added to the group
    add(1, 3, "￼"); // a photo
    add(1, 1, "a sticker", { assoc: 1000, target: "p:0/gZ" });
    const keep = add(2, 2, "up to $15");
    const r = readNew(d, 0, cfg);
    expect(r.inbound.map((m) => m.text)).toEqual(["up to $15"]);
    expect(r.rowids).toEqual([keep]);
    expect(r.lastRowid).toBe(keep);
  });

  it("counts only like, love, emphasis and a positive emoji as a vote; a dislike or question on an option is not one", () => {
    const { d, add } = db();
    add(1, 2, "", { assoc: 2002, target: "p:0/gOPT" });
    add(1, 2, "", { assoc: 2005, target: "p:0/gOPT" });
    add(1, 2, "", { assoc: 2006, target: "p:0/gOPT", emoji: "🤢" });
    add(1, 2, "", { assoc: 2006, target: "p:0/gOPT" }); // emoji unknown
    add(1, 2, "", { assoc: 2004, target: "p:0/gA" });
    add(1, 2, "", { assoc: 2006, target: "p:0/gB", emoji: "👍" });
    add(3, 3, `Disliked “${OPTION}”`);
    const r = readNew(d, 0, cfg, remember([], SMSGROUP, OPTION, "p1:r1:2"));
    expect(r.inbound.map((m) => m.reaction?.targetRef)).toEqual(["gA", "gB"]);
  });

  it("handles a message joined to two chats once, through the configured group, and never splits it across reads", () => {
    const { d, add } = db();
    for (let i = 0; i < 499; i++) add(2, 2, `filler ${i}`);
    const id = add(1, 1, "defuse plan dinner friday");
    d.prepare(`INSERT INTO chat_message_join VALUES (5, ?)`).run(id); // also joined to a chat that isn't configured
    d.exec(`INSERT INTO chat VALUES (5, 'iMessage;+;chatOTHER', 43, NULL, 'iMessage')`);
    const r = readNew(d, 0, cfg);
    expect(r.lastRowid).toBe(id);
    expect(r.inbound.filter((m) => m.thread.kind === "group").map((m) => m.thread.id)).toEqual([GROUP]);
  });

  it("knows a member whose only handle is SMS before they ever reply, so their first private text goes over SMS", async () => {
    const { d, add } = db();
    add(1, 1, "defuse plan dinner friday");
    expect(readNew(d, 0, cfg).smsOnly).toEqual(["+15105550003"]);
    const cursor: MacCursor = { lastRowid: 0, refs: {}, pending: [] };
    const via: Record<string, boolean> = {};
    const agent = { handle: async (): Promise<Action[]> => ["+15105550002", "+15105550003"].map((h) => ({ type: "text", thread: { kind: "private", id: h }, text: "Hi" })), tick: async () => [] };
    await macCycle({ db: d, cfg, cursor, agent, persist: () => {}, send: async (a, o) => { via[a.thread.id] = o.sms; } });
    expect(via).toEqual({ "+15105550002": false, "+15105550003": true });
  });

  it("reads a like as a vote, flags SMS, and handles second-based dates on old macOS", () => {
    const { d, add } = db();
    add(1, 2, "", { assoc: 2001, target: "bp:gOPT" });
    add(4, 3, "no dairy");
    add(1, 1, "old", { date: 700000000 });
    const r = readNew(d, 0, cfg);
    expect(r.inbound[0].reaction).toEqual({ targetRef: "gOPT", emoji: "👍" });
    expect(r.inbound[1]).toMatchObject({ sms: true, thread: { kind: "private", id: "+15105550003" } });
    expect(new Date(r.inbound[2].at).getUTCFullYear()).toBe(2023);
  });

  it("turns an SMS member's quoted tapback on an option into a vote, and drops one it can't place", () => {
    const { d, add } = db();
    add(3, 3, `Liked “${OPTION.slice(0, 30)}…”`);
    add(3, 3, `Liked “Something the agent never sent”`);
    const r = readNew(d, 0, cfg, remember([], SMSGROUP, OPTION, "p1:r1:2"));
    expect(r.inbound).toHaveLength(1);
    expect(r.inbound[0]).toMatchObject({ sms: true, text: "", reaction: { targetRef: "ref:p1:r1:2" } });
  });

  it("works on a chat.db without the newer columns", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT); CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, guid TEXT, style INTEGER);
      CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
      CREATE TABLE message (ROWID INTEGER PRIMARY KEY, guid TEXT, text TEXT, handle_id INTEGER, is_from_me INTEGER, date INTEGER);
      CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
      INSERT INTO handle VALUES (1,'+1'); INSERT INTO chat VALUES (1,'${GROUP}',43); INSERT INTO chat_handle_join VALUES (1,1);
      INSERT INTO message VALUES (1,'g1','hello',1,0,786000000000000000); INSERT INTO chat_message_join VALUES (1,1);`);
    expect(readNew(d, 0, cfg).inbound.map((m) => m.text)).toEqual(["hello"]);
  });

  it("decodes attributedBody lengths written with 0x81 (2 bytes) and 0x82 (4 bytes), and survives a truncated blob", () => {
    const long = "x".repeat(300);
    const head = Buffer.from("NSString\x01\x94\x84\x01\x2b", "latin1");
    const two = Buffer.alloc(2); two.writeUInt16LE(300);
    const four = Buffer.alloc(4); four.writeUInt32LE(300);
    expect(decodeAttributedBody(Buffer.concat([head, Buffer.from([0x81]), two, Buffer.from(long)]))).toBe(long);
    expect(decodeAttributedBody(Buffer.concat([head, Buffer.from([0x82]), four, Buffer.from(long)]))).toBe(long);
    expect(decodeAttributedBody(Buffer.concat([head, Buffer.from([0x82, 1])]))).toBeNull();
  });

  it("sends a private text to an SMS member through the SMS account, and strips control characters", () => {
    const a: Action = { type: "text", thread: { kind: "private", id: "+15105550003" }, text: "Hi\u0007 there" };
    expect(appleScriptFor(a, { sms: true })).toContain("service type = SMS");
    expect(appleScriptFor(a, { sms: true })).toContain('send "Hi there"');
    expect(appleScriptFor(a)).toContain("service type = iMessage");
  });
});

describe("Mac runner cycle", () => {
  /** A stand-in agent: answers each message with one option bubble, and records what it was handed. */
  const fakeAgent = () => {
    const seen: Inbound[] = [];
    return {
      seen,
      async handle(m: Inbound): Promise<Action[]> {
        seen.push(structuredClone(m));
        return m.reaction ? [] : [{ type: "text", thread: m.thread, text: OPTION, ref: "p1:r1:2" }];
      },
      async tick(): Promise<Action[]> { return []; },
    };
  };

  it("records each message as handled before sending, so a crash mid-send never texts anyone twice", async () => {
    const { d, add } = db();
    add(1, 1, "first");
    add(1, 2, "second");
    const cursor: MacCursor = { lastRowid: 0, refs: {}, pending: [] };
    const agent = fakeAgent();
    const order: string[] = [];
    let saved = "";
    const persist = () => { saved = JSON.stringify(cursor); order.push(`persist@${cursor.lastRowid}`); };
    const crashing = async (a: Action) => { order.push(`send:${a.type}`); throw new Error("power cut"); };
    await expect(macCycle({ db: d, cfg, cursor, agent, persist, send: crashing })).rejects.toThrow("power cut");
    expect(order).toEqual(["persist@1", "send:text"]);
    // Restart from what was on disk: "first" is not handled again; "second" is.
    const restarted = JSON.parse(saved) as MacCursor;
    const sent: string[] = [];
    await macCycle({ db: d, cfg, cursor: restarted, agent, persist: () => {}, send: async (a) => { sent.push(a.thread.id); } });
    expect(agent.seen.map((m) => m.text)).toEqual(["first", "second"]);
    expect(sent).toHaveLength(1);
    expect(restarted.lastRowid).toBe(2);
  });

  it("matches the Mac's own sent bubble to its ref, so a tapback on it reaches the agent as a vote", async () => {
    const { d, add } = db();
    add(1, 1, "defuse go");
    const cursor: MacCursor = { lastRowid: 0, refs: {}, pending: [] };
    const agent = fakeAgent();
    await macCycle({ db: d, cfg, cursor, agent, persist: () => {}, send: async () => {} });
    expect(cursor.pending).toHaveLength(1);
    add(1, null, OPTION, { fromMe: true, guid: "OWN-1" }); // Messages writes our send back into chat.db
    add(1, 2, "", { assoc: 2001, target: "p:0/OWN-1" });
    add(1, 3, "", { assoc: 2001, target: "p:0/UNKNOWN" }); // a tapback on something else: dropped
    await macCycle({ db: d, cfg, cursor, agent, persist: () => {}, send: async () => {} });
    expect(cursor.refs).toEqual({ "OWN-1": "p1:r1:2" });
    const votes = agent.seen.filter((m) => m.reaction);
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({ from: "+15105550002", reaction: { targetRef: "p1:r1:2" } });
    expect(cursor.lastRowid).toBe(4);
  });

  it("a dry run keeps no pending bubbles, and an SMS member's private reply goes back over SMS", async () => {
    const { d, add } = db();
    add(4, 3, "after 6");
    const cursor: MacCursor = { lastRowid: 0, refs: {}, pending: [] };
    const via: boolean[] = [];
    await macCycle({ db: d, cfg, cursor, agent: fakeAgent(), persist: () => {}, send: async (_a, o) => { via.push(o.sms); }, dry: true });
    expect(cursor.pending).toEqual([]);
    expect(via).toEqual([true]);
  });
});

describe("relay transport: confirmed SDK fields", () => {
  const LINE = "+15100000000";
  const base = { is_outbound: false, sendblue_number: LINE, to_number: LINE };

  it("takes the whole group from `participants`, without the line itself", () => {
    const seen: SeenMembers = {};
    const m = parseWebhook({ ...base, content: "defuse plan dinner friday", from_number: "+15105550001", message_handle: "h1", group_id: "g", participants: ["+15105550001", "+15105550002", "+15105550003", LINE] }, seen, { "+15105550002": "Blake" });
    expect(m?.members?.map((p) => p.handle)).toEqual(["+15105550001", "+15105550002", "+15105550003"]);
    expect(m?.members?.[1].name).toBe("Blake");
    expect(m?.membersComplete).toBe(true);
    const noList = parseWebhook({ ...base, content: "hi", from_number: "+15105550009", message_handle: "h2", group_id: "h" }, seen);
    expect(noList?.membersComplete).toBe(false);
  });

  it("never reads a reaction as an answer: private ones, removals and unplaceable ones are dropped", () => {
    const sent = rememberSent([{ type: "text", thread: { kind: "group", id: "sendblue-group:g" }, text: OPTION, ref: "p1:r1:2" }, { type: "text", thread: { kind: "group", id: "sendblue-group:g" }, text: "no ref" }], []);
    expect(sent).toHaveLength(1);
    const r = (x: Record<string, unknown>) => parseWebhook({ ...base, from_number: "+15105550002", message_handle: String(Math.random()), ...x }, {}, {}, sent);
    expect(r({ content: `Liked “${OPTION}”`, group_id: "", is_reaction: true })).toBeNull();
    expect(r({ content: `Liked “${OPTION}”`, group_id: "" })).toBeNull();
    expect(r({ content: `Removed a like from “${OPTION}”`, group_id: "g", is_reaction: true })).toBeNull();
    expect(r({ content: "", group_id: "g", is_reaction: true })).toBeNull();
    expect(r({ content: `Loved “${OPTION.slice(0, 25)}…”`, group_id: "g", is_reaction: true })).toMatchObject({ text: "", reaction: { targetRef: "p1:r1:2" } });
    expect(r({ content: "", media_url: "https://x/y.jpg", group_id: "g" })).toBeNull();
  });

  it("counts a 200 with status ERROR and a 400 over the line's cap as failures, and logs no text or number", async () => {
    const replies = [
      { ok: true, status: 200, body: { status: "QUEUED", message_handle: "m1" } },
      { ok: true, status: 200, body: { status: "ERROR", error_code: 10001 } },
      { ok: false, status: 400, body: { status: "ERROR", error_code: 429, error_key: "LINE_HOURLY_LIMIT_REACHED" } },
    ];
    let i = 0;
    const fake = (async () => { const r = replies[i++]; if (!r) throw new TypeError("fetch failed"); return { ok: r.ok, status: r.status, json: async () => r.body }; }) as unknown as typeof fetch;
    const fails: SendFailure[] = [];
    const a = (t: string): Action => ({ type: "text", thread: { kind: "private", id: "+15105550002" }, text: t });
    expect(await sendAll([a("secret $12 one"), a("two"), a("three"), a("four")], { apiKeyId: "i", apiSecret: "s", fromNumber: LINE }, fake, (f) => fails.push(f), { delays: [0, 0] })).toBe(3);
    expect(fails.map((f) => [f.http, f.key])).toEqual([[200, "10001"], [400, "LINE_HOURLY_LIMIT_REACHED"], [0, "network"]]);
    expect(i).toBe(4); // nothing retried: a dropped connection may have gone out, and the relay's "no" won't change
    expect(JSON.stringify(fails)).not.toMatch(/\$12|5550002/);
  });
});

describe("relay transport: the line is never a member (lane D2 review finding 1)", () => {
  const LINE = "+15100000000";
  const P = ["+15105550001", "+15105550002", "+15105550003"];
  const hook = (x: Record<string, unknown>) => parseWebhook({ is_outbound: false, content: "defuse plan dinner friday", from_number: P[0], message_handle: String(Math.random()), group_id: "g", ...x }, {}, {}, [], LINE);

  it("drops the configured line from participants even when the webhook names no line, or writes it another way", () => {
    for (const line of [LINE, "15100000000", "(510) 000-0000"]) {
      const m = hook({ participants: [...P, line] });
      expect(m?.members?.map((p) => p.handle), line).toEqual(P);
      expect(m?.membersComplete).toBe(true);
    }
    expect(hook({ from_number: "1 510 000 0000", participants: P })).toBeNull(); // the line's own message
  });

  it("reads participants given as objects, and distrusts a list it can't read or that leaves out the sender", () => {
    expect(hook({ participants: P.map((number) => ({ number })) })?.members?.map((p) => p.handle)).toEqual(P);
    const unreadable = hook({ participants: [{ id: 1 }, { id: 2 }, { id: 3 }] });
    expect(unreadable).toMatchObject({ membersComplete: false, members: [{ handle: P[0] }] });
    expect(hook({ participants: P.slice(1) })?.membersComplete).toBe(false);
    expect(hook({ participants: [...P, "+1 510 555 0002"] })?.members).toHaveLength(3); // one person written two ways
  });

  it("a dislike quoting an option is not a vote", () => {
    const sent = remember([], "sendblue-group:g", OPTION, "p1:r1:2");
    expect(parseWebhook({ is_outbound: false, content: `Disliked “${OPTION}”`, from_number: P[1], message_handle: "x", group_id: "g", is_reaction: true }, {}, {}, sent, LINE)).toBeNull();
  });
});

describe("relay webhook shape log", () => {
  it("names fields and types but never a value, a number or anyone's words", async () => {
    const { shapeOf } = await import("../src/agent/transports/sendblue");
    const body = { content: "up to $12, no peanuts", from_number: "+15105550002", sendblue_number: "+15100000000", group_id: "grp-secret", is_reaction: true, participants: ["+15105550001", "+15100000000"], accountEmail: "me@example.com", reply_to: { message_handle: "abc" } };
    const s = shapeOf(body, "+15100000000");
    expect(s).toContain("content:string(medium)");
    expect(s).toContain("from_number:phone");
    expect(s).toContain("sendblue_number:line");
    expect(s).toContain("participants:array(2)<phone>");
    expect(s).toContain("is_reaction:true");
    expect(s).not.toMatch(/12|peanut|5550002|secret|example|abc/);
    expect(shapeOf({ p: { "+15105550001": "Ann" }, a: "no" })).toBe("{a:string(short),p:{<key>:string(short)}}");
  });
});

describe("Mac --check", () => {
  it("says which configured group is missing or not a group, counts members, and shows numbers only by their last digits", async () => {
    const { checkSetup } = await import("../src/agent/transports/mac");
    const { d } = db();
    const ok = checkSetup(d, { groups: [GROUP], names: { "+15105550001": "Alex" } });
    expect(ok.ok).toBe(true);
    expect(ok.lines[0]).toBe('✓ "Study group": 3 people besides Defuse.');
    expect(ok.lines.join("\n")).toContain("…0002, …0003");
    expect(ok.lines.join("\n")).not.toContain("+15105550002");
    const bad = checkSetup(d, { groups: ["iMessage;+;chatNOPE", "+15105550002"], names: {} });
    expect(bad.ok).toBe(false);
    expect(bad.lines.map((l) => l.slice(0, 1))).toEqual(["✗", "✗"]);
  });
});

describe("one person is one member (lane D2 second review)", () => {
  it("Mac: a number with both an iMessage and an SMS handle row in the group is listed once", () => {
    const { d, add } = db();
    d.exec(`INSERT INTO handle VALUES (7, '+15105550002', 'SMS'); INSERT INTO chat_handle_join VALUES (1, 7);`);
    add(1, 1, "defuse plan dinner friday");
    expect(readNew(d, 0, cfg).inbound[0].members?.map((m) => m.handle)).toEqual(["+15105550001", "+15105550002", "+15105550003"]);
  });

  it("relay: every member is stored in one spelling, so a second webhook from someone written differently adds no one", () => {
    const seen: SeenMembers = {};
    const parts = ["+15105550001", "+1 (510) 555-0002", "510-555-0003"];
    const a = parseWebhook({ is_outbound: false, content: "defuse plan", from_number: "+15105550001", message_handle: "1", group_id: "g", participants: parts }, seen, { "+15105550002": "Blake" }, [], "+15100000000");
    const b = parseWebhook({ is_outbound: false, content: "2", from_number: "+15105550002", message_handle: "2", group_id: "g", participants: parts }, seen, {}, [], "+15100000000");
    expect(a?.members?.map((m) => m.handle)).toEqual(["+15105550001", "+15105550002", "+15105550003"]);
    expect(b?.members).toEqual(a?.members);
    expect(a?.members?.[1].name).toBe("Blake");
    const dm = parseWebhook({ is_outbound: false, content: "stop", from_number: "1 (510) 555-0002", message_handle: "3", group_id: "" }, seen);
    expect(dm?.thread.id).toBe("+15105550002"); // the same thread, and the same "stop", as the group member
  });

  it("relay: a participants entry that isn't a phone number or an email makes the list untrusted", () => {
    const m = parseWebhook({ is_outbound: false, content: "defuse plan", from_number: "+15105550001", message_handle: "1", group_id: "g", participants: ["+15105550001", "Ann", "+15105550003"] }, {});
    expect(m?.membersComplete).toBe(false);
  });

  it("doesn't merge a Singapore mobile with a US number that shares its digits", async () => {
    const { sameHandle, canonicalHandle } = await import("../src/agent/transports/reactions");
    expect(sameHandle("+6591234567", "+16591234567")).toBe(false);
    expect(sameHandle("(510) 555-0002", "+15105550002")).toBe(true);
    expect(canonicalHandle("Ann")).toBe("");
    expect(canonicalHandle("Blake@Example.com")).toBe("blake@example.com");
  });

  it("--check never prints a whole phone number, even inside a 1:1 chat id", async () => {
    const { checkSetup } = await import("../src/agent/transports/mac");
    const { d } = db();
    const out = checkSetup(d, { groups: ["iMessage;-;+15105550009"], names: {} }).lines.join("\n");
    expect(out).not.toContain("5105550009");
    expect(out).toContain("…0009");
  });
});

describe("relay retries", () => {
  const cfg2 = { apiKeyId: "i", apiSecret: "s", fromNumber: "+15100000000" };
  const t: Action = { type: "text", thread: { kind: "group", id: "sendblue-group:g" }, text: "Plan: X" };
  const fakeOf = (replies: (number | "drop")[], seen: string[] = []) => (async (_u: string, init: RequestInit) => {
    seen.push((init.headers as Record<string, string>)["Idempotency-Key"]);
    const r = replies.shift();
    if (r === "drop") throw new TypeError("fetch failed");
    return { ok: r === 200, status: r, json: async () => ({ status: r === 200 ? "QUEUED" : "ERROR" }) };
  }) as unknown as typeof fetch;

  it("retries only a 429 (the relay did nothing), with the same Idempotency-Key, and a new key per send", async () => {
    const seen: string[] = [];
    expect(await sendAll([t, t], cfg2, fakeOf([429, 429, 200, 200], seen), () => {}, { delays: [0, 0] })).toBe(0);
    expect(seen).toHaveLength(4);
    expect(seen[1]).toBe(seen[0]);
    expect(seen[2]).toBe(seen[0]);
    expect(seen[3]).not.toBe(seen[0]);
  });

  it("never resends after a 5xx or a dropped connection, which may have gone out (until the key is confirmed live)", async () => {
    const seen: string[] = [];
    expect(await sendAll([t, t], cfg2, fakeOf([503, "drop"], seen), () => {}, { delays: [0, 0] })).toBe(2);
    expect(seen).toHaveLength(2);
  });

  it("stops starting sends when its time budget is spent, so a Convex action isn't killed midway", async () => {
    const fails: SendFailure[] = [];
    const slow = (async () => { await new Promise((r) => setTimeout(r, 30)); return { ok: true, status: 200, json: async () => ({ status: "QUEUED" }) }; }) as unknown as typeof fetch;
    expect(await sendAll([t, t, t], cfg2, slow, (f) => fails.push(f), { budgetMs: 10 })).toBe(2);
    expect(fails.map((f) => f.key)).toEqual(["out of time", "out of time"]);
  });
});

describe("Mac: edited private texts", () => {
  const editDb = () => {
    const d = new DatabaseSync(":memory:");
    d.exec(`CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT); CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, guid TEXT, style INTEGER);
      CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
      CREATE TABLE message (ROWID INTEGER PRIMARY KEY, guid TEXT, text TEXT, handle_id INTEGER, is_from_me INTEGER, date INTEGER, date_edited INTEGER, associated_message_type INTEGER);
      CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
      INSERT INTO handle VALUES (1,'+15105550001'),(2,'+15105550002'),(9,'+19999999999');
      INSERT INTO chat VALUES (1,'${GROUP}',43),(2,'+15105550002',45),(3,'+19999999999',45);
      INSERT INTO chat_handle_join VALUES (1,1),(1,2),(3,9);`);
    return d;
  };
  const ns = (ms: number) => BigInt(ms - Date.UTC(2001, 0, 1)) * 1000000n + 123456n;

  it("hands a member's edited private answer to the agent once, and ignores group edits, strangers and old edits", async () => {
    const d = editDb();
    const t0 = Date.parse("2026-12-01T20:00:00Z");
    const ins = d.prepare(`INSERT INTO message VALUES (?, ?, ?, ?, 0, ?, ?, 0)`);
    const join = d.prepare(`INSERT INTO chat_message_join VALUES (?, ?)`);
    ins.run(1, "a", "up to $12", 2, ns(t0 - 60_000), ns(t0 + 5_000)); join.run(2, 1); // Blake corrected $15 to $12
    ins.run(2, "b", "defuse plan lunch", 1, ns(t0 - 60_000), ns(t0 + 6_000)); join.run(1, 2); // an edit in the group
    ins.run(3, "c", "hello", 9, ns(t0 - 60_000), ns(t0 + 7_000)); join.run(3, 3); // a stranger
    ins.run(4, "d", "old edit", 2, ns(t0 - 90_000), ns(t0 - 30_000)); join.run(2, 4); // before the runner started
    const cursor: MacCursor = { lastRowid: 4, refs: {}, pending: [] };
    const got: Inbound[] = [];
    const agent = { handle: async (m: Inbound) => { got.push(m); return []; }, tick: async () => [] };
    const deps = { db: d, cfg: { groups: [GROUP], names: {} }, cursor, agent, persist: () => {}, send: async () => {}, now: () => t0 };
    await macCycle(deps);
    await macCycle(deps);
    expect(got.map((m) => [m.thread.kind, m.from, m.text])).toEqual([["private", "+15105550002", "up to $12"]]);
    expect(cursor.lastEditMs).toBeGreaterThanOrEqual(t0 + 7_000);
  });

  it("doesn't hand over an edit twice: not with its own message in the same read, not via two chats, not after stop, not when unsent", async () => {
    const d = editDb();
    d.exec(`ALTER TABLE message ADD COLUMN date_retracted INTEGER; INSERT INTO chat VALUES (4, 'SMS;-;+15105550002', 45);`);
    const t0 = Date.parse("2026-12-01T20:00:00Z");
    const ins = d.prepare(`INSERT INTO message VALUES (?, ?, ?, ?, 0, ?, ?, 0, ?)`);
    const join = d.prepare(`INSERT INTO chat_message_join VALUES (?, ?)`);
    const cursor: MacCursor = { lastRowid: 0, refs: {}, pending: [] };
    const got: string[] = [];
    const stopped: Record<string, true> = {};
    const agent = { handle: async (m: Inbound) => { got.push(m.id); return []; }, tick: async () => [], state: { stopped } };
    const deps = { db: d, cfg: { groups: [GROUP], names: {} }, cursor, agent, persist: () => {}, send: async () => {}, now: () => t0 };
    ins.run(1, "a", "up to $12", 2, ns(t0 + 1_000), ns(t0 + 2_000), 0); join.run(2, 1); join.run(4, 1); // sent and edited while the runner was off; in two chats
    await macCycle(deps);
    await macCycle(deps);
    expect(got).toEqual(["a"]); // read once, already with the edited words
    ins.run(2, "b", "up to $20", 2, ns(t0 + 3_000), null, 0); join.run(2, 2);
    await macCycle(deps);
    d.prepare(`UPDATE message SET text = 'up to $25', date_edited = ? WHERE ROWID = 2`).run(ns(t0 + 9_000));
    ins.run(3, "c", "never mind", 2, ns(t0 + 4_000), ns(t0 + 9_500), ns(t0 + 9_500)); join.run(2, 3); // unsent
    await macCycle(deps);
    expect(got.filter((x) => x.includes(":edit:"))).toHaveLength(1); // b's edit, once, via one chat; c was handled as new, its unsend ignored
    stopped["+15105550002"] = true;
    d.prepare(`UPDATE message SET text = 'up to $30', date_edited = ? WHERE ROWID = 2`).run(ns(t0 + 20_000));
    await macCycle(deps);
    expect(got.filter((x) => x.includes(":edit:"))).toHaveLength(1); // someone who said stop is left alone
  });
});
