import { describe, expect, it } from "vitest";
import venuesJson from "../data/venues.json";
import { computePublish, publishedText, tally, validateCustomVenue, validateSettings, windowLabel, type PlanSettings } from "../src/core/engine";
import { makeIcs } from "../src/core/ics";
import { contextFromEntries, leakCheck } from "../src/core/leakcheck";
import { canonical, pool, sharedWindow, validateEntry, type Entry } from "../src/core/pool";
import { chooseOptions, fits, priceLabel, type Venue } from "../src/core/venues";

const VENUES = venuesJson as unknown as Venue[];
const plan: PlanSettings = { title: "CS 61B study session", organiser_name: "Sam", size: 3, days: ["2026-12-03", "2026-12-04"], from_hour: 10, to_hour: 22, session_hours: 2 };
const e = (x: Partial<Entry>): Entry => ({ slots: null, budget: null, avoid: [], diet: [], walk_min: null, ...x });
const hours = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

describe("pooling", () => {
  it("takes the lowest budget, the union of avoids and diets, the shortest walk", () => {
    const p = pool([e({ budget: 20, avoid: ["sushi"], walk_min: 15 }), e({ budget: 10, avoid: ["peanut", "tree nut"] }), e({ diet: ["vegetarian"], walk_min: 10 })], plan);
    expect(p).toMatchObject({ budget_cap: 10, exclude: ["peanut", "sushi", "tree nut"], diets: ["vegetarian"], max_walk: 10, n: 3 });
  });

  it("treats a skipped part as no constraint (AUDIT M3)", () => {
    const p = pool([e({}), e({})], plan);
    expect(p).toMatchObject({ budget_cap: null, exclude: [], diets: [], max_walk: null });
    expect(p.window).toEqual({ day: "2026-12-03", start: 10, end: 12 });
  });

  it("finds the earliest shared block, trying days in order (fixes pool.py's greedy overlap)", () => {
    const a = e({ slots: { "2026-12-03": [10, 11, 18, 19, 20], "2026-12-04": hours(12, 16) } });
    const b = e({ slots: { "2026-12-03": [11, 19, 20, 21], "2026-12-04": hours(13, 18) } });
    expect(sharedWindow([a, b], plan)).toEqual({ day: "2026-12-03", start: 19, end: 21 });
    const c = e({ slots: { "2026-12-04": hours(14, 22) } }); // only free the second day
    expect(sharedWindow([a, b, c], plan)).toEqual({ day: "2026-12-04", start: 14, end: 16 });
    const d = e({ slots: { "2026-12-03": [10], "2026-12-04": [10] } });
    expect(sharedWindow([a, d], plan)).toBeNull();
  });

  it("never picks a time that has already passed (0700-review B1)", () => {
    const evening = Date.parse("2026-12-04T04:30:00Z"); // Thu 2026-12-03, 20:30 PST
    expect(sharedWindow([e({}), e({}), e({})], plan, evening)).toEqual({ day: "2026-12-04", start: 10, end: 12 });
    const morning = Date.parse("2026-12-03T17:10:00Z"); // 09:10 PST: today's 10 AM still counts
    expect(sharedWindow([e({})], plan, morning)).toEqual({ day: "2026-12-03", start: 10, end: 12 });
    const noon = Date.parse("2026-12-03T20:10:00Z"); // 12:10 PST: starts at 1 PM at the earliest
    expect(sharedWindow([e({})], plan, noon)).toEqual({ day: "2026-12-03", start: 13, end: 15 });
    const later = Date.parse("2026-12-06T20:00:00Z"); // every plan day has gone
    expect(sharedWindow([e({})], plan, later)).toBeNull();
  });

  it("validates entries and canonicalises foods", () => {
    expect(canonical("Peanuts")).toBe("peanut");
    expect(canonical("tree nuts")).toBe("tree nut");
    const v = validateEntry({ budget: 15, avoid: ["Peanuts", "peanut", "Shrimp"], diet: ["vegan"], walk_min: 10, slots: { "2026-12-03": [18, 19] } }, plan);
    expect(v.avoid).toEqual(["peanut", "shellfish"]);
    expect(() => validateEntry({ budget: 13 }, plan)).toThrow();
    expect(() => validateEntry({ slots: { "2027-01-01": [10] } }, plan)).toThrow();
    expect(() => validateEntry({ slots: { "2026-12-03": [23] } }, plan)).toThrow();
    expect(() => validateEntry({ diet: ["carnivore"] }, plan)).toThrow();
  });
});

