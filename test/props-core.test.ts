// Property-based tests (lane D4) for pooling, venue filtering and the shared time window.
// Seeded random cases (test/prop.ts); a failure names the seed so it replays. Example tests live in test/core.test.ts.
import { describe, expect, it, vi } from "vitest";
import venuesJson from "../data/venues.json";
import { DIETS, type Diet } from "../src/core/lexicon";
import { BUDGETS, canonical, pool, sharedWindow, validateEntry, WALKS, type Budget, type Entry, type PlanShape, type Pooled, type Walk } from "../src/core/pool";
import { pacific, pacificToUtc } from "../src/core/time";
import { chooseOptions, fits, toPublic, type Venue } from "../src/core/venues";
import { AVOIDS, DAYS, genEntry, genPlan } from "./gen";
import { forAll, type Rng } from "./prop";

// Seeded property runs are heavier than unit tests; give them room when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 60_000 });

const VENUES = venuesJson as unknown as Venue[];
const free = (e: Entry, day: string, h: number) =>
  e.slots === null || Object.values(e.slots).every((hs) => hs.length === 0) || (e.slots[day] ?? []).includes(h);

/** Brute force: every (day, start) in plan order where all hours of the session are free for everyone. */
function allWindows(entries: Entry[], plan: PlanShape, firstHour: (day: string) => number | null) {
  const out: { day: string; start: number; end: number }[] = [];
  for (const day of plan.days) {
    const first = firstHour(day);
    if (first === null) continue;
    for (let s = first; s + plan.session_hours <= plan.to_hour; s++) {
      let ok = true;
      for (let h = s; h < s + plan.session_hours; h++) if (!entries.every((e) => free(e, day, h))) ok = false;
      if (ok) out.push({ day, start: s, end: s + plan.session_hours });
    }
  }
  return out;
}

describe("shared time window (properties)", () => {
  it("is exactly the earliest block that is free for everyone, or null when none exists", async () => {
    await forAll("window = brute force", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(0, 6) }, () => genEntry(r, plan));
      const w = sharedWindow(entries, plan);
      const all = allWindows(entries, plan, () => plan.from_hour);
      expect(w).toEqual(all[0] ?? null);
      if (w) {
        expect(w.end - w.start).toBe(plan.session_hours);
        expect(w.start).toBeGreaterThanOrEqual(plan.from_hour);
        expect(w.end).toBeLessThanOrEqual(plan.to_hour);
        expect(plan.days).toContain(w.day);
      }
    });
  });

  it("never starts before the next full hour today, and never on a day that is over", async () => {
    await forAll("window respects now", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(1, 5) }, () => genEntry(r, plan));
      const now = pacificToUtc(r.pick(DAYS), r.int(0, 23)) + r.int(0, 59) * 60000;
      const today = pacific(now);
      const w = sharedWindow(entries, plan, now);
      const all = allWindows(entries, plan, (d) => (d < today.date ? null : d === today.date ? Math.max(plan.from_hour, today.hour + 1) : plan.from_hour));
      expect(w).toEqual(all[0] ?? null);
      if (w) expect(pacificToUtc(w.day, w.start)).toBeGreaterThan(now);
    });
  });

  it("doesn't depend on the order of the answers", async () => {
    await forAll("window order-free", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(2, 6) }, () => genEntry(r, plan));
      const shuffled = [...entries].sort(() => r.next() - 0.5);
      expect(sharedWindow(shuffled, plan)).toEqual(sharedWindow(entries, plan));
    });
  });

  it("one more answer never makes an earlier time possible, and adding a skip-times answer changes nothing", async () => {
    await forAll("window monotone", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(1, 5) }, () => genEntry(r, plan));
      const before = sharedWindow(entries, plan);
      const after = sharedWindow([...entries, genEntry(r, plan)], plan);
      const rank = (w: typeof before) => (w ? plan.days.indexOf(w.day) * 100 + w.start : Infinity);
      expect(rank(after)).toBeGreaterThanOrEqual(rank(before));
      expect(sharedWindow([...entries, { ...genEntry(r, plan), slots: null }], plan)).toEqual(before);
    });
  });
});

