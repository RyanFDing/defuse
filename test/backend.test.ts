// @vitest-environment edge-runtime
// The real backend functions (convex/plans.ts) on convex-test's mock Convex backend.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../convex/schema";
import { PLAN_TTL_MS } from "../src/core/engine";
import { newKey } from "../src/core/keys";

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const api = anyApi.plans;
const settings = { title: "CS 61B study session", organiser_name: "Sam", size: 4, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 };
const hours = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

// Plans only take days in the next week (PRO-BAR M4), so the tests run on a fixed date: 2026-11-30, 10:00 Berkeley.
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

const PRIVATE = /budget|avoid|diet|slots|walk_min|note|peanut|sushi|vegetarian|private note|memberHash|organiserHash|groupHash|customVenues|answered/;

describe("backend isolation", () => {
  it("a person's link reads only their own entry", async () => {
    const { t, people } = await setup();
    const mine = await t.query(api.myEntry, { memberKey: people[1] });
    expect(mine).toMatchObject({ budget: 10, avoid: ["peanut", "tree nut"] });
    expect(mine).not.toHaveProperty("note"); // a free-text note is never stored (live review L2)
    const other = await t.query(api.myEntry, { memberKey: people[0] });
    expect(JSON.stringify(other)).not.toMatch(/peanut|private note/);
    expect(await t.query(api.myEntry, { memberKey: people[3] })).toBeNull(); // a key that never answered reads nothing
  });

  it("the group link cannot read any raw entry, count or pooled value, before or after options are shown", async () => {
    const { t, g, o } = await setup();
    const before = await t.query(api.groupView, { groupKey: g });
    expect(JSON.stringify(before)).not.toMatch(PRIVATE);
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const after = await t.query(api.groupView, { groupKey: g });
    expect(after.options.length).toBeGreaterThan(0);
    expect(JSON.stringify(after)).not.toMatch(PRIVATE);
    expect(JSON.stringify(after)).not.toMatch(/\$\d|"10"|cap/);
  });

  it("the group key is not an organiser key or a member key", async () => {
    const { t, g, o } = await setup();
    expect(await t.query(api.organiserView, { organiserKey: g })).toBeNull();
    expect(await t.query(api.myEntry, { memberKey: g })).toBeNull();
    expect(await t.query(api.groupView, { groupKey: o })).toBeNull();
    await expect(t.mutation(api.showOptions, { organiserKey: g, confirmFew: true })).rejects.toThrow();
    await expect(t.mutation(api.deletePlan, { organiserKey: g })).resolves.toBeNull();
    expect(await t.query(api.groupView, { groupKey: g })).not.toBeNull(); // the group key could not delete it
  });

  it("the organiser sees a count, never entries", async () => {
    const { t, o } = await setup();
    const view = await t.query(api.organiserView, { organiserKey: o });
    expect(view.answered).toBe(3);
    expect(JSON.stringify(view)).not.toMatch(/budget|avoid|peanut|sushi|vegetarian|private note|Hash/);
  });

  it("someone who only voted isn't counted as having answered (0700-review M1)", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const { options } = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: {}, voteOnly: true });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[3], optionId: options[0].id });
    expect(await t.query(api.organiserView, { organiserKey: o })).toMatchObject({ answered: 3, voted: 1 });
    expect(await t.query(api.myEntry, { memberKey: people[3] })).toMatchObject({ vote_only: true }); // only its owner reads this
    expect(await t.query(api.myEntry, { memberKey: people[0] })).not.toHaveProperty("vote_only");
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: { avoid: ["pizza"] } });
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(4);
    // voteOnly is ignored on an entry with answers in it
    const late = newKey();
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: late, entry: { budget: 15 }, voteOnly: true });
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(5);
    // a real answer can't keep the vote-only mark by sending it again (SECURITY-REVIEW-4 M1)
    const sneaky = newKey();
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: sneaky, entry: {}, voteOnly: true });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: sneaky, entry: { budget: 0 }, voteOnly: true });
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(6);
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: sneaky, entry: {}, voteOnly: true });
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(6); // once a real answer, always counted
  });

  it("throwaway vote-only votes can't make \"Most votes in the group\" (SECURITY-REVIEW-4 m1)", async () => {
    const { t, g, o } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const { options } = await t.query(api.groupView, { groupKey: g });
    for (let i = 0; i < 3; i++) {
      const k = newKey();
      await t.mutation(api.saveEntry, { groupKey: g, memberKey: k, entry: {}, voteOnly: true });
      await t.mutation(api.vote, { groupKey: g, memberKey: k, optionId: options[0].id });
    }
    await t.mutation(api.lockPlan, { organiserKey: o, optionId: options[0].id });
    expect((await t.query(api.groupView, { groupKey: g })).final.by_majority).toBe(false);
  });

  it("a plan whose days have all passed can't be locked (QA-PASS-2 M2)", async () => {
    const { t, g, o } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const { options } = await t.query(api.groupView, { groupKey: g });
    vi.setSystemTime(Date.UTC(2026, 11, 5, 18)); // Dec 5: the plan's one day, Dec 3, is over; the plan itself lives to Dec 7
    await expect(t.mutation(api.lockPlan, { organiserKey: o, optionId: options[0].id })).rejects.toThrow(/days have passed/);
  });

  it("before the vote, a vote-only flag is ignored, so throwaways can't hide from the count (REGRESSION-REVIEW M4)", async () => {
    const t = convexTest(schema, modules);
    const g = newKey(), o = newKey();
    await t.mutation(api.createPlan, { groupKey: g, organiserKey: o, settings });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: { budget: 15 } });
    for (let i = 0; i < 2; i++) await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {}, voteOnly: true });
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(3);
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toMatchObject({ ok: false, needsConfirm: 3 });
  });

  it("a plan takes at most MAX_ENTRIES_PER_PLAN answers, so deleting it stays bounded (SECURITY-REVIEW-4 B1)", async () => {
    const { t, g, o } = await setup();
    const { MAX_ENTRIES_PER_PLAN } = await import("../src/core/service");
    // The cap counts answers ever added, from a hidden start of 0-29, so it fills a little before MAX and deleting doesn't reopen it.
    const keys: string[] = [];
    let added = 3;
    for (;;) {
      const k = newKey();
      try { await t.mutation(api.saveEntry, { groupKey: g, memberKey: k, entry: {} }); } catch (e) { expect(String(e)).toMatch(/plan is full/); break; }
      keys.push(k); added++;
    }
    expect(added).toBeGreaterThan(MAX_ENTRIES_PER_PLAN - 30);
    expect(added).toBeLessThanOrEqual(MAX_ENTRIES_PER_PLAN);
    await t.mutation(api.deleteEntry, { memberKey: keys[0] });
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {} })).rejects.toThrow(/plan is full/);
    await t.mutation(api.deletePlan, { organiserKey: o });
    expect(await t.run(async (ctx) => (await ctx.db.query("entries").collect()).length)).toBe(0);
  });

  it("the database stores only hashes of keys", async () => {
    const { t, g, o, people } = await setup();
    const dump = JSON.stringify(await t.run(async (ctx) => ({
      plans: await ctx.db.query("plans").collect(), entries: await ctx.db.query("entries").collect(),
    })));
    for (const k of [g, o, ...people]) expect(dump).not.toContain(k);
  });

  it("rejects malformed keys and entries", async () => {
    const { t, g } = await setup();
    await expect(t.query(api.groupView, { groupKey: "short" })).rejects.toThrow();
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: { budget: 11 } })).rejects.toThrow(/band/);
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: { avoid: ["x".repeat(41)] } })).rejects.toThrow();
  });
});

