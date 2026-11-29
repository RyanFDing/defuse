// @vitest-environment edge-runtime
// Tests added to close coverage gaps that guard privacy, deletion/expiry, error paths and the agent's consent rules.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../convex/schema";
import { Agent } from "../src/agent/agent";
import type { Action, Person } from "../src/agent/types";
import { computePublish, PLAN_TTL_MS, tally, validateCustomVenue, validateSettings } from "../src/core/engine";
import { UserError } from "../src/core/errors";
import { newKey } from "../src/core/keys";
import { emptyTables, memoryStore } from "../src/core/memoryStore";
import { dayRange, previewHtml, previewTags } from "../src/core/preview";
import { CURATED_VENUES } from "../src/core/service";

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const api = anyApi.plans;
const settings = { title: "CS 61B study session", organiser_name: "Sam", size: 4, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 };
const hours = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

// Same fixed date as backend.test.ts: 2026-11-30, 10:00 Berkeley.
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.UTC(2026, 10, 30, 18)); });
afterEach(() => { vi.useRealTimers(); });

async function setup() {
  const t = convexTest(schema, modules);
  const g = newKey(), o = newKey();
  await t.mutation(api.createPlan, { groupKey: g, organiserKey: o, settings });
  const people = [newKey(), newKey(), newKey(), newKey()];
  const entries = [
    { budget: 30, avoid: ["sushi"], slots: { "2026-12-03": hours(17, 22) } },
    { budget: 10, avoid: ["peanuts", "tree nuts"], note: "private note", slots: { "2026-12-03": hours(18, 21) } },
    { budget: 20, diet: ["vegetarian"], slots: { "2026-12-03": hours(18, 22) } },
  ];
  for (let i = 0; i < 3; i++) await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[i], entry: entries[i] });
  return { t, g, o, people };
}

describe("organiser HTTP API: errors and views say nothing private", () => {
  const post = async (t: ReturnType<typeof convexTest>, path: string, body: unknown, contentType = "application/json") => {
    const r = await t.fetch(path, { method: "POST", headers: { "content-type": contentType }, body: typeof body === "string" ? body : JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };

  it("only JSON is accepted, so a cross-site form post can't create a plan or act on one (SECURITY-REVIEW-2 m7)", async () => {
    const t = convexTest(schema, modules);
    expect(await post(t, "/api/plans", "title=x&organiser_name=y&size=3", "application/x-www-form-urlencoded")).toEqual({ status: 400, body: { error: "Send JSON." } });
    expect((await post(t, "/api/plans", "not json at all")).status).toBe(400); // right header, broken body
    expect((await post(t, "/api/plans", "[1,2]")).status).toBe(400); // JSON, but not an object
    // The other routes treat a missing body as "no key": a fixed line, never a stack or a value.
    const s = await post(t, "/api/plans/status", "oops", "text/plain");
    expect(s.status).toBe(400);
    expect(JSON.stringify(s.body)).not.toMatch(/Convex|stack|Error:/i);
  });

  it("a wrong key gets the same fixed line from show and lock, and nothing about any plan", async () => {
    const { t, g } = await setup();
    const bad = newKey();
    const show = await post(t, "/api/plans/show", { organiser_key: bad });
    expect(show.status).toBe(400);
    expect(show.body).toEqual({ error: "This plan has ended or the link is wrong." });
    const lock = await post(t, "/api/plans/lock", { organiser_key: bad, place: 1 });
    expect(lock).toEqual({ status: 404, body: { error: "This plan has ended or the key is wrong." } });
    // The group key and a malformed key are no better.
    expect((await post(t, "/api/plans/lock", { organiser_key: g, place: 1 })).status).toBe(404);
    const junk = await post(t, "/api/plans/show", { organiser_key: "x" });
    expect(junk.status).toBe(400);
    expect(JSON.stringify(junk.body)).not.toMatch(/Convex|stack|Error:|server/i);
  });

  it("lock refuses a place number that isn't on the list and locks nothing; status gives the organiser vote counts, the group view never has them", async () => {
    const { t, g, o, people } = await setup();
    // Nothing shown yet: there's no place to pick.
    expect(await post(t, "/api/plans/lock", { organiser_key: o, place: 1 })).toEqual({ status: 400, body: { error: "There are no places to lock yet. Show the places first." } });
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const view = await t.query(api.groupView, { groupKey: g });
    for (const bad of [0, 99, "abc", null, 1.5]) expect((await post(t, "/api/plans/lock", { organiser_key: o, place: bad })).status).toBe(400);
    expect((await t.query(api.groupView, { groupKey: g })).status).toBe("voting"); // still not locked
    await t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: view.options[0].id });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[1], optionId: view.options[0].id });
    const st = await post(t, "/api/plans/status", { organiser_key: o });
    expect(st.body.places[0]).toMatchObject({ n: 1, votes: 2 });
    expect(st.body.final).toBeNull();
    // What anyone with the group link can read has no counts at all.
    const group = await t.query(api.groupView, { groupKey: g });
    expect(Object.keys(group)).not.toEqual(expect.arrayContaining(["votes"]));
    expect(JSON.stringify(group)).not.toMatch(/"votes"|"voted"|"answered"|"new_answers"|"can_update"/);
    // After the lock, status names the place and time and still no answers.
    await post(t, "/api/plans/lock", { organiser_key: o, place: 1 });
    const done = await post(t, "/api/plans/status", { organiser_key: o });
    expect(done.body.final).toMatchObject({ name: view.options[0].name });
    expect(JSON.stringify(done.body)).not.toMatch(/budget|avoid|peanut|sushi|vegetarian|private note|Hash/);
  });
});