describe("venue filter", () => {
  const v = (x: Partial<Venue>): Venue => ({ id: "x", name: "X", address: "a", kind: "cafe", typical_usd: 10, price_estimate: true, serves: [], prominent: [], diet_options: [], meat_only: false, hours: null, hours_estimate: false, walk_min: 5, walk_estimate: true, source_url: null, ...x });
  const p = (x: object) => ({ budget_cap: null, exclude: [], diets: [], window: null, max_walk: null, n: 2, ...x });

  it("never passes an unknown price through a budget check", () => {
    expect(fits(v({ typical_usd: null }), p({ budget_cap: 30 }))).toBe(false);
    expect(fits(v({ typical_usd: null }), p({}))).toBe(true);
    expect(priceLabel(v({ typical_usd: null }))).toBe("Price not listed");
    expect(priceLabel(v({ typical_usd: 9 }))).toBe("$"); // estimates are said once, in the caption over the list
  });

  it("a $0 budget leaves only free spots", () => {
    expect(fits(v({ typical_usd: 3 }), p({ budget_cap: 0 }))).toBe(false);
    expect(fits(v({ kind: "free", typical_usd: 0 }), p({ budget_cap: 0 }))).toBe(true);
  });

  it("matches whole words, not substrings (fixes filter_venues.py)", () => {
    expect(fits(v({ serves: ["veggie wraps"] }), p({ exclude: ["egg"] }))).toBe(true);
    expect(fits(v({ serves: ["shellfish"] }), p({ exclude: ["fish"] }))).toBe(true);
    expect(fits(v({ serves: ["egg sandwiches"] }), p({ exclude: ["egg"] }))).toBe(false);
    expect(fits(v({ serves: ["sushi"] }), p({ exclude: ["fish"] }))).toBe(false);
    expect(fits(v({ prominent: ["peanut"] }), p({ exclude: ["peanut"] }))).toBe(false);
  });

  it("diets require options instead of excluding them (fixes the halal inversion)", () => {
    expect(fits(v({ diet_options: ["halal"] }), p({ diets: ["halal"] }))).toBe(true);
    expect(fits(v({}), p({ diets: ["halal"] }))).toBe(false);
    expect(fits(v({ meat_only: true }), p({ diets: ["vegetarian"] }))).toBe(false);
    expect(fits(v({ kind: "free", typical_usd: 0 }), p({ diets: ["halal", "vegan"], exclude: ["peanut"] }))).toBe(true);
  });

  it("uses the walking limit and opening hours", () => {
    expect(fits(v({ walk_min: 12 }), p({ max_walk: 10 }))).toBe(false);
    const hrs = { thu: [[7, 20]] as [number, number][] };
    expect(fits(v({ hours: hrs }), p({ window: { day: "2026-12-03", start: 18, end: 20 } }))).toBe(true);
    expect(fits(v({ hours: hrs }), p({ window: { day: "2026-12-03", start: 19, end: 21 } }))).toBe(false);
    expect(fits(v({ hours: hrs }), p({ window: { day: "2026-12-04", start: 18, end: 20 } }))).toBe(false);
  });

  it("offers up to three food places and one free spot", () => {
    const { chosen } = chooseOptions(VENUES, pool([e({})], plan));
    expect(chosen.filter((x) => x.kind !== "free")).toHaveLength(3);
    expect(chosen.filter((x) => x.kind === "free")).toHaveLength(1);
  });
});