describe("the flow", () => {
  it("show options → vote → late answer → update on the hour clears votes → lock → calendar data", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 1, 20, 17, 43));
    const { t, g, o, people } = await setup();
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: false, needsConfirm: 3 });
    expect(await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true })).toEqual({ ok: true });
    let view = await t.query(api.groupView, { groupKey: g });
    expect(view.status).toBe("voting");
    const first = view.options[0].id;
    await t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: first });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[1], optionId: first });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[1], optionId: first }); // voting twice still counts once
    view = await t.query(api.groupView, { groupKey: g });
    expect(view.votes).toBeUndefined(); // counts are the organiser's only (PRO-BAR minor)
    expect((await t.query(api.organiserView, { organiserKey: o })).votes[first]).toBe(2);
    await expect(t.mutation(api.vote, { groupKey: g, memberKey: people[3], optionId: first })).rejects.toThrow(/Answer first/);

    expect(await t.query(api.myStatus, { memberKey: people[0] })).toEqual({ counted: true });
    vi.setSystemTime(Date.now() + 60_000);
    // A late answer changes nothing until the organiser updates, and one change alone can't be shown (it would point at one person).
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: { budget: 0 } });
    expect((await t.query(api.groupView, { groupKey: g })).options).toEqual(view.options);
    expect(await t.query(api.organiserView, { organiserKey: o })).toMatchObject({ new_answers: true, can_update: false });
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: false, needMore: 1 });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 20, avoid: ["sushi"] } });
    expect((await t.query(api.organiserView, { organiserKey: o })).can_update).toBe(true);
    expect(await t.query(api.myStatus, { memberKey: people[3] })).toEqual({ counted: false });
    // The update waits for the next full hour, so when the list changes doesn't follow when an answer came in (PRO-BAR B2).
    const hour = Date.UTC(2026, 11, 1, 21);
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: true, updateAt: hour, scheduled: true });
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: true, updateAt: hour }); // a second tap queues nothing new
    expect((await t.query(api.groupView, { groupKey: g })).round).toBe(1);
    expect(await t.query(api.organiserView, { organiserKey: o })).toMatchObject({ update_at: hour, can_update: false });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    view = await t.query(api.groupView, { groupKey: g });
    expect(view.round).toBe(2);
    expect(view.change_notice).toBe("changed");
    expect(JSON.stringify({ n: view.change_notice, o: view.options })).not.toMatch(/Sam|budget|sushi|\$\d/); // the notice names nobody and gives no reason
    expect(view.options.every((x: { kind: string }) => x.kind === "free")).toBe(true);
    expect(Object.values((await t.query(api.organiserView, { organiserKey: o })).votes).every((n) => n === 0)).toBe(true);
    vi.useRealTimers();

    await t.mutation(api.lockPlan, { organiserKey: o, optionId: view.options[0].id });
    view = await t.query(api.groupView, { groupKey: g });
    expect(view.status).toBe("final");
    expect(view.final.option.id).toBe(view.options[0].id);
    expect(view.final.window).toEqual({ day: "2026-12-03", start: 18, end: 20 });
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: {} })).rejects.toThrow(/locked/);
  });

  it("hand-added places get the same reply whether or not they fit (AUDIT B1), at most five", async () => {
    const { t, o } = await setup();
    const fitsNobody = await t.mutation(api.addPlace, { organiserKey: o, place: { name: "Peanut Palace", typical_usd: 40, serves: ["peanut noodles"] } });
    const fitsAll = await t.mutation(api.addPlace, { organiserKey: o, place: { name: "Corner Café", typical_usd: 5, serves: ["tea"] } });
    expect(fitsNobody).toEqual(fitsAll);
    for (let i = 0; i < 3; i++) await t.mutation(api.addPlace, { organiserKey: o, place: { name: `P${i}` } });
    await expect(t.mutation(api.addPlace, { organiserKey: o, place: { name: "P6" } })).rejects.toThrow(/up to 5/);
  });

  it("a person can delete their own entry and votes", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const view = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[1], optionId: view.options[0].id });
    await t.mutation(api.deleteEntry, { memberKey: people[1] });
    expect(await t.query(api.myEntry, { memberKey: people[1] })).toBeNull();
    const rows = await t.run(async (ctx) => ({ e: await ctx.db.query("entries").collect(), v: await ctx.db.query("votes").collect() }));
    expect(rows.e).toHaveLength(2);
    expect(rows.v).toHaveLength(0);
    expect((await t.query(api.organiserView, { organiserKey: o })).answered).toBe(2);
  });

  it("the organiser can delete the whole plan", async () => {
    const { t, g, o } = await setup();
    await t.mutation(api.deletePlan, { organiserKey: o });
    expect(await t.query(api.groupView, { groupKey: g })).toBeNull();
    const rows = await t.run(async (ctx) => [...(await ctx.db.query("plans").collect()), ...(await ctx.db.query("entries").collect())]);
    expect(rows).toHaveLength(0);
  });

  it("plans expire after 7 days and the hourly job deletes them", async () => {
    const { t, g, people } = await setup();
    await t.run(async (ctx) => {
      for (const p of await ctx.db.query("plans").collect()) await ctx.db.patch(p._id, { expiresAt: Date.now() - 1 });
    });
    expect(await t.query(api.groupView, { groupKey: g })).toBeNull();
    expect(await t.query(api.myEntry, { memberKey: people[0] })).toBeNull();
    await t.mutation(anyApi.plans.purgeExpired, {});
    const rows = await t.run(async (ctx) => [...(await ctx.db.query("plans").collect()), ...(await ctx.db.query("entries").collect()), ...(await ctx.db.query("votes").collect())]);
    expect(rows).toHaveLength(0);
    expect(PLAN_TTL_MS).toBe(7 * 24 * 3600 * 1000);
  });

  it("has no answer cap, so the group link can't count answers by filling one up (SECURITY-REVIEW M1)", async () => {
    const { t, g } = await setup();
    for (let i = 0; i < 20; i++) await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {} });
  });

  it("a first showing needs 3 answers when the group is bigger than 3 (SECURITY-REVIEW M2)", async () => {
    const t = convexTest(schema, modules);
    const g = newKey(), o = newKey();
    await t.mutation(api.createPlan, { groupKey: g, organiserKey: o, settings });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: { budget: 10 } });
    expect(await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true })).toEqual({ ok: false, needMore: 2 });
  });

  it("deleting answers after a showing counts as a change (SECURITY-REVIEW m1); a locked plan stays locked (m3)", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    await t.mutation(api.deleteEntry, { memberKey: people[1] });
    expect((await t.query(api.organiserView, { organiserKey: o })).new_answers).toBe(true);
    const view = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.lockPlan, { organiserKey: o, optionId: view.options[0].id });
    await expect(t.mutation(api.lockPlan, { organiserKey: o, optionId: view.options[1].id })).rejects.toThrow(/already locked/);
  });

  it("internal errors reach the browser as a generic line (SECURITY-REVIEW m8)", async () => {
    const { t } = await setup();
    const err = await t.mutation(api.saveEntry, { groupKey: newKey(), memberKey: newKey(), entry: {} }).catch((e: { data?: string }) => e);
    expect(err.data).toBe("This plan has ended or the link is wrong.");
    const err2 = await t.mutation(api.createPlan, { groupKey: newKey(), organiserKey: newKey(), settings: { ...settings, days: ["2026-13-45"] } }).catch((e: { data?: string }) => e);
    expect(err2.data).toBe("Pick one to three days.");
  });

  it("an all-skip answer saved just to vote doesn't flag an update, and an update that changes nothing keeps votes (PSYCH-SITE M2)", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const view = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: view.options[0].id });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: {} });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[3], optionId: view.options[0].id });
    expect((await t.query(api.organiserView, { organiserKey: o })).new_answers).toBe(false);
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: false, needMore: 2 });
    const after = await t.query(api.groupView, { groupKey: g });
    expect(after.round).toBe(view.round);
    expect((await t.query(api.organiserView, { organiserKey: o })).votes[view.options[0].id]).toBe(2);
  });
});