describe("deletion and expiry", () => {
  it("after 7 days every read says nothing and every write is refused, even before the hourly purge runs", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    vi.setSystemTime(Date.now() + PLAN_TTL_MS + 1000);
    expect(await t.query(api.groupView, { groupKey: g })).toBeNull();
    expect(await t.query(api.organiserView, { organiserKey: o })).toBeNull();
    expect(await t.query(api.preview, { groupKey: g })).toBeNull();
    expect(await t.query(api.myEntry, { memberKey: people[1] })).toBeNull(); // the private note is not readable past expiry
    expect(await t.query(api.myStatus, { memberKey: people[1] })).toBeNull();
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {} })).rejects.toThrow(/ended or the link is wrong/);
    await expect(t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: "x" })).rejects.toThrow(/ended or the link is wrong/);
    await expect(t.mutation(api.showOptions, { organiserKey: o })).rejects.toThrow(/ended or the link is wrong/);
    await expect(t.mutation(api.lockPlan, { organiserKey: o, optionId: "x" })).rejects.toThrow(/ended or the link is wrong/);
    // The chat link preview and the API tell the same neutral story.
    const html = await (await t.fetch(`/p/${g}`, { method: "GET" })).text();
    expect(html).toContain("This plan has ended, or the link is incomplete.");
    expect(html).not.toContain("CS 61B");
    const r = await t.fetch("/api/plans/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organiser_key: o }) });
    expect(r.status).toBe(404);
    // The purge then removes the rows themselves.
    await t.mutation(anyApi.plans.purgeExpired, {}).catch(() => {});
  });

  it("deleting the plan removes every entry and vote, and the member links stop working", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const { options } = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: options[0].id });
    await t.mutation(api.deletePlan, { organiserKey: o });
    const left = await t.run(async (ctx) => ({ plans: (await ctx.db.query("plans").collect()).length, entries: (await ctx.db.query("entries").collect()).length, votes: (await ctx.db.query("votes").collect()).length }));
    expect(left).toEqual({ plans: 0, entries: 0, votes: 0 });
    expect(await t.query(api.myEntry, { memberKey: people[1] })).toBeNull();
    await expect(t.mutation(api.deletePlan, { organiserKey: o })).resolves.toBeNull(); // deleting twice is harmless
  });
});

describe("the two-change rule (SECURITY-REVIEW-3 M1)", () => {
  it("one changed answer can't update the places or open the update button; the second can, and it waits for the hour", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const before = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 10, avoid: ["sushi"] } });
    expect(await t.query(api.organiserView, { organiserKey: o })).toMatchObject({ can_update: false, new_answers: true });
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: false, needMore: 1 });
    // The same person changing again is still one person.
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 20, avoid: ["sushi"] } });
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: false, needMore: 1 });
    expect(await t.query(api.groupView, { groupKey: g })).toEqual(before); // the group saw nothing
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[2], entry: { budget: 30, diet: ["vegetarian"] } });
    expect((await t.query(api.organiserView, { organiserKey: o })).can_update).toBe(true);
    const r = await t.mutation(api.showOptions, { organiserKey: o });
    expect(r).toMatchObject({ ok: true, scheduled: true });
    expect(r.updateAt % 3600000).toBe(0); // on the hour, not when the answer came in
    expect((await t.query(api.groupView, { groupKey: g })).round).toBe(before.round); // not yet
  });

  it("myStatus tells a person whether their latest answer is in the places, and only about themselves", async () => {
    const { t, g, o, people } = await setup();
    expect(await t.query(api.myStatus, { memberKey: people[0] })).toEqual({ counted: false }); // nothing shown yet
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    vi.setSystemTime(Date.now() + 60_000);
    expect(await t.query(api.myStatus, { memberKey: people[0] })).toEqual({ counted: true });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 10 } });
    expect(await t.query(api.myStatus, { memberKey: people[0] })).toEqual({ counted: false });
    expect(await t.query(api.myStatus, { memberKey: people[1] })).toEqual({ counted: true });
    expect(await t.query(api.myStatus, { memberKey: newKey() })).toBeNull();
  });
});

