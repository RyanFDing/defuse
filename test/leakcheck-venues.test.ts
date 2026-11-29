// Lane D3: the leak check must not quietly drop real places from the group's list. For one person with each diet or each
// avoided food, every place in data/venues.json that plausibly fits them has its name and address checked; only the
// places named after a limit (dropped on purpose, see the engine tests) may fail, and that list is pinned to what it was
// before lane D3's tuning (checked against commit 3067e83), so a new word that drops a real place fails here.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { leakCheck, type LeakContext } from "../src/core/leakcheck";
import { DIETS, FAMILIES } from "../src/core/lexicon";
import type { Venue } from "../src/core/venues";

const venues: Venue[] = JSON.parse(readFileSync(join(__dirname, "../data/venues.json"), "utf8"));
const NAMED_AFTER_A_LIMIT = new Set(["Vegan India"]);

describe("leak check on the real place list", () => {
  it("passes every place that fits one person, for each diet and each avoided food", () => {
    const blocked: string[] = [];
    const cases: [string, LeakContext["terms"][number]][] = [
      ...DIETS.map((d) => [d, { category: "diet", key: d }] as [string, LeakContext["terms"][number]]),
      ...Object.keys(FAMILIES).map((k) => [k, { category: "avoided food", key: k }] as [string, LeakContext["terms"][number]]),
    ];
    for (const [label, term] of cases) {
      const ctx: LeakContext = { terms: [term], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] };
      for (const v of venues) {
        const fitsDiet = term.category !== "diet" || v.diet_options.includes(term.key as (typeof DIETS)[number]) || (!v.meat_only && term.key === "vegetarian");
        if (!fitsDiet || v.prominent.includes(term.key)) continue;
        if (!leakCheck(`${v.name}, ${v.address}`, ctx).pass && !NAMED_AFTER_A_LIMIT.has(v.name)) blocked.push(`${label}: ${v.name}`);
      }
    }
    // Each of these names the limit itself ("BBQ" for a vegetarian, "Burger" for someone avoiding beef).
    expect(blocked).toEqual(["vegetarian: Steve's Korean BBQ", "beef: Bongo Burger", "meat: Steve's Korean BBQ", "thai: Imm Thai Street Food", "thai: Thai Basil"]);
  });
});