describe("group-chat agent on Convex (relay transport)", () => {
  it("a webhook message runs the agent against the same database and is handled once", async () => {
    const t = convexTest(schema, modules);
    const keys = () => Array.from({ length: 16 }, newKey);
    const msg = (from: string, content: string, handle: string, group = "grp-1") => ({ content, from_number: from, is_outbound: false, message_handle: handle, group_id: group });
    const out = await t.mutation(anyApi.agent.handleWebhook, { body: msg("+15105550001", "defuse plan dinner friday", "h1"), keys: keys() });
    expect(out.map((a: { text?: string }) => a.text)[0]).toMatch(/^Hi, I'm Defuse, a bot\./);
    expect(await t.mutation(anyApi.agent.handleWebhook, { body: msg("+15105550001", "defuse plan dinner friday", "h1"), keys: keys() })).toEqual([]); // relay retry
    const plans = await t.run(async (ctx) => ctx.db.query("plans").collect());
    expect(plans).toHaveLength(1); // the same plan the web page reads
    const state = await t.run(async (ctx) => ctx.db.query("agentState").collect());
    expect(JSON.stringify(state)).not.toMatch(/organiserHash/);
  });
});

describe("two people at once", () => {
  it("simultaneous answers, edits and votes all land, once each", async () => {
    const { t, g, o, people } = await setup();
    const extra = Array.from({ length: 6 }, () => newKey());
    await Promise.all([
      ...extra.map((k, i) => t.mutation(api.saveEntry, { groupKey: g, memberKey: k, entry: { budget: [10, 15, 20, 30, 10, 15][i] } })),
      t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 15 } }),
      t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 20 } }),
    ]);
    const entries = await t.run(async (ctx) => ctx.db.query("entries").collect());
    expect(entries).toHaveLength(3 + 6); // no duplicate for the same key
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const view = await t.query(api.groupView, { groupKey: g });
    await Promise.all([...people.slice(0, 3), ...extra].map((k) => t.mutation(api.vote, { groupKey: g, memberKey: k, optionId: view.options[0].id })));
    expect((await t.query(api.organiserView, { organiserKey: o })).votes[view.options[0].id]).toBe(9);
  });
});

