// Lane D4: random group chats of 2 to 6 fictional people run through the real group-chat agent (rule parser, no model).
// Members answer privately in random words, some never answer, some vote, the organiser posts the places.
// Every bubble the group sees must pass the leak check against everyone's real answers and names, and carry no money
// amount, no limit word and no name other than the organiser's. Seeded (test/prop.ts); a failure names the seed.
import { describe, expect, it, vi } from "vitest";
import { Agent } from "../src/agent/agent";
import type { Action, Person } from "../src/agent/types";
import { OPTIONS_FOOTER, OPTIONS_FOOTER_SMALL } from "../src/agent/words";
import { contextFromEntries, leakCheck } from "../src/core/leakcheck";
import { emptyTables, memoryStore } from "../src/core/memoryStore";
import { pool, type Entry } from "../src/core/pool";
import type { Diet } from "../src/core/lexicon";
import * as svc from "../src/core/service";
import { familyOf, fits, wordRe } from "../src/core/venues";
import { forAll, RUNS, type Rng } from "./prop";

// Seeded property runs are heavier than unit tests; give them room when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 60_000 });

const NAMES = ["Avery", "Blair", "Cam", "Dana", "Ellis", "Frankie", "Gray", "Harper", "Indy", "Jules"]; // fictional
const START = Date.parse("2026-12-01T20:00:00Z"); // Tue Dec 1, 12:00 PM in Berkeley
const DAYS = ["thursday", "friday", "tomorrow", "this weekend", "wednesday"];
const WHAT = ["study session", "dinner", "lab group sync", "midterm review", "floor hang"];

const MONEY = ["up to $10", "max 15 dollars", "under 25", "around $20", "free only", "cheap please", "no limit", "", "", ""];
const FOOD = ["allergic to peanuts", "no shellfish", "no mushrooms", "i don't eat pork", "avoid dairy", "no sushi", "hate olives", "no burgers", "no thai", "no boba", "no ramen", "", "", "", ""];
const DIET = ["vegetarian", "vegan", "halal", "gluten free", "kosher", "", "", "", "", ""];
const TIME = ["after 6", "free 5-9pm", "before 8pm", "anytime", "after 7pm", "2 to 6", "", ""];
const WALK = ["10 min walk max", "walking 15 min is fine", "", "", "", ""];

// What each phrase means, written down here rather than taken from the agent's parser, so a parser that misses a limit
// can't also erase it from what the test looks for.
const FOOD_KEY: Record<string, string> = { "allergic to peanuts": "peanut", "no shellfish": "shellfish", "no mushrooms": "mushroom", "i don't eat pork": "pork", "avoid dairy": "dairy", "no sushi": "sushi", "hate olives": "olive", "no burgers": "beef", "no thai": "thai", "no boba": "boba", "no ramen": "ramen" };
const DIET_KEY: Record<string, Diet> = { vegetarian: "vegetarian", vegan: "vegan", halal: "halal", "gluten free": "gluten-free", kosher: "kosher" };
const MONEY_N: Record<string, number> = { "up to $10": 10, "max 15 dollars": 15, "under 25": 25, "around $20": 20 };

interface Said { text: string; avoid: string[]; diet: Diet[]; budgets: number[] }
function answerText(r: Rng): Said {
  const [time, money, food, diet, walk] = [r.pick(TIME), r.pick(MONEY), r.pick(FOOD), r.pick(DIET), r.pick(WALK)];
  const parts = [time, money, food, diet, walk].filter(Boolean);
  const text = parts.length ? parts.sort(() => r.next() - 0.5).join(r.pick([", ", ". ", " and ", "\n"])) : r.pick(["nothing", "no limits", "anything works"]);
  return { text, avoid: food ? [FOOD_KEY[food]] : [], diet: diet ? [DIET_KEY[diet]] : [], budgets: money in MONEY_N ? [MONEY_N[money]] : [] };
}

/** Places that can't fit `entries`, whatever the time: naming one in the group would point at somebody's limit. */
function leftOut(entries: Entry[]): string[] {
  const p = pool(entries, { days: [], from_hour: 0, to_hour: 0, session_hours: 1 });
  return svc.CURATED_VENUES.filter((v) => !fits(v, p)).map((v) => v.name);
}