describe("pooling (properties)", () => {
  it("cap = lowest budget, walk = shortest, exclude and diets = sorted unions, n = count; order of answers doesn't matter", async () => {
    await forAll("pool basics", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(0, 6) }, () => genEntry(r, plan));
      const p = pool(entries, plan);
      const budgets = entries.map((e) => e.budget).filter((b) => b !== null) as number[];
      const walks = entries.map((e) => e.walk_min).filter((w) => w !== null) as number[];
      expect(p.budget_cap).toBe(budgets.length ? Math.min(...budgets) : null);
      expect(p.max_walk).toBe(walks.length ? Math.min(...walks) : null);
      expect(p.exclude).toEqual([...new Set(entries.flatMap((e) => e.avoid))].sort());
      expect(p.diets).toEqual([...new Set(entries.flatMap((e) => e.diet))].sort());
      expect(p.n).toBe(entries.length);
      expect(pool([...entries].reverse(), plan)).toEqual(p);
    });
  });

  it("an answer that skipped everything changes nothing but the count", async () => {
    await forAll("skip-all is neutral", (r) => {
      const plan = genPlan(r);
      const entries = Array.from({ length: r.int(1, 5) }, () => genEntry(r, plan));
      const skip: Entry = { slots: null, budget: null, avoid: [], diet: [], walk_min: null };
      expect({ ...pool([...entries, skip], plan), n: 0 }).toEqual({ ...pool(entries, plan), n: 0 });
    });
  });

  it("validateEntry accepts every generated answer and keeps its meaning (idempotent)", async () => {
    await forAll("validate round-trip", (r) => {
      const plan = genPlan(r);
      const e = genEntry(r, plan);
      const v = validateEntry(e, plan);
      expect(validateEntry(v, plan)).toEqual(v);
      expect(v.budget).toBe(e.budget);
      expect(v.walk_min).toBe(e.walk_min);
      expect(new Set(v.diet)).toEqual(new Set(e.diet));
      expect(v.slots).toEqual(e.slots); // generated hours are already sorted, unique and in range
      expect(new Set(v.avoid)).toEqual(new Set(e.avoid.map(canonical))); // every generated avoid is a valid word: none may drop
    });
  });

  it("validateEntry rejects any budget, walk or hour outside the listed values", async () => {
    await forAll("validate rejects", (r) => {
      const plan = genPlan(r);
      const bad = r.int(0, 2);
      const raw: Record<string, unknown> = { slots: null, budget: null, avoid: [], diet: [], walk_min: null };
      if (bad === 0) raw.budget = r.pick([1, 5, 11, 12, 19, 21, 40, -10, 10.5, "10", 1e9]);
      if (bad === 1) raw.walk_min = r.pick([1, 3, 7, 20, 30, 0, "5"]);
      if (bad === 2) raw.slots = { [plan.days[0]]: [r.pick([plan.from_hour - 1, plan.to_hour, 25, -1, 1.5])] };
      expect(() => validateEntry(raw, plan)).toThrow();
    });
  });
});

function genPooled(r: Rng): Pooled {
  const plan = genPlan(r);
  return pool(Array.from({ length: r.int(1, 6) }, () => genEntry(r, plan)), plan);
}

/** A pooled record at least as strict as `p`: a lower cap, more avoids and diets, a shorter walk. */
function stricter(r: Rng, p: Pooled): Pooled {
  const lower = <T extends number>(cur: T | null, list: readonly T[]) => {
    const opts = list.filter((x) => cur === null || x <= cur);
    return r.bool(0.5) && opts.length ? r.pick(opts) : cur;
  };
  return {
    ...p,
    budget_cap: lower(p.budget_cap as number | null, BUDGETS) as Budget,
    max_walk: lower(p.max_walk as number | null, WALKS) as Walk,
    exclude: [...new Set([...p.exclude, ...r.subset(AVOIDS, 0.1)])].sort(),
    diets: [...new Set([...p.diets, ...(r.subset(DIETS, 0.15) as Diet[])])].sort() as Diet[],
  };
}

