// Lane D4: garbage in at every backend entry a browser can call. Each call either works or throws a UserError (a message
// meant for the person); anything else would reach them as "Something went wrong" (convex/plans.ts run()). After the
// garbage, a normal plan still works end to end, so no bad input leaves a plan half-written. Seeded (test/prop.ts).
import { describe, expect, it, vi } from "vitest";
import { UserError } from "../src/core/errors";
import { emptyTables, memoryStore, type Tables } from "../src/core/memoryStore";
import * as svc from "../src/core/service";
import { pacificToUtc } from "../src/core/time";
import { forAll, RUNS, type Rng } from "./prop";

// Seeded property runs are heavier than unit tests; give them room when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 60_000 });

const NOW = pacificToUtc("2026-12-01", 9);
const DAY = "2026-12-03";
const WEIRD_STRINGS = ["", " ", "a".repeat(500), "__proto__", "constructor", "toString", "😀🥜", "​​peanut", "Ｐｅａｎｕｔ", "<script>", "$10", "NaN", "-1", "1e9", "2026-02-30", DAY, "\n\t", "null", "ünïcödé", "o'neil", "x".repeat(41)];

function junk(r: Rng, depth = 0): unknown {
  switch (r.int(0, depth > 2 ? 5 : 8)) {
    case 0: return null;
    case 1: return undefined;
    case 2: return r.pick([0, -1, 1, 10, 15, 24, 25, 1.5, 1e309, -0, NaN, 2 ** 53, 6, 22, 3]);
    case 3: return r.pick(WEIRD_STRINGS);
    case 4: return r.bool();
    case 5: return r.pick([[], {}, [DAY], { [DAY]: [18, 19] }]);
    case 6: return Array.from({ length: r.int(0, 40) }, () => junk(r, depth + 1));
    default: {
      const o: Record<string, unknown> = {};
      // defineProperty, like JSON.parse: a "__proto__" key is an own field, never a new prototype (no request can do that).
      for (let i = r.int(0, 6); i > 0; i--)
        Object.defineProperty(o, r.pick([...WEIRD_STRINGS, "slots", "budget", "avoid", "diet", "walk_min", "title", "size", "days", "name", "typical_usd", "serves"]), { value: junk(r, depth + 1), enumerable: true, writable: true, configurable: true });
      return o;
    }
  }
}

/** A value that is mostly well-formed with one or two fields replaced by junk: reaches deeper checks than pure junk. */
function nearly(r: Rng, good: Record<string, unknown>): unknown {
  const o: Record<string, unknown> = JSON.parse(JSON.stringify(good));
  for (let i = r.int(1, 2); i > 0; i--) o[r.pick(Object.keys(o))] = junk(r);
  return r.bool(0.1) ? junk(r) : o;
}

const GOOD_SETTINGS = { title: "Lab group sync", organiser_name: "Sam", size: 4, days: [DAY], from_hour: 10, to_hour: 22, session_hours: 2 };
const GOOD_ENTRY = { slots: { [DAY]: [18, 19, 20] }, budget: 15, avoid: ["peanut"], diet: ["vegetarian"], walk_min: 10 };
const GOOD_PLACE = { name: "Corner spot", address: "2400 Durant Ave", typical_usd: 9, serves: ["noodles"] };

// KNOWN (lane D4 finding, docs/lanes/D4.md): a JSON field that is an object with its own "toString" or "valueOf" key makes
// String()/Number() throw a TypeError in validateSettings, validateCustomVenue and validateEntry. Every caller maps it to
// "Something went wrong" (convex/plans.ts run(), convex/http.ts errorOf), so nothing breaks, but the person gets no real
// message. Allowed here only in that exact case; the it.fails test below turns red once it is fixed.
const hasOwnConversion = (x: unknown): boolean =>
  !!x && typeof x === "object" && (Object.hasOwn(x, "toString") || Object.hasOwn(x, "valueOf") || Object.values(x).some(hasOwnConversion));

/** `tables`, when given, must be unchanged after a call that threw: a refused input leaves nothing half-written. */
async function userErrorOrOk(f: () => Promise<unknown>, input?: unknown, tables?: Tables) {
  const before = tables && JSON.stringify(tables);
  try {
    await f();
  } catch (e) {
    if (tables) expect(JSON.stringify(tables), "a refused call changed stored rows").toBe(before);
    if (e instanceof TypeError && /convert object to primitive/.test(e.message) && hasOwnConversion(input)) return;
    expect(e, String((e as Error)?.stack ?? e)).toBeInstanceOf(UserError);
  }
}

let k = 0;
const key = () => `FUZZ${String(++k).padStart(18, "0")}`;

describe("backend entry points under garbage input (fuzz)", () => {
  it("every call works or throws a UserError, and the plan still works afterwards", async () => {
    await forAll("garbage in", async (r) => {
      const t = emptyTables();
      const s = memoryStore(t, () => {}, () => NOW);
      const groupKey = key(), organiserKey = key();
      const settings = nearly(r, GOOD_SETTINGS);
      await userErrorOrOk(() => svc.createPlan(s, { groupKey: key(), organiserKey: key(), settings }), settings, t);
      await svc.createPlan(s, { groupKey, organiserKey, settings: GOOD_SETTINGS });
      const ms = [key(), key(), key(), key()];
      for (let i = 0; i < 6; i++) {
        const entry = nearly(r, GOOD_ENTRY), place = nearly(r, GOOD_PLACE);
        await userErrorOrOk(() => svc.saveEntry(s, { groupKey, memberKey: r.pick([...ms, r.pick(WEIRD_STRINGS)]), entry, voteOnly: r.bool(0.2) }), entry, t);
        await userErrorOrOk(() => svc.addPlace(s, { organiserKey, place }), place, t);
      }
      await userErrorOrOk(() => svc.vote(s, { groupKey, memberKey: ms[0], optionId: r.pick(WEIRD_STRINGS) }), undefined, t);
      await userErrorOrOk(() => svc.lockPlan(s, { organiserKey, optionId: r.pick(WEIRD_STRINGS) }), undefined, t);
      await userErrorOrOk(() => svc.groupView(s, { groupKey: r.pick(WEIRD_STRINGS) }));
      // The real flow still runs on the same plan.
      for (const m of ms.slice(0, 3)) await svc.saveEntry(s, { groupKey, memberKey: m, entry: { ...GOOD_ENTRY, avoid: [], diet: [] } });
      const shown = await svc.showOptions(s, { organiserKey, confirmFew: true });
      expect(shown).toEqual({ ok: true });
      const view = await svc.groupView(s, { groupKey });
      expect(view?.status).toBe("voting");
      expect(JSON.stringify(view)).not.toMatch(/\$\s?\d/);
      if (view!.options.length) {
        await svc.vote(s, { groupKey, memberKey: ms[0], optionId: view!.options[0].id });
        await svc.lockPlan(s, { organiserKey, optionId: view!.options[0].id });
        expect((await svc.groupView(s, { groupKey }))?.final?.option?.id).toBe(view!.options[0].id);
      }
    }, Math.ceil(RUNS / 2));
  });

  // Remove .fails once the validators stop calling String()/Number() on objects (see KNOWN above).
  it.fails("KNOWN: a field like {\"toString\": 1} gets a TypeError, not a readable UserError", async () => {
    const s = memoryStore(emptyTables(), () => {}, () => NOW);
    const crafted = JSON.parse('{"toString": 1}');
    await expect(svc.createPlan(s, { groupKey: key(), organiserKey: key(), settings: { ...GOOD_SETTINGS, title: crafted } })).rejects.toBeInstanceOf(UserError);
  });
});
