// Proves the TypeScript ports in src/core/legacy.ts give the same answers as the Python reference scripts:
// first on the files in example/, then on 300 random cases.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { filterVenuesLegacy, leakcheckLegacy, poolLegacy, type LegacyPerson, type LegacyVenue } from "../src/core/legacy";

const root = join(__dirname, "..");
const python = (cases: unknown[]) =>
  JSON.parse(execFileSync("python3", [join(root, "test/parity_driver.py")], { input: JSON.stringify(cases) }).toString());

const examplePeople: LegacyPerson[] = readdirSync(join(root, "example/private"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(root, "example/private", f), "utf8")));
const exampleVenues: LegacyVenue[] = JSON.parse(readFileSync(join(root, "venues.json"), "utf8"));
const exampleMessages = ["bad.txt", "bad2.txt", "bad3.txt", "good.txt"].map((f) => readFileSync(join(root, "example", f), "utf8"));

function ts(c: { people: LegacyPerson[]; venues: LegacyVenue[]; messages: string[]; names?: string[] }) {
  const pooled = poolLegacy(c.people);
  return { pooled, venues: filterVenuesLegacy(pooled, c.venues), leaks: c.messages.map((m) => leakcheckLegacy(m, c.people, c.names ?? [])) };
}

describe("parity with the Python reference", () => {
  it("gives the same answers on example/", () => {
    const c = { people: examplePeople, venues: exampleVenues, messages: exampleMessages };
    const [py] = python([c]);
    const mine = ts(c);
    expect(mine).toEqual(py);
    // And the answers the README documents:
    expect(mine.pooled).toEqual({ budget_cap_usd: 12, exclude: ["meat-only", "peanuts", "sushi", "tree nuts"], windows: [["18:00", "21:00"]], max_travel_min: 15, n_members: 3 });
    expect(mine.venues.map((v) => v.name)).toEqual(["Free Speech Movement Café", "Café Milano", "Sweetheart Café"]);
    expect(mine.leaks).toEqual([
      ["allergy", "budget number", "name next to a constraint"],
      ["count of people with a constraint", "diet"],
      ["allergy"],
      [],
    ]);
  });

  it("gives the same answers on 300 random cases", () => {
    let seed = 20261128;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
    const some = <T,>(xs: T[], max = 3) => Array.from({ length: Math.floor(rnd() * (max + 1)) }, () => pick(xs));
    const foods = ["peanuts", "tree nuts", "dairy", "sushi", "fish", "shellfish", "eggs", "gluten", "pork", "spicy food", "thai", "boba"];
    const diets = ["vegetarian", "vegan", "halal", "kosher", "gluten-free"];
    const names = ["Alex", "Blake", "Casey", "Drew", "Emery"];
    const times = (): (string | [number, number])[] =>
      some([() => [Math.floor(rnd() * 12) + 8, Math.floor(rnd() * 8) + 16] as [number, number], () => `${pick(["Thu ", "fri ", ""])}${Math.floor(rnd() * 6) + 12}:${pick(["00", "30"])}-${Math.floor(rnd() * 6) + 18}:${pick(["00", "30"])}`, () => "after 6"], 2).map((f) => f());
    const tags = ["coffee", "pastry", "peanut", "sushi", "fish", "shellfish", "meat-only", "dairy", "vegetarian options", "thai", "egg", "boba", "veggie"];
    const words = ["Alex", "Blake", "Casey", "is", "allergic", "to", "peanuts", "the", "budget", "$12", "12 bucks", "two of you", "people", "can't eat", "sushi", "vegan", "cheap", ".", "!", "\n", "dairy", "Thu 6-8 PM", "Cafe Strada", "hate", "fish", "3 members", "eggs"];
    const cases = Array.from({ length: 300 }, () => {
      const people = Array.from({ length: Math.floor(rnd() * 5) + 1 }, () => ({
        member: pick(names),
        budget_max_usd: rnd() < 0.8 ? Math.floor(rnd() * 30) + 5 : null,
        allergies: some(foods, 2),
        dislikes: some(foods, 2),
        dietary: some(diets, 1),
        free_times: times(),
        max_travel_min: rnd() < 0.7 ? Math.floor(rnd() * 30) + 5 : null,
      }));
      const venues = Array.from({ length: 8 }, (_, i) => ({
        name: `V${i}`, address: `${i} St`, typical_usd: Math.floor(rnd() * 25) + 3, tags: some(tags, 3),
        open: [Math.floor(rnd() * 12) + 6, Math.floor(rnd() * 8) + 16] as [number, number],
      }));
      const messages = Array.from({ length: 4 }, () => Array.from({ length: Math.floor(rnd() * 12) + 1 }, () => pick(words)).join(" "));
      return { people, venues, messages, names: rnd() < 0.3 ? ["Jordan"] : [] };
    });
    const py = python(cases);
    cases.forEach((c, i) => expect(ts(c), `case ${i}`).toEqual(py[i]));
  });
});