describe("venue filtering (properties)", () => {
  it("every place shown fits everyone; shown and left out split the list exactly", async () => {
    await forAll("choose partitions", (r) => {
      const p = genPooled(r);
      const seed = r.bool() ? `seed-${r.int(0, 1e6)}` : undefined;
      const { chosen, excluded } = chooseOptions(VENUES, p, 3, seed);
      for (const v of chosen) expect(fits(v, p), v.id).toBe(true);
      for (const v of excluded) expect(fits(v, p), v.id).toBe(false);
      const ok = VENUES.filter((v) => fits(v, p));
      expect(chosen.filter((v) => v.kind !== "free").length).toBe(Math.min(3, ok.filter((v) => v.kind !== "free").length));
      expect(chosen.filter((v) => v.kind === "free").length).toBeLessThanOrEqual(2);
      expect(new Set(chosen.map((v) => v.id)).size).toBe(chosen.length);
      // Exact split: left out = every place that doesn't fit; shown = some of the ones that do.
      expect(excluded.map((v) => v.id).sort()).toEqual(VENUES.filter((v) => !fits(v, p)).map((v) => v.id).sort());
      for (const v of chosen) expect(ok.map((x) => x.id)).toContain(v.id);
    });
  });

  it("a stricter group never sees a place a looser group couldn't (filtering is monotone)", async () => {
    await forAll("fits monotone", (r) => {
      const p = genPooled(r);
      const q = stricter(r, p);
      for (const v of VENUES) if (fits(v, q)) expect(fits(v, p), v.id).toBe(true);
    });
  });

  it("no shown place costs more than the cap, has an unknown price under a cap, or is a walk beyond the limit", async () => {
    await forAll("hard limits hold", (r) => {
      const p = genPooled(r);
      for (const v of chooseOptions(VENUES, p, 3).chosen) {
        if (p.budget_cap !== null) {
          expect(v.typical_usd).not.toBeNull();
          expect(v.typical_usd!).toBeLessThanOrEqual(p.budget_cap);
          if (p.budget_cap === 0) expect(v.kind).toBe("free");
        }
        if (p.max_walk !== null) {
          expect(v.walk_min).not.toBeNull();
          expect(v.walk_min!).toBeLessThanOrEqual(p.max_walk);
        }
      }
    });
  });

  it("the seeded order is fixed per seed, and the shown list is always cheapest first then free spots", async () => {
    await forAll("seeded order", (r) => {
      const p = genPooled(r);
      const seed = `seed-${r.int(0, 1e6)}`;
      const a = chooseOptions(VENUES, p, 3, seed).chosen;
      expect(chooseOptions([...VENUES].reverse(), p, 3, seed).chosen.map((v) => v.id)).toEqual(a.map((v) => v.id));
      const food = a.filter((v) => v.kind !== "free");
      for (let i = 1; i < food.length; i++) expect(food[i].typical_usd ?? 99).toBeGreaterThanOrEqual(food[i - 1].typical_usd ?? 99);
      const firstFree = a.findIndex((v) => v.kind === "free");
      if (firstFree >= 0) expect(a.slice(firstFree).every((v) => v.kind === "free")).toBe(true);
    });
  });

  it("with prices hidden, no public card carries a price unless it is a free spot", async () => {
    await forAll("hidden prices", (r) => {
      const p = genPooled(r);
      for (const v of chooseOptions(VENUES, p, 3).chosen) {
        const o = toPublic(v, false);
        expect(o.price_label).toBe(v.kind === "free" ? "Free" : null);
        expect(JSON.stringify(o)).not.toMatch(/\$\d/);
      }
    });
  });
});