describe("organiser HTTP API (for a Grok Bot organiser)", () => {
  it("creates a plan, reports status without answers, shows places and locks one", async () => {
    const t = convexTest(schema, modules);
    const post = async (path: string, body: object) => {
      const r = await t.fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json() };
    };
    const made = await post("/api/plans", { title: "CS 61B session", organiser_name: "Sam", size: 4 });
    expect(made.status).toBe(200);
    expect(made.body.group_link).toMatch(/#\/g\/[A-Za-z0-9_-]{22}$/);
    const g = made.body.group_link.split("#/g/")[1];
    const o = made.body.organiser_key;
    for (const entry of [{ budget: 10 }, { avoid: ["peanut"] }, {}]) await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry });
    const st = await post("/api/plans/status", { organiser_key: o });
    expect(st.body).toMatchObject({ title: "CS 61B session", size: 4, answered: 3, status: "collecting", places: [] });
    expect(JSON.stringify(st.body)).not.toMatch(/peanut|budget|avoid/);
    expect((await post("/api/plans/show", { organiser_key: o })).body).toEqual({ ok: false, needsConfirm: 3 });
    expect((await post("/api/plans/show", { organiser_key: o, confirm_few: true })).body).toEqual({ ok: true });
    const st2 = await post("/api/plans/status", { organiser_key: o });
    expect(st2.body.places.length).toBeGreaterThan(0);
    const lock = await post("/api/plans/lock", { organiser_key: o, place: 1 });
    expect(lock.body).toMatchObject({ ok: true, place: st2.body.places[0].name });
    expect((await post("/api/plans/status", { organiser_key: g })).status).toBe(404); // the group key is not an organiser key
    expect((await post("/api/plans", { title: "Cheap eats", organiser_name: "Sam", size: 3 })).status).toBe(400);
  });
});