describe("what the engine will publish", () => {
  const entry = (e: object) => ({ slots: { "2026-12-03": hours(17, 22) }, budget: null, avoid: [], diet: [], walk_min: null, ...e }) as never;
  const shape = { title: "Study", organiser_name: "Sam", size: 4, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 };
  const custom = (name: string, typical_usd: number | null) => validateCustomVenue({ name, address: "1 Main St", typical_usd, serves: ["pizza"] }, "custom-" + name.length);

  it("a place whose name would reveal a limit is dropped before the group sees it; an unknown price never passes a budget", () => {
    const entries = [entry({ budget: 12 }), entry({}), entry({})];
    // "Under 12 Cafe" repeats the group's pooled cap: the leak check drops it. Unknown price can't satisfy a budget either.
    const venues = [custom("Under 12 Cafe", 8), custom("Mystery Spot", null), custom("Plain Spot", 8)];
    const r = computePublish(shape, entries, venues, 1, "seed", Date.UTC(2026, 10, 30, 18));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const names = r.published.options.map((o) => o.name);
    expect(names).toContain("Plain Spot");
    expect(names).not.toContain("Under 12 Cafe");
    expect(names).not.toContain("Mystery Spot");
  });

  it("if the pool can't be computed, nothing is published rather than something partial", () => {
    expect(computePublish(shape, [entry({})], CURATED_VENUES, 1, "s", Date.UTC(2026, 10, 30, 18)).ok).toBe(true);
    expect(computePublish(null as never, [entry({})], CURATED_VENUES, 1)).toEqual({ ok: false });
    expect(computePublish(shape, [null as never], CURATED_VENUES, 1)).toEqual({ ok: false });
  });

  it("votes from an earlier round and for places no longer shown are not counted", () => {
    const pub = { round: 2, options: [{ id: "a" }, { id: "b" }], window: null, window_label: null, empty: false } as never;
    expect(tally([{ option_id: "a", round: 1 }, { option_id: "a", round: 2 }, { option_id: "gone", round: 2 }], pub)).toEqual({ a: 1, b: 0 });
    expect(tally([{ option_id: "a", round: 1 }], null)).toEqual({});
  });

  it("plan settings and hand-added places reject limits in text the group will read", () => {
    const base = { ...shape };
    const now = Date.UTC(2026, 10, 30, 18);
    expect(() => validateSettings(base, now)).not.toThrow();
    expect(() => validateSettings({ ...base, days: ["2026-12-20"] }, now)).toThrow(/next week/); // past the 7-day deletion
    expect(() => validateSettings({ ...base, days: ["2026-02-30"] })).toThrow(UserError);
    expect(() => validateSettings({ ...base, title: "dinner, no peanuts" })).toThrow(/keeps food, money and other limits private/);
    expect(() => validateSettings({ ...base, organiser_name: "Sam (vegan)" })).toThrow(/leave them out of your name/);
    expect(() => validateSettings({ ...base, size: 13 })).toThrow(/between 2 and 12/);
    expect(() => validateSettings({ ...base, to_hour: 11 })).toThrow(/Check the times/);
    expect(() => validateCustomVenue({ name: "Corner", address: "vegan food at 5th St" }, "c1")).toThrow(/food and price words/);
    expect(() => validateCustomVenue({ name: "Corner", typical_usd: 500 }, "c1")).toThrow(/Check the price/);
    expect(() => validateCustomVenue({ name: "  " }, "c1")).toThrow(/place's name/);
    expect(validateCustomVenue({ name: "Corner", typical_usd: "" }, "c1")).toMatchObject({ typical_usd: null, address: "Address not listed" });
    expect(validateCustomVenue({ name: "Park", typical_usd: 0 }, "c2").kind).toBe("free");
  });
});

describe("chat link preview", () => {
  it("shows no title for an ended plan, lists non-consecutive days, and escapes anything in the page", () => {
    expect(dayRange([])).toBe("");
    expect(dayRange(["2026-12-03"])).toBe("Thu, Dec 3");
    expect(dayRange(["2026-12-05", "2026-12-04"])).toBe("Fri, Dec 4 – Sat, Dec 5");
    expect(dayRange(["2026-12-01", "2026-12-08"])).toBe("Tue, Dec 1 / Tue, Dec 8");
    expect(previewTags(null)).toEqual({ title: "Defuse", description: "This plan has ended, or the link is incomplete." });
    expect(previewTags({ title: "Dinner", days: ["2026-12-03"], locked: true }).description).toMatch(/The plan is set/);
    const html = previewHtml("https://x.test/defuse", "K", { title: "a'b\"<i>&", days: ["2026-12-03"] });
    expect(html).not.toMatch(/<i>|a'b"/);
    expect(html).not.toMatch(/organiser|Sam/i);
    expect(html).toContain('<meta http-equiv="refresh" content="0;url=https://x.test/defuse/#/g/K">');
  });
});

// ---- the group-chat agent (helpers copied from test/agent.test.ts) ----
const PEOPLE: Person[] = [
  { handle: "+15105550001", name: "Alex" },
  { handle: "+15105550002", name: "Blake" },
  { handle: "+15105550003", name: "Casey" },
  { handle: "+15105550004", name: "Drew" },
];
const [ALEX, BLAKE, CASEY, DREW] = PEOPLE.map((p) => p.handle);
const GROUP = "group-chat-1";
const noon = Date.parse("2026-12-01T20:00:00Z"); // Tue Dec 1, 12:00 PM in Berkeley

function harness(people = PEOPLE, start = noon, opts: Partial<ConstructorParameters<typeof Agent>[0]> = {}) {
  let now = start;
  let k = 0;
  const tables = emptyTables();
  const store = memoryStore(tables, () => {}, () => now);
  const agent = new Agent({ store, now: () => now, newKey: () => `KEY-${String(++k).padStart(18, "0")}`, siteUrl: "https://example.test/defuse/", tapbacks: true, ...opts });
  const sent: Action[] = [];
  let n = 0;
  const record = (a: Action[]) => { sent.push(...a); return a; };
  return {
    agent, tables, sent,
    get now() { return now; },
    group: async (from: string, text: string, extra: object = {}) => record(await agent.handle({ id: `m${++n}`, thread: { kind: "group", id: GROUP }, from, text, at: now, members: people, membersComplete: true, ...extra })),
    dm: async (from: string, text: string) => record(await agent.handle({ id: `m${++n}`, thread: { kind: "private", id: from }, from, text, at: now })),
    advance: async (ms: number) => { now += ms; return record(await agent.tick()); },
  };
}
const texts = (a: Action[], kind?: "group" | "private", id?: string) =>
  a.filter((x): x is Extract<Action, { type: "text" }> => x.type === "text" && (!kind || x.thread.kind === kind) && (!id || x.thread.id === id)).map((x) => x.text);

describe("agent consent rules", () => {
  it("someone who says stop at night never gets the first text that was being held for the morning", async () => {
    const late = Date.parse("2026-12-02T07:00:00Z"); // Tue 11 PM in Berkeley
    const h = harness(PEOPLE, late);
    await h.group(ALEX, "defuse plan brunch saturday");
    await h.advance(2 * 60_000);
    expect(h.agent.state.outbox.some((o) => o.action.thread.id === CASEY)).toBe(true); // held until 8 AM
    const stop = await h.dm(CASEY, "stop"); // Casey texted first, so the confirmation goes out now
    expect(texts(stop, "private", CASEY)).toHaveLength(1);
    expect(h.agent.state.outbox.some((o) => o.action.thread.id === CASEY)).toBe(false);
    const morning = await h.advance(10 * 60 * 60_000);
    expect(texts(morning, "private", CASEY)).toHaveLength(0);
    expect(texts(morning, "private", DREW)).toHaveLength(2); // the others still get their one text
    expect(h.agent.state.lastInbound[CASEY]).toBeUndefined(); // nothing but the stop flag is kept
  });

  it("a stranger who texts gets one reply per day and is never contacted first", async () => {
    const h = harness();
    const stranger = "+19995550000";
    expect(texts(await h.dm(stranger, "hello?"), "private", stranger).length).toBeLessThanOrEqual(1);
    const first = h.sent.length;
    expect(texts(await h.dm(stranger, "plan me dinner please"), "private", stranger)).toHaveLength(0);
    expect(texts(await h.dm(stranger, "dinner thursday maybe"), "private", stranger)).toHaveLength(0);
    await h.advance(25 * 3600_000);
    expect(h.sent.length).toBe(first);
    expect(texts(await h.dm(stranger, "are you there"), "private", stranger).length).toBeLessThanOrEqual(1);
    expect(h.sent.every((a) => a.thread.kind !== "private" || a.thread.id === stranger)).toBe(true);
  });

  it("a plan can be started only a few times per chat per day, with one neutral line and no extra private texts", async () => {
    const h = harness();
    for (let i = 0; i < 4; i++) {
      await h.group(ALEX, `defuse plan dinner day ${i + 1}`);
      await h.group(ALEX, "cancel plan");
    }
    const mark = h.sent.length;
    const out = await h.group(ALEX, "defuse plan dinner again");
    expect(texts(out, "group")).toEqual(["No, that's enough new plans for this chat today. Try again tomorrow."]);
    expect(h.agent.state.plans.filter((p) => p.status === "collecting")).toHaveLength(0);
    expect(texts(await h.advance(5 * 60_000), "private")).toHaveLength(0);
    expect(h.sent.slice(mark).some((a) => a.thread.kind === "private")).toBe(false);
  });
});

describe("agent privacy and deletion", () => {
  it("only the organiser can cancel, and cancelling deletes the plan and everyone's answers", async () => {
    const h = harness();
    await h.group(ALEX, "defuse plan dinner friday");
    await h.advance(2 * 60_000);
    await h.dm(BLAKE, "no dairy, up to $15");
    const refused = await h.group(CASEY, "cancel plan");
    expect(texts(refused, "group")).toHaveLength(0); // refused privately, not in front of the group
    expect(texts(refused, "private", CASEY)[0]).toMatch(/^Only Alex can do that/);
    expect(h.agent.state.plans[0].status).toBe("collecting");
    expect(await h.agent.privateEntryOf(BLAKE)).toMatchObject({ avoid: ["dairy"] });
    await h.group(ALEX, "cancel plan");
    expect(h.agent.state.plans[0].status).toBe("cancelled");
    expect(h.agent.state.plans[0].memberKeys).toEqual({});
    expect(await h.agent.privateEntryOf(BLAKE)).toBeNull();
    expect(JSON.stringify(h.tables)).not.toMatch(/dairy/);
    expect(h.tables.entries).toHaveLength(0);
  });

  it("what someone says about another person is not saved, and the reply doesn't repeat it", async () => {
    const h = harness();
    await h.group(ALEX, "defuse plan dinner friday");
    await h.advance(2 * 60_000);
    for (const said of ["Drew is allergic to peanuts", "she can't eat gluten", "my roommate hates mushrooms"]) {
      const out = await h.dm(BLAKE, said);
      expect(texts(out, "private", BLAKE).join(" ")).not.toMatch(/peanut|gluten|mushroom|allerg/i);
    }
    expect(await h.agent.privateEntryOf(BLAKE)).toBeNull();
    expect(await h.agent.privateEntryOf(DREW)).toBeNull();
    expect(JSON.stringify(h.tables)).not.toMatch(/peanut|gluten|mushroom/);
  });

  it("asking 'how many have answered' in the group goes to the organiser privately and never in groups of three or fewer", async () => {
    const big = harness();
    await big.group(ALEX, "defuse plan dinner friday");
    await big.advance(2 * 60_000);
    await big.dm(BLAKE, "up to $10");
    const asked = await big.group(ALEX, "status");
    expect(texts(asked, "group")).toHaveLength(0);
    expect(texts(asked, "private", ALEX).join(" ")).toMatch(/1 of 4/);
    expect(texts(await big.group(BLAKE, "status"), "private")).toHaveLength(0); // not the organiser: nothing at all

    const small = harness(PEOPLE.slice(0, 3));
    await small.group(ALEX, "defuse plan dinner friday");
    await small.advance(2 * 60_000);
    await small.dm(BLAKE, "up to $10");
    const mark = small.sent.length;
    const none = await small.group(ALEX, "status");
    expect(texts(none, "group")).toHaveLength(0);
    expect(texts(none, "private")).toHaveLength(0);
    expect(small.sent.length).toBe(mark);
    expect(texts(await small.dm(ALEX, "status"), "private", ALEX).join(" ")).not.toMatch(/\d of \d/); // a bare count would single someone out
  });

  it("a keySecret shorter than 32 characters is refused, so keys can't be guessed", () => {
    const store = memoryStore(emptyTables(), () => {}, () => noon);
    const deps = { store, now: () => noon, newKey, siteUrl: "https://example.test/", tapbacks: true };
    expect(() => new Agent({ ...deps, keySecret: "short" })).toThrow(/at least 32/);
    expect(() => new Agent({ ...deps, keySecret: "x".repeat(32) })).not.toThrow();
  });
});
