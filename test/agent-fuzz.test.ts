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
import type { Entry } from "../src/core/pool";
import { familyOf, wordRe } from "../src/core/venues";
import { forAll, RUNS, type Rng } from "./prop";

// Seeded property runs are heavier than unit tests; give them room when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 60_000 });

const NAMES = ["Avery", "Blair", "Cam", "Dana", "Ellis", "Frankie", "Gray", "Harper", "Indy", "Jules"]; // fictional
const START = Date.parse("2026-12-01T20:00:00Z"); // Tue Dec 1, 12:00 PM in Berkeley
const DAYS = ["thursday", "friday", "tomorrow", "this weekend", "wednesday"];
const WHAT = ["study session", "dinner", "lab group sync", "midterm review", "floor hang"];

const MONEY = ["up to $10", "max 15 dollars", "under 25", "around $20", "free only", "cheap please", "no limit", "", "", ""];
const FOOD = ["allergic to peanuts", "no shellfish", "no mushrooms", "i don't eat pork", "avoid dairy", "no sushi", "hate olives", "", "", "", ""];
const DIET = ["vegetarian", "vegan", "halal", "gluten free", "kosher", "", "", "", "", ""];
const TIME = ["after 6", "free 5-9pm", "before 8pm", "anytime", "after 7pm", "2 to 6", "", ""];
const WALK = ["10 min walk max", "walking 15 min is fine", "", "", "", ""];

function answerText(r: Rng): string {
  const parts = [r.pick(TIME), r.pick(MONEY), r.pick(FOOD), r.pick(DIET), r.pick(WALK)].filter(Boolean);
  return parts.length ? parts.sort(() => r.next() - 0.5).join(r.pick([", ", ". ", " and ", "\n"])) : r.pick(["nothing", "no limits", "anything works"]);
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
      await group(org.handle, `defuse plan ${r.pick(WHAT)} ${r.pick(DAYS)}`);
      await advance(2 * 60_000);
      // Bubbles sent before anyone answered can't carry an answer; they are checked against no answers (below), so a
      // look-alike word in them (e.g. "floor" vs "flour") isn't held against answers that came later.
      const beforeAnswers = sent.length;
      for (const p of people) {
        if (p !== org && r.bool(0.2)) continue; // a silent member
        await dm(p.handle, answerText(r));
        if (r.bool(0.5)) { await advance(r.int(1, 30) * 1000); await dm(p.handle, r.pick(["nothing else", "that's it", answerText(r)])); }
        if (r.bool(0.3)) await group(p.handle, r.pick(["sounds good", "ok", "lol", "when is this"])); // chatter in the group
      }
      await advance(r.int(1, 10) * 60_000);
      await group(org.handle, r.pick(["go", "go anyway"]));
      await group(org.handle, "go anyway");
      await advance(5 * 60_000);
      for (const p of people) if (r.bool(0.7)) await group(p.handle, String(r.int(1, 3)));
      for (let i = 0; i < 4; i++) await advance(r.int(10, 90) * 60_000);

      const entries = (await Promise.all(people.map((p) => agent.privateEntryOf(p.handle)))).filter((e): e is Entry => !!e);
      const ctx = contextFromEntries(entries, [], []);
      ctx.names = people.slice(1).map((p) => p.name);
      const early = new Set(groupTexts(sent.slice(0, beforeAnswers)));
      const bubbles = groupTexts(sent).filter((t) => !t.startsWith("https://"));
      for (const t of bubbles) {
        expect(leakCheck(t, early.has(t) ? { ...ctx, terms: [], budgets: [] } : ctx), t).toEqual({ pass: true, hits: [] });
        const body = t.replace(OPTIONS_FOOTER, "").replace(OPTIONS_FOOTER_SMALL, "");
        expect(body, t).not.toMatch(/\$\s?\d|budget|allerg|vegetarian|vegan|halal|kosher|gluten/i);
        for (const p of people.slice(1)) expect(wordRe(p.name).test(t), `"${p.name}" named in: ${t}`).toBe(false);
        for (const e of entries) for (const a of e.avoid) for (const w of familyOf(a)) expect(wordRe(w).test(body), `avoided "${a}" as "${w}" in: ${t}`).toBe(false);
      }
    }, Math.ceil(RUNS / 3));
  });
});