describe("chat link preview (PRO-BAR step 3)", () => {
  it("serves this plan's title and days, no organiser name, then opens the plan page", async () => {
    const { t, g } = await setup();
    const r = await t.fetch(`/p/${g}`, { method: "GET" });
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('<meta property="og:title" content="CS 61B study session · Thu, Dec 3">');
    expect(html).toContain("Add your free times and anything to plan around. Takes about a minute.");
    expect(html).toContain(`#/g/${g}`);
    expect(html).not.toMatch(/Sam|answer privately|Nobody sees/i);
    expect((await t.fetch("/p/not-a-key", { method: "GET" })).status).toBe(404);
    const gone = await (await t.fetch(`/p/${newKey()}`, { method: "GET" })).text();
    expect(gone).toContain("This plan has ended, or the link is incomplete.");
  });
  it("escapes the title", async () => {
    const { previewHtml } = await import("../src/core/preview");
    expect(previewHtml("https://x.test/defuse", "K", { title: '"><script>', days: ["2026-12-03"] })).not.toContain('"><script>');
  });
});

describe("days a plan can take (PRO-BAR M4)", () => {
  it("refuses a day after the plan would have deleted itself", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.createPlan, { groupKey: newKey(), organiserKey: newKey(), settings: { ...settings, days: ["2026-12-07"] } })).rejects.toThrow(/next week/);
    await t.mutation(api.createPlan, { groupKey: newKey(), organiserKey: newKey(), settings: { ...settings, days: ["2026-12-06"] } });
  });
});

describe("the two-change rule can't be met with throwaway answers (SECURITY-REVIEW-3 M1)", () => {
  it("a throwaway answer saved and deleted counts for nothing; a stale update hour is replaced", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 0 } }); // one real change
    const junk = newKey();
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: junk, entry: { walk_min: 25 } });
    await t.mutation(api.deleteEntry, { memberKey: junk });
    expect((await t.query(api.organiserView, { organiserKey: o })).can_update).toBe(false);
    // Throwaway answers beyond the group's size never count either.
    const extra = [newKey(), newKey()];
    for (const k of extra) await t.mutation(api.saveEntry, { groupKey: g, memberKey: k, entry: { walk_min: 25 } });
    expect((await t.query(api.organiserView, { organiserKey: o })).can_update).toBe(true); // the 4th person (a real slot) counts
    const ov = await t.run(async (ctx) => (await ctx.db.query("planState").collect())[0]);
    expect(ov.changedSince).toHaveLength(2);
  });
});