describe("publishing", () => {
  const sample = [
    e({ budget: 30, avoid: ["sushi"], slots: { "2026-12-03": hours(17, 22) } }),
    e({ budget: 10, avoid: ["peanut", "tree nut"], slots: { "2026-12-03": hours(18, 21) } }),
    e({ budget: 20, diet: ["vegetarian"], slots: { "2026-12-03": hours(18, 22) } }),
  ];

  it("publishes options that fit everyone, with no reasons and no numbers, and passes its own leak check", () => {
    const r = computePublish(plan, sample, VENUES, 1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const names = r.published.options.map((o) => o.name);
    expect(names).not.toContain("Top Dog");
    expect(names).not.toContain("Imm Thai Street Food");
    expect(names).not.toContain("Chipotle");
    expect(r.published.window_label).toBe("Thu, Dec 3 · 6:00 PM–8:00 PM");
    const text = publishedText(r.published);
    expect(text).not.toMatch(/\$\d|10|budget|peanut|nut|vegetarian|sushi|allerg/i);
    expect(JSON.stringify(r.published)).not.toMatch(/budget_cap|exclude|"n"/);
  });

  it("a new person's limit changes the options and the published plan says nothing about why", () => {
    const before = computePublish(plan, sample.slice(0, 1), VENUES, 1);
    const after = computePublish(plan, sample, VENUES, 2);
    expect(before.ok && after.ok).toBe(true);
    if (!before.ok || !after.ok) return;
    expect(before.published.options.map((o) => o.id)).not.toEqual(after.published.options.map((o) => o.id));
    expect(Object.keys(after.published).sort()).toEqual(["empty", "options", "round", "window", "window_label"]);
  });

  it("nothing fits → empty, never a reason", () => {
    const r = computePublish(plan, [e({ budget: 10, walk_min: 5, diet: ["halal"], avoid: ["coffee"] }), e({ slots: { "2026-12-03": [10] } })], VENUES.filter((v) => v.kind !== "free"), 1);
    expect(r).toEqual({ ok: true, published: { round: 1, options: [], window: null, window_label: null, empty: true } });
  });

  it("drops an option whose own text would leak (an organiser-added place named after someone's limit)", () => {
    const custom = validateCustomVenue({ name: "Vegetarian House", typical_usd: 8, serves: ["salads"] }, "c1");
    const r = computePublish(plan, sample, [...VENUES, custom], 1);
    expect(r.ok && r.published.options.map((o) => o.name)).not.toContain("Vegetarian House");
  });

  it("if the check cannot run, nothing is published", () => {
    const broken = [{ ...sample[0], avoid: null }] as unknown as Entry[];
    expect(computePublish(plan, broken, VENUES, 1)).toEqual({ ok: false });
  });

  it("counts only votes from the current round", () => {
    const r = computePublish(plan, sample, VENUES, 2);
    if (!r.ok) throw new Error();
    const id = r.published.options[0].id;
    expect(tally([{ option_id: id, round: 1 }, { option_id: id, round: 2 }, { option_id: "gone", round: 2 }], r.published)[id]).toBe(1);
  });
});

describe("settings", () => {
  it("rejects a plan name that mentions a limit", () => {
    expect(() => validateSettings({ ...plan, title: "Cheap eats for Blake" })).toThrow(/private/);
    expect(() => validateSettings({ ...plan, title: "Nut-free dinner" })).toThrow(/private/);
    expect(validateSettings(plan).title).toBe("CS 61B study session");
    expect(() => validateSettings({ ...plan, size: 1 })).toThrow();
    expect(() => validateSettings({ ...plan, days: [] })).toThrow();
  });

  it("an unknown price on a hand-added place stays unknown", () => {
    const c = validateCustomVenue({ name: "Somewhere", address: "1 Main St" }, "c1");
    expect(c.typical_usd).toBeNull();
    expect(fits(c, { budget_cap: 30, exclude: [], diets: [], window: null, max_walk: null, n: 2 })).toBe(false);
  });
});

describe("calendar file", () => {
  it("makes a valid VEVENT in Berkeley time", () => {
    const ics = makeIcs({ uid: "abc", title: "Study, session; 61B", location: "Café Milano, 2522 Bancroft Way", day: "2026-12-03", start: 18, end: 20, now: new Date("2026-11-28T12:00:00Z") });
    expect(ics).toContain("DTSTART;TZID=America/Los_Angeles:20261203T180000");
    expect(ics).toContain("DTEND;TZID=America/Los_Angeles:20261203T200000");
    expect(ics).toContain(String.raw`SUMMARY:Study\, session\; 61B`);
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
    expect(windowLabel({ day: "2026-12-03", start: 11, end: 13 })).toBe("Thu, Dec 3 · 11:00 AM–1:00 PM");
  });
});

describe("leak check in the web context", () => {
  it("passes the product's own words and fails a leaky organiser text", () => {
    const ctx = contextFromEntries([e({ budget: 10, avoid: ["peanut"] })], ["Imm Thai Street Food"], ["Café Milano"]);
    expect(leakCheck("Café Milano\n2522 Bancroft Way, Berkeley, CA\n$ (estimate)\nAbout 2 min walk from Sather Gate (estimate)\nHours are an estimate, check before you go", ctx).pass).toBe(true);
    expect(leakCheck("Thu, Dec 3 · 6:00 PM–8:00 PM", ctx).pass).toBe(true);
    expect(leakCheck("Nothing with peanuts, under 10", ctx).pass).toBe(false);
    expect(leakCheck("Imm Thai is out", ctx).pass).toBe(false);
  });
});

describe("security review regressions", () => {
  const sample = [e({ budget: 10, slots: { "2026-12-03": hours(18, 21) } }), e({ diet: ["vegetarian"] }), e({})];
  it("an avoid word can't block or empty the plan (SECURITY-REVIEW M3)", () => {
    for (const w of ["pm", "am", "thu", "dec", "about", "min", "walk", "sather", "__proto__", "constructor", "x"]) {
      const v = validateEntry({ avoid: [w] }, plan);
      const r = computePublish(plan, [...sample, v], VENUES, 1);
      expect(r.ok, w).toBe(true);
      if (r.ok) expect(r.published.options.length, w).toBeGreaterThan(0);
    }
    expect(canonical("__proto__")).toBe("__proto__");
  });

  it("strips invisible characters before matching (SECURITY-REVIEW m4)", () => {
    expect(validateEntry({ avoid: ["pea​nut"] }, plan).avoid).toEqual(["peanut"]);
    const c = validateCustomVenue({ name: "Pea​nut Palace", typical_usd: 5, serves: ["pea​nut noodles"] }, "c1");
    expect(fits(c, { budget_cap: null, exclude: ["peanut"], diets: [], window: null, max_walk: null, n: 2 })).toBe(false);
  });

  it("refuses food and price words in a hand-added address (SECURITY-REVIEW m5)", () => {
    expect(() => validateCustomVenue({ name: "Spot", address: "1 Chicken Rd" }, "c1")).toThrow(/address/);
    expect(validateCustomVenue({ name: "Spot", address: "2400 Telegraph Ave" }, "c1").address).toBe("2400 Telegraph Ave");
  });

  it("calendar text can't carry a bare carriage return (SECURITY-REVIEW m10)", () => {
    const ics = makeIcs({ uid: "a", title: "x\rATTENDEE:evil", location: "y", day: "2026-12-03", start: 18, end: 20 });
    expect(ics.split("\r\n").some((l) => l.startsWith("ATTENDEE"))).toBe(false);
  });

  it("rejects impossible dates (SECURITY-REVIEW m7)", () => {
    expect(() => validateSettings({ ...plan, days: ["2026-13-45"] })).toThrow();
    expect(() => validateSettings({ ...plan, days: ["2026-02-30"] })).toThrow();
  });
});

describe("Berkeley time without Intl", () => {
  it("matches Intl for every hour across a year, including both DST switches", async () => {
    const { pacific, pacificToUtc } = await import("../src/core/time");
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", hourCycle: "h23" });
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 3600000) {
      const parts = Object.fromEntries(fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
      const mine = pacific(t);
      expect(`${mine.date} ${mine.hour}`, new Date(t).toISOString()).toBe(`${parts.year}-${parts.month}-${parts.day} ${Number(parts.hour)}`);
    }
    expect(new Date(pacificToUtc("2026-12-03", 18)).toISOString()).toBe("2026-12-04T02:00:00.000Z");
    expect(new Date(pacificToUtc("2026-07-03", 18)).toISOString()).toBe("2026-07-04T01:00:00.000Z");
  });
});

describe("prices on the group page (PRO-BAR M2)", () => {
  const entries = [{ budget: 10 }, { budget: 25 }, {}, {}].map((e) => validateEntry(e, plan));
  it("groups of 3 or fewer see no price at all", () => {
    const r = computePublish({ ...plan, size: 3 }, entries.slice(0, 3), venuesJson as unknown as Venue[], 1, "seed");
    if (!r.ok) throw new Error("publish failed");
    for (const o of r.published.options) expect(o.price_label === null || o.kind === "free").toBe(true);
    expect(JSON.stringify(r.published)).not.toMatch(/\$/);
  });
  it("groups of 4 or more always see tiers, never an answer band (SECURITY-REVIEW-3 m1)", () => {
    for (const seed of ["a", "b", "c"]) {
      const r = computePublish({ ...plan, size: 4 }, entries, venuesJson as unknown as Venue[], 1, seed);
      if (!r.ok) throw new Error("publish failed");
      for (const o of r.published.options) expect(o.price_label).toMatch(/^(\$+|Free|Price not listed)$/);
      expect(JSON.stringify(r.published)).not.toMatch(/\$\s?\d|under|or less/i);
    }
  });
});

describe("nothing fits (QA-PASS-2 m11)", () => {
  it("with no place that fits, the group gets an empty list and no names, and the publish still succeeds", () => {
    const r = computePublish({ ...plan, size: 4 }, [{ budget: 0 }, {}, {}, {}].map((e) => validateEntry(e, plan)), [], 1, "seed");
    if (!r.ok) throw new Error("publish failed");
    expect(r.published.empty).toBe(true);
    expect(r.published.options).toEqual([]);
  });
});
