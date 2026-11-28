// Prints catch rate and false-alarm rate for the dev and held-out red-team sets.
// Run: npx vite-node test/redteam-report.ts   (or through test/leakcheck.test.ts)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contextFromLegacy, leakCheck } from "../src/core/leakcheck";
import type { LegacyPerson } from "../src/core/legacy";
import { CLEAN, EXCLUDED, LEAKY, SHOWN } from "./redteam";

const root = join(__dirname, "..");
export const PEOPLE: LegacyPerson[] = ["a", "b", "c"].map((f) => JSON.parse(readFileSync(join(root, `example/private/${f}.json`), "utf8")));
export const CTX = contextFromLegacy(PEOPLE, EXCLUDED, SHOWN);

export function score(leaky: string[], clean: string[]) {
  const missed = leaky.filter((m) => leakCheck(m, CTX).pass);
  const falseAlarms = clean.filter((m) => !leakCheck(m, CTX).pass).map((m) => `${m}  [${leakCheck(m, CTX).hits.join(", ")}]`);
  return { leaky: leaky.length, caught: leaky.length - missed.length, missed, clean: clean.length, falseAlarms };
}

export function heldout(file = "test/redteam-heldout.json") {
  const d = JSON.parse(readFileSync(join(root, file), "utf8"));
  return { leaky: d.leaky.map((x: { text: string }) => x.text) as string[], clean: d.clean.map((x: { text: string }) => x.text) as string[] };
}

if (process.argv[1]?.endsWith("redteam-report.ts")) {
  const which = process.argv[2] ?? "dev";
  const r = which === "heldout" ? score(heldout().leaky, heldout().clean) : score(LEAKY, CLEAN);
  console.log(JSON.stringify(r, null, 2));
}