describe("chat link preview after FINAL-REVIEW", () => {
  it("lists days that don't run on, and says the plan is set once locked", async () => {
    const { previewTags, dayRange } = await import("../src/core/preview");
    expect(dayRange(["2026-12-03", "2026-12-04"])).toBe("Thu, Dec 3 – Fri, Dec 4");
    expect(dayRange(["2026-11-28", "2026-12-03"])).toBe("Sat, Nov 28 / Thu, Dec 3");
    expect(previewTags({ title: "Dinner", days: ["2026-12-03"], locked: true }).description).toMatch(/plan is set/);
  });
});

describe("a ceiling on new plans per hour (SECURITY-REVIEW-2 m7)", () => {
  it("refuses new plans past the hourly ceiling, then allows them again an hour later", async () => {
    const { memoryStore, emptyTables } = await import("../src/core/memoryStore");
    const svc = await import("../src/core/service");
    let now = Date.UTC(2026, 10, 30, 18);
    const s = memoryStore(emptyTables(), () => {}, () => now);
    const mk = () => svc.createPlan(s, { groupKey: newKey(), organiserKey: newKey(), settings });
    for (let i = 0; i < svc.PLANS_PER_HOUR; i++) { await mk(); now += 3000; } // 20 a minute: under the per-minute limit
    await expect(mk()).rejects.toThrow(/busy right now/);
    now += 3600_000 + 1;
    await mk();
  });
});

describe("convex store: plansExpiringAfter", () => {
  it("counts only plans that expire after the given time, up to the limit", async () => {
    const { convexStore } = await import("../convex/store");
    const t = convexTest(schema, modules);
    for (let i = 0; i < 3; i++) await t.mutation(api.createPlan, { groupKey: newKey(), organiserKey: newKey(), settings });
    const n = await t.run(async (ctx) => {
      const st = convexStore(ctx.db as never);
      return [await st.plansExpiringAfter(Date.now() + PLAN_TTL_MS - 3600_000, 10), await st.plansExpiringAfter(Date.now() + PLAN_TTL_MS + 1, 10), await st.plansExpiringAfter(0, 2)];
    });
    expect(n).toEqual([3, 0, 2]);
  });
});

describe("live review H1: saves don't touch the plan document the group page reads", () => {
  it("answers, edits, deletes and an update request leave the plan row unchanged; only planState moves", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const planRow = async () => t.run(async (ctx) => (await ctx.db.query("plans").collect())[0]);
    const stateRow = async () => t.run(async (ctx) => (await ctx.db.query("planState").collect())[0]);
    const before = await planRow();
    const stBefore = await stateRow();
    const extra = newKey();
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: extra, entry: { budget: 10 } }); // a new answer
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 15 } }); // an edit
    await t.mutation(api.deleteEntry, { memberKey: people[1] }); // a deletion
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toMatchObject({ ok: true, scheduled: true }); // an update request
    expect(await planRow()).toEqual(before);
    const st = await stateRow();
    expect(st.inserted).toBe(stBefore.inserted + 1);
    expect(st.changedSince.length).toBeGreaterThanOrEqual(2);
    expect(st.updateAt).toBeGreaterThan(Date.now());
    const view = JSON.stringify(await t.query(api.groupView, { groupKey: g }));
    expect(view).not.toMatch(/inserted|changedSince|publishedFrom|updateAt/);
  });
});

describe("live review M1: price tiers are decided at the first showing", () => {
  it("a 4-person plan shown with 3 answers shows no tiers, and keeps none after a 4th answer and an update", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 10, 30, 18));
    const { t, g, o, people } = await setup(); // size 4, three answers with budgets 30, 10, 20
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const tiers = async () => (await t.query(api.groupView, { groupKey: g })).options.filter((x: { kind: string; price_label: string | null }) => x.kind !== "free" && x.price_label);
    expect(await tiers()).toEqual([]);
    vi.setSystemTime(Date.now() + 60_000);
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: { budget: 25 } });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 25 } });
    await t.mutation(api.showOptions, { organiserKey: o });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const st = await t.run(async (ctx) => (await ctx.db.query("planState").collect())[0]);
    expect(st.priced).toBe(false); // decided at the first showing and kept
    expect(st.updateAt).toBeUndefined(); // the update ran
    expect(await tiers()).toEqual([]);
    vi.useRealTimers();
  });
});

