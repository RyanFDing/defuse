// @vitest-environment edge-runtime
// The real backend functions (convex/plans.ts) on convex-test's mock Convex backend.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { describe, expect, it } from "vitest";
import schema from "../convex/schema";
import { PLAN_TTL_MS } from "../src/core/engine";
import { newKey } from "../src/core/keys";

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const api = anyApi.plans;
const settings = { title: "CS 61B study session", organiser_name: "Sam", size: 4, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 };
const hours = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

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
    expect(mine).toMatchObject({ budget: 10, avoid: ["peanut", "tree nut"], note: "private note" });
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
  it("show options → vote → late answer → update clears votes → lock → calendar data", async () => {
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
    expect(view.votes[first]).toBe(2);
    await expect(t.mutation(api.vote, { groupKey: g, memberKey: people[3], optionId: first })).rejects.toThrow(/Answer first/);

    // A late answer changes nothing until the organiser updates.
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: { budget: 0 } });
    expect((await t.query(api.groupView, { groupKey: g })).options).toEqual(view.options);
    expect((await t.query(api.organiserView, { organiserKey: o })).new_answers).toBe(true);
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: true });
    view = await t.query(api.groupView, { groupKey: g });
    expect(view.round).toBe(2);
    expect(view.options.every((x: { kind: string }) => x.kind === "free")).toBe(true);
    expect(Object.values(view.votes).every((n) => n === 0)).toBe(true);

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

  it("caps answers at the group size plus three", async () => {
    const { t, g } = await setup();
    for (let i = 0; i < 4; i++) await t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {} });
    await expect(t.mutation(api.saveEntry, { groupKey: g, memberKey: newKey(), entry: {} })).rejects.toThrow(/more answers/);
  });

  it("an all-skip answer saved just to vote doesn't flag an update, and an update that changes nothing keeps votes (PSYCH-SITE M2)", async () => {
    const { t, g, o, people } = await setup();
    await t.mutation(api.showOptions, { organiserKey: o, confirmFew: true });
    const view = await t.query(api.groupView, { groupKey: g });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[0], optionId: view.options[0].id });
    await t.mutation(api.saveEntry, { groupKey: g, memberKey: people[3], entry: {} });
    await t.mutation(api.vote, { groupKey: g, memberKey: people[3], optionId: view.options[0].id });
    expect((await t.query(api.organiserView, { organiserKey: o })).new_answers).toBe(false);
    expect(await t.mutation(api.showOptions, { organiserKey: o })).toEqual({ ok: true });
    const after = await t.query(api.groupView, { groupKey: g });
    expect(after.round).toBe(view.round);
    expect(after.votes[view.options[0].id]).toBe(2);
  });
});