const groupTexts = (a: Action[]) => a.filter((x): x is Extract<Action, { type: "text" }> => x.type === "text" && x.thread.kind === "group").map((x) => x.text);

describe("group-chat agent: random chats of 2 to 6 people (properties)", () => {
  it("no group bubble carries a private value, a money amount or a member's name", async () => {
    await forAll("agent group privacy", async (r) => {
      const size = r.int(2, 6);
      const people: Person[] = [...NAMES].sort(() => r.next() - 0.5).slice(0, size).map((name, i) => ({ handle: `+1510555${String(1000 + i)}`, name }));
      let now = START, k = 0, n = 0;
      const store = memoryStore(emptyTables(), () => {}, () => now);
      const agent = new Agent({ store, now: () => now, newKey: () => `KEY-${String(++k).padStart(18, "0")}`, siteUrl: "https://example.test/defuse/", tapbacks: r.bool() });
      const sent: Action[] = [];
      const group = async (from: string, text: string) => sent.push(...(await agent.handle({ id: `m${++n}`, thread: { kind: "group", id: "g1" }, from, text, at: now, members: people, membersComplete: true })));
      const dm = async (from: string, text: string) => sent.push(...(await agent.handle({ id: `m${++n}`, thread: { kind: "private", id: from }, from, text, at: now })));
      const advance = async (ms: number) => { now += ms; sent.push(...(await agent.tick())); };

      const org = people[0];
      const said: Said[] = [];
      // Per person, what the agent should hold now. Today a message that names foods (or a diet) replaces that person's
      // earlier foods (or diet) instead of adding to them: pinned as a KNOWN safety bug below; the model follows it.
      const holds = new Map<string, { avoid: string[]; diet: Diet[] }>();
      const tell = async (h: string, a: Said) => {
        said.push(a);
        const cur = holds.get(h) ?? { avoid: [], diet: [] };
        holds.set(h, { avoid: a.avoid.length ? a.avoid : cur.avoid, diet: a.diet.length ? a.diet : cur.diet });
        await dm(h, a.text);
      };
      await group(org.handle, `defuse plan ${r.pick(WHAT)} ${r.pick(DAYS)}`);
      await advance(2 * 60_000);
      // Bubbles sent before anyone answered can't carry an answer; they are checked against no answers, so a
      // look-alike word in them (e.g. "floor" vs "flour") isn't held against answers that came later.
      const beforeAnswers = sent.length;
      for (const p of people) {
        if (p !== org && r.bool(0.2)) continue; // a silent member
        await tell(p.handle, answerText(r));
        if (r.bool(0.5)) { await advance(r.int(1, 30) * 1000); if (r.bool()) await dm(p.handle, r.pick(["nothing else", "that's it"])); else await tell(p.handle, answerText(r)); }
        if (r.bool(0.3)) await group(p.handle, r.pick(["sounds good", "ok", "lol", "when is this"])); // chatter in the group
      }
      await advance(r.int(1, 10) * 60_000);
      await group(org.handle, r.pick(["go", "go anyway"]));
      await group(org.handle, "go anyway");
      await advance(5 * 60_000);
      for (const p of people) if (r.bool(0.5)) await group(p.handle, String(r.int(1, 3)));
      const entriesNow = async () => (await Promise.all(people.map((p) => agent.privateEntryOf(p.handle)))).filter((e): e is Entry => !!e);
      const phaseA = { end: sent.length, entries: await entriesNow(), said: [...said], holds: structuredClone([...holds.values()]) };
      // Late answers after the places are up: the agent holds "Options updated" to the hour (PRO-BAR B2).
      for (const p of people) if (r.bool(0.35)) await tell(p.handle, answerText(r));
      for (let i = 0; i < 3; i++) await advance(r.int(20, 70) * 60_000);
      for (const p of people) if (r.bool(0.7)) await group(p.handle, String(r.int(1, 3)));
      for (let i = 0; i < 4; i++) await advance(r.int(10, 90) * 60_000);
      const phaseB = { end: sent.length, entries: await entriesNow(), said: [...said], holds: structuredClone([...holds.values()]) };

      const early = new Set(groupTexts(sent.slice(0, beforeAnswers)));
      const shownBefore = groupTexts(sent.slice(0, phaseA.end)).join("\n");
      const check = (from: number, phase: typeof phaseA, already: string) => {
        // Foods and diets people hold now (from the text the test wrote, under today's replace rule) plus what the agent stored.
        const avoid = [...new Set([...phase.entries.flatMap((e) => e.avoid), ...phase.holds.flatMap((x) => x.avoid)])];
        const ctx = contextFromEntries([...phase.entries, ...phase.holds.map((x) => ({ slots: null, budget: null, walk_min: null, avoid: x.avoid, diet: x.diet }))],
          leftOut(phase.entries).filter((n) => !already.includes(n)), []); // a place already posted isn't news when it's named again
        ctx.budgets = [...new Set([...ctx.budgets, ...phase.said.flatMap((x) => x.budgets)])];
        ctx.names = people.slice(1).map((p) => p.name);
        const safe = { ...pool([], { days: [], from_hour: 0, to_hour: 0, session_hours: 1 }), exclude: [...new Set(phase.holds.flatMap((x) => x.avoid))], diets: [...new Set(phase.holds.flatMap((x) => x.diet))] };
        for (const t of groupTexts(sent.slice(from, phase.end)).filter((t) => !t.startsWith("https://"))) {
          const isEarly = from === 0 && early.has(t);
          expect(leakCheck(t, isEarly ? { ...ctx, terms: [], budgets: [], excludedPlaces: [] } : ctx), t).toEqual({ pass: true, hits: [] });
          const body = t.replace(OPTIONS_FOOTER, "").replace(OPTIONS_FOOTER_SMALL, "");
          expect(body, t).not.toMatch(/\$\s?\d|budget|allerg|vegetarian|vegan|halal|kosher|gluten/i);
          for (const p of people.slice(1)) expect(wordRe(p.name).test(t), `"${p.name}" named in: ${t}`).toBe(false);
          if (!isEarly) for (const a of avoid) for (const w of familyOf(a)) expect(wordRe(w).test(body), `avoided "${a}" as "${w}" in: ${t}`).toBe(false);
          // Safety: a place in an options list fits every food and diet people hold (catches a parser that drops one).
          if (/\d\) /.test(t)) for (const v of svc.CURATED_VENUES) if (t.includes(`) ${v.name},`) || t.endsWith(`) ${v.name}`)) expect(fits(v, safe), `${v.name} posted despite: ${JSON.stringify(safe)}`).toBe(true);
        }
      };
      check(0, phaseA, "");
      check(phaseA.end, phaseB, shownBefore);
    }, Math.ceil(RUNS / 3));
  });

  // KNOWN SAFETY BUG (docs/lanes/D4.md finding 0b): a second private message that names a food replaces the first one's
  // foods. "allergic to peanuts" then "no shellfish" is stored as shellfish only, and the reply ("Got it: no shellfish.")
  // doesn't say the peanuts were dropped. Diets behave the same way. Remove .fails once foods and diets add up (or the
  // reply says what was replaced) and drop the replace model in `tell` above.
  it.fails("KNOWN: a second food message keeps the first allergy", async () => {
    let now = START, k = 0, n = 0;
    const people: Person[] = [{ handle: "+15105551000", name: "Avery" }, { handle: "+15105551001", name: "Blair" }, { handle: "+15105551002", name: "Cam" }];
    const agent = new Agent({ store: memoryStore(emptyTables(), () => {}, () => now), now: () => now, newKey: () => `KEY-${String(++k).padStart(18, "0")}`, siteUrl: "https://example.test/defuse/", tapbacks: false });
    await agent.handle({ id: `m${++n}`, thread: { kind: "group", id: "g1" }, from: people[0].handle, text: "defuse plan dinner thursday", at: now, members: people, membersComplete: true });
    now += 2 * 60_000;
    await agent.tick();
    for (const text of ["allergic to peanuts", "no shellfish"]) { await agent.handle({ id: `m${++n}`, thread: { kind: "private", id: people[1].handle }, from: people[1].handle, text, at: now }); now += 10_000; }
    expect(new Set((await agent.privateEntryOf(people[1].handle))?.avoid)).toEqual(new Set(["peanut", "shellfish"]));
  });
});