describe("live review M2: rate limits", () => {
  it("no per-minute ceiling: a burst of plans or answers isn't refused, so nobody can lock others out or count them by the refusal (SECURITY-REVIEW-6 M1, M2)", async () => {
    const { memoryStore, emptyTables } = await import("../src/core/memoryStore");
    const svc = await import("../src/core/service");
    const now = Date.UTC(2026, 10, 30, 18);
    const s = memoryStore(emptyTables(), () => {}, () => now);
    const groups: string[] = [];
    for (let i = 0; i < 50; i++) { const g = newKey(); groups.push(g); await svc.createPlan(s, { groupKey: g, organiserKey: newKey(), settings }); }
    for (let i = 0; i < 400; i++) await svc.saveEntry(s, { groupKey: groups[i % 50], memberKey: newKey(), entry: {} });
  });
  it("the organiser API answers 429 after too many plan requests from one IP", async () => {
    const t = convexTest(schema, modules);
    const post = (n: number) => t.fetch("/api/plans", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" }, body: JSON.stringify({ title: `Lunch ${n}`, organiser_name: "Sam", size: 4 }) });
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) codes.push((await post(i)).status);
    expect(codes.slice(0, 20).every((c) => c === 200)).toBe(true);
    expect(codes[20]).toBe(429);
    const rows = await t.run(async (ctx) => ctx.db.query("rateCounters").collect());
    expect(JSON.stringify(rows)).not.toMatch(/203\.0\.113\.7/); // the IP is stored only hashed
  });
});

describe("live review lows", () => {
  it("L5: the preview page sends HSTS and nosniff", async () => {
    const { t, g } = await setup();
    const r = await t.fetch(`/p/${g}`, { method: "GET" });
    expect(r.headers.get("strict-transport-security")).toMatch(/max-age=/);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });
  it("L6: the agent has no work and no queued tick while no relay is set up", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(anyApi.agent.hasWork, {})).toBe(false);
    expect(await t.mutation(anyApi.agent.queueTick, {})).toBe(false); // no agent state: nothing to queue
  });
  it("SECURITY-REVIEW-6 M4: a tick is queued once, by id; a second call while it's pending queues nothing", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => { await ctx.db.insert("agentState", { key: "main", state: { plans: [], stopped: {}, lastInbound: {}, outbox: [], modelDay: { day: "", count: 0 }, log: [] }, seen: {}, handled: [] }); });
    expect(await t.mutation(anyApi.agent.queueTick, {})).toBe(true);
    expect(await t.mutation(anyApi.agent.queueTick, {})).toBe(false);
    const queued = await t.run(async (ctx) => (await ctx.db.system.query("_scheduled_functions").collect()).filter((f) => f.state.kind === "pending"));
    expect(queued).toHaveLength(1);
  });
  it("L1: someone who skipped everything before the showing counts toward the two changes later", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: {} }); // skipped everything, before the showing
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: { budget: 10 } });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: { budget: 15 } });
    expect((await t.query(api.organiserView, { organiserKey: o })).can_update).toBe(true);
  });
});

describe("SECURITY-REVIEW-6 m3: an update that changes nothing leaves the plan row alone", () => {
  it("the group page gets nothing, and the people whose answers were folded in still read 'counted'", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 10, 30, 18));
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    vi.setSystemTime(Date.now() + 60_000);
    const mine0 = await t.query(api.myEntry, { memberKey: people[0] });
    const mine1 = await t.query(api.myEntry, { memberKey: people[1] });
    const strip = (e: Record<string, unknown>) => { const { vote_only, ...rest } = e; void vote_only; return rest; };
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[0], entry: strip(mine0) }); // same answers again
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[1], entry: strip(mine1) });
    const before = await t.run(async (ctx) => (await ctx.db.query("plans").collect())[0]);
    await t.mutation(api.showOptions, { organiserKey: o });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await t.run(async (ctx) => (await ctx.db.query("plans").collect())[0])).toEqual(before);
    expect(await t.query(api.myStatus, { memberKey: people[0] })).toEqual({ counted: true });
    vi.useRealTimers();
  });
});