describe("Berkeley clock (properties)", () => {
  const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  it("matches known Berkeley instants on both sides of each daylight-time switch (independent of the code under test)", () => {
    const known: [string, number, string][] = [
      ["2026-03-08", 1, "2026-03-08T09:00:00Z"], // 1:00 AM PST, last hour before spring forward
      ["2026-03-08", 3, "2026-03-08T10:00:00Z"], // 3:00 AM PDT, first hour after
      ["2026-03-07", 12, "2026-03-07T20:00:00Z"],
      ["2026-03-09", 12, "2026-03-09T19:00:00Z"],
      ["2026-07-01", 12, "2026-07-01T19:00:00Z"],
      ["2026-11-01", 0, "2026-11-01T07:00:00Z"], // still PDT
      ["2026-11-01", 3, "2026-11-01T11:00:00Z"], // PST after fall back
      ["2026-11-02", 12, "2026-11-02T20:00:00Z"],
      ["2026-12-01", 9, "2026-12-01T17:00:00Z"],
      ["2027-03-14", 3, "2027-03-14T10:00:00Z"], // 2027: second Sunday of March is the 14th
      ["2027-03-13", 12, "2027-03-13T20:00:00Z"],
      ["2027-11-07", 3, "2027-11-07T11:00:00Z"], // 2027: first Sunday of November is the 7th
      ["2027-11-06", 12, "2027-11-06T19:00:00Z"],
    ];
    for (const [day, hour, iso] of known) {
      expect(new Date(pacificToUtc(day, hour)).toISOString(), `${day} ${hour}:00`).toBe(iso.replace("Z", ".000Z"));
      expect(pacific(Date.parse(iso)), iso).toMatchObject({ date: day, hour, minute: 0 });
    }
  });

  it("local date and hour round-trip through UTC for every hour of 2026 and 2027, except the one skipped in spring", () => {
    const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const springForward = new Set(["2026-03-08", "2027-03-14"]);
    for (let d = 0; d < 730; d++) {
      const day = ymd(Date.UTC(2026, 0, 1) + d * 86400000);
      for (let hour = 0; hour < 24; hour++) {
        if (hour === 2 && springForward.has(day)) continue; // 2:00 AM doesn't exist that day
        const p = pacific(pacificToUtc(day, hour));
        if (p.date !== day || p.hour !== hour || p.minute !== 0) throw new Error(`${day} ${hour}:00 came back as ${p.date} ${p.hour}:${p.minute}`);
      }
    }
  });

  it("nextFullHour is the first whole hour strictly after now", async () => {
    const { nextFullHour } = await import("../src/core/time");
    await forAll("next full hour", (r) => {
      const now = Date.UTC(2026, 0, 1) + r.int(0, 730 * 24 * 60) * 60000 + r.int(0, 59999);
      const h = nextFullHour(now);
      expect(h % 3600000).toBe(0);
      expect(h).toBeGreaterThan(now);
      expect(h - now).toBeLessThanOrEqual(3600000);
    });
  });

  it("a plan is over only once every one of its days is before today, Berkeley time", async () => {
    const { planIsOver } = await import("../src/core/time");
    await forAll("plan is over", (r) => {
      const plan = genPlan(r);
      const now = pacificToUtc(r.pick(DAYS), r.int(0, 23)) + r.int(-3, 3) * 86400000;
      expect(planIsOver(plan.days, now)).toBe(plan.days.every((d) => d < pacific(now).date));
      expect(planIsOver(plan.days, pacificToUtc(plan.days.at(-1)!, 23))).toBe(false);
      expect(planIsOver(plan.days, pacificToUtc(plan.days.at(-1)!, 0) + 86400000 + 3600000)).toBe(true);
    });
  });
});
