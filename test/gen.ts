// Seeded generators for plans and private answers, shared by the property tests (lane D4).
import { DIETS, type Diet } from "../src/core/lexicon";
import { BUDGETS, WALKS, type Entry, type PlanShape } from "../src/core/pool";
import type { Rng } from "./prop";

export const AVOIDS = ["peanut", "tree nut", "dairy", "egg", "gluten", "soy", "sesame", "fish", "shellfish", "pork", "beef", "meat", "spicy", "sushi", "thai", "boba", "alcohol", "caffeine", "olive", "mushroom"];
export const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];

export function genPlan(r: Rng): PlanShape {
  const start = r.int(0, DAYS.length - 3);
  const days = DAYS.slice(start, start + r.int(1, 3));
  const session_hours = r.int(1, 3);
  const from_hour = r.int(6, 18);
  const to_hour = r.int(Math.min(24, from_hour + session_hours), 24);
  return { days, from_hour, to_hour, session_hours };
}

export function genEntry(r: Rng, plan: PlanShape): Entry {
  let slots: Entry["slots"] = null;
  if (!r.bool(0.25)) {
    slots = {};
    for (const d of plan.days) {
      if (r.bool(0.2)) continue; // a day left out
      const hours: number[] = [];
      // Free hours come in a few runs, like real answers, so overlaps exist often enough to test.
      for (let k = r.int(0, 3); k > 0; k--) {
        const a = r.int(plan.from_hour, plan.to_hour - 1);
        for (let h = a; h < Math.min(plan.to_hour, a + r.int(1, 6)); h++) hours.push(h);
      }
      slots[d] = [...new Set(hours)].sort((x, y) => x - y);
    }
  }
  return {
    slots,
    budget: r.bool(0.4) ? null : r.pick(BUDGETS),
    avoid: r.subset(AVOIDS, 0.08),
    diet: r.subset(DIETS, 0.1) as Diet[],
    walk_min: r.bool(0.6) ? null : r.pick(WALKS),
  };
}

