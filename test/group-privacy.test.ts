// Lane D4: for random plans of 2 to 6 people run through the whole backend (create, answer, show, late answers, update on
// the hour, vote, lock), nothing the group link can read carries a private value or points at anyone (SPEC.md section 6).
// Seeded (test/prop.ts); a failure names the seed so it replays.
import { describe, expect, it, vi } from "vitest";
import { DIET_WORDS } from "../src/core/lexicon";
import { emptyTables, memoryStore } from "../src/core/memoryStore";
import { previewHtml, previewTags } from "../src/core/preview";
import { canonical, pool, validateEntry, type Entry, type PlanShape } from "../src/core/pool";
import * as svc from "../src/core/service";
import { pacificToUtc } from "../src/core/time";
import { familyOf, fits, wordRe } from "../src/core/venues";
import { DAYS, genEntry, genPlan } from "./gen";
import { forAll, RUNS, type Rng } from "./prop";

// Seeded property runs are heavier than unit tests; give them room when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 60_000 });

const START = pacificToUtc(DAYS[0], 9) + 7 * 60000; // Tue Dec 1, 9:07 AM in Berkeley: every generated day is in the plan's week
const GROUP_KEYS = ["title", "organiser_name", "size", "days", "from_hour", "to_hour", "status", "round", "options", "window", "window_label", "empty", "change_notice", "final", "expiresAt"].sort();
const OPTION_KEYS = ["id", "name", "address", "kind", "price_label", "walk_label", "hours_label", "map_url"].sort();
const TITLES = ["CS 61B study session", "Physics midterm review", "Floor dinner", "Lab group sync", "Weekend hang"];

const key = (r: Rng) => Array.from({ length: 22 }, () => r.pick([..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-"])).join("");

interface Run {
  views: svc.GroupView[]; // every state the group page could have shown
  previews: string[]; // link-preview tags and page
  entries: Entry[]; // every answer that was ever saved, as stored
  /** For each published round, the answers that were in when it was computed (the latest from each person). */
  pooled: Record<number, Entry[]>;
  pooledAt: Record<number, number>;
  /** [from, to) ranges of views that must all be identical: nobody can count or time answers from the group link. */
  quiet: [number, number][];
  settings: PlanShape & { size: number };
}

/**
 * One plan, played out. `assign` maps answer slots to member keys, so the same answers can be given by different people.
 * Returns everything group-visible along the way.
 */
async function play(seed: Rng, size: number, assign?: number[], saveOrder?: number[]): Promise<Run> {
  const r = seed;
  let now = START;
  const tables = emptyTables();
  const s = memoryStore(tables, () => {}, () => now);
  const shape = genPlan(r);
  const settings = { title: r.pick(TITLES), organiser_name: "Sam", size, ...shape };
  const groupKey = key(r), organiserKey = key(r);
  await svc.createPlan(s, { groupKey, organiserKey, settings });
  const members = Array.from({ length: size }, () => key(r)); // members[0] is the organiser's own answer link
  const order = assign ?? members.map((_, i) => i);
  const saving = saveOrder ?? members.map((_, i) => i); // the order answers arrive in
  const answers = members.map(() => (r.bool(0.85) ? genEntry(r, shape) : null)); // null = never answers (a silent member)
  const late = members.map(() => (r.bool(0.4) ? genEntry(r, shape) : null)); // a changed answer after the places are shown
  const run: Run = { views: [], previews: [], entries: [], pooled: {}, pooledAt: {}, quiet: [], settings };
  const current = new Map<string, Entry>();
  const snap = () => { const p = tables.plans[0]; if (p.published && !(p.round in run.pooled)) { run.pooled[p.round] = [...current.values()]; run.pooledAt[p.round] = now; } };
  const look = async () => {
    const v = await svc.groupView(s, { groupKey });
    if (v) run.views.push(structuredClone(v));
    const p = await svc.preview(s, { groupKey });
    const t = previewTags(p);
    run.previews.push(t.title, t.description, previewHtml("https://example.test/defuse/", groupKey, p));
  };
  const save = async (slot: number, e: Entry | null) => {
    if (!e) return;
    await svc.saveEntry(s, { groupKey, memberKey: members[order[slot]], entry: e });
    // The oracle is the generated answer itself (canonical words), not validateEntry's output, so a validator that drops
    // part of an answer can't also drop it from what the test looks for.
    validateEntry(e, shape);
    const v: Entry = { ...e, avoid: [...new Set(e.avoid.map(canonical))], diet: [...new Set(e.diet)] };
    run.entries.push(v);
    current.set(members[order[slot]], v);
  };

  await look();
  let from = run.views.length - 1;
  for (const i of saving) { await save(i, answers[i]); await look(); }
  run.quiet.push([from, run.views.length]); // answers arriving before the places are shown change nothing the group sees
  await svc.showOptions(s, { organiserKey, confirmFew: true });
  snap();
  await look();
  const pub = tables.plans[0].published;
  if (pub) {
    for (let i = 0; i < size; i++) {
      if (answers[i] && pub.options.length && r.bool(0.7)) await svc.vote(s, { groupKey, memberKey: members[order[i]], optionId: r.pick(pub.options).id });
    }
    await look();
    from = run.views.length - 1;
    for (const i of saving) { await save(i, late[i]); await look(); }
    const res = await svc.showOptions(s, { organiserKey });
    await look();
    run.quiet.push([from, run.views.length]); // late answers, and asking for an update, change nothing until the hour
    if (res.ok && res.updateAt) {
      now = res.updateAt + r.int(0, 50) * 60000;
      await svc.publishScheduled(s, { planId: tables.plans[0]._id });
      snap();
      await look();
    }
    const cur = tables.plans[0].published!;
    if (cur.options.length && r.bool(0.7)) {
      await svc.lockPlan(s, { organiserKey, optionId: r.pick(cur.options).id });
      await look();
    }
  }
  return run;
}

/** All group-visible text: the plan's own settings (title, name, days and hours the organiser chose) are public by design. */
function visibleText(run: Run): string {
  return [...run.views.map((v) => JSON.stringify({ ...v, title: "", organiser_name: "" })), ...run.previews.map((p) => p.split(run.views[0]?.title ?? "\u0000").join(""))].join("\n");
}

describe("group-visible output never carries a private value (sizes 2 to 6)", () => {
  for (let size = 2; size <= 6; size++) {
    it(`size ${size}: no limit word, money amount, pooled value or count reaches the group link`, async () => {
      await forAll(`group privacy, size ${size}`, async (r) => {
        const run = await play(r, size);
        for (const [a, b] of run.quiet) for (let i = a + 1; i < b; i++) expect(run.views[i], `view ${i} changed while answers came in`).toEqual(run.views[a]);
        for (const v of run.views) {
          // Shape: only the fields the group link may read (SPEC-WEB section 3). No counts, entries or pooled values.
          expect(Object.keys(v).sort()).toEqual(GROUP_KEYS);
          for (const o of v.options) expect(Object.keys(o).sort()).toEqual(OPTION_KEYS);
          if (v.final?.option) expect(Object.keys(v.final.option).sort()).toEqual(OPTION_KEYS);
          expect([null, "changed"]).toContain(v.change_notice);
          // Groups of 3 or fewer never see a price band (PRO-BAR M2); bigger groups only see tiers, never an answer band.
          // A bigger group first shown with 3 or fewer answers stays unpriced (live review M1); either way, all or none.
          const paid = v.options.filter((o) => o.kind !== "free").map((o) => o.price_label);
          if (size <= 3) expect(paid.every((l) => l === null), "no price in a small group").toBe(true);
          else expect(paid.every((l) => l === null) || paid.every((l) => ["$", "$$", "$$$", "Price not listed"].includes(l!)), paid.join()).toBe(true);
          for (const o of v.options) if (o.kind === "free") expect(o.price_label).toBe("Free");
        }
        const text = visibleText(run);
        expect(text).not.toMatch(/\$\s?\d/); // no money amount anywhere
        expect(text).not.toMatch(/budget|cap\b|allerg|avoid|diet|answered|voted|vote_count|"votes"|exclude/i);
        // A list shows what fit the answers it was made from; a later answer only counts once the list is updated.
        for (const v of run.views) {
          if (!v.round) continue;
          // Safety as well as privacy: each place shown fits everyone whose answers were in (catches a filter that fails open).
          const pooled = pool(run.pooled[v.round], run.settings, run.pooledAt[v.round]);
          for (const o of v.options) expect(fits(svc.CURATED_VENUES.find((c) => c.id === o.id)!, pooled), o.name).toBe(true);
          const shown = JSON.stringify({ options: v.options, final: v.final, window_label: v.window_label });
          for (const e of run.pooled[v.round]) {
            for (const a of e.avoid) for (const w of familyOf(a)) expect(wordRe(w).test(shown), `avoided "${a}" shows as "${w}"`).toBe(false);
            for (const d of e.diet) for (const w of DIET_WORDS[d].filter((x) => !/^\p{Extended_Pictographic}/u.test(x))) expect(wordRe(w).test(shown), `diet "${d}" shows as "${w}"`).toBe(false);
          }
        }
      }, Math.ceil(RUNS / 3));
    });
  }

  it("who gave which answer changes nothing the group sees (no value points at a person)", async () => {
    await forAll("assignment-free", async (r) => {
      const size = r.int(2, 6);
      const seed = r.int(1, 2 ** 31);
      const { rng } = await import("./prop");
      const perm = Array.from({ length: size }, (_, i) => i).sort(() => r.next() - 0.5);
      const arrival = Array.from({ length: size }, (_, i) => i).sort(() => r.next() - 0.5);
      const a = await play(rng(seed), size);
      const b = await play(rng(seed), size, perm, arrival);
      // Same answers, same plan and keys, handed to different people and arriving in another order: identical group pages.
      const strip = (run: Run) => run.views.map((v) => ({ ...v, expiresAt: 0 }));
      expect(strip(b)).toEqual(strip(a));
    }, Math.ceil(RUNS / 3));
  });

  it("the time an update lands doesn't follow the time anyone answered: always on the hour", async () => {
    await forAll("update on the hour", async (r) => {
      let now = START + r.int(0, 50) * 60000;
      const tables = emptyTables();
      const s = memoryStore(tables, () => {}, () => now);
      const shape = genPlan(r);
      const groupKey = key(r), organiserKey = key(r);
      await svc.createPlan(s, { groupKey, organiserKey, settings: { title: "Floor dinner", organiser_name: "Sam", size: 4, ...shape } });
      const ms = Array.from({ length: 5 }, () => key(r));
      const answer = () => ({ ...genEntry(r, shape), budget: r.pick([10, 15, 25] as const) }); // never empty, so it counts as a change
      for (const m of ms.slice(0, 3)) await svc.saveEntry(s, { groupKey, memberKey: m, entry: answer() });
      await svc.showOptions(s, { organiserKey, confirmFew: true });
      if (!tables.plans[0].published) return;
      for (const m of ms.slice(2)) { now += r.int(1, 20) * 60000; await svc.saveEntry(s, { groupKey, memberKey: m, entry: answer() }); }
      now += r.int(0, 30) * 60000;
      const res = await svc.showOptions(s, { organiserKey });
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.updateAt! % 3600000).toBe(0);
      expect(res.updateAt! - now).toBeGreaterThanOrEqual(10 * 60000);
      // A twin plan whose answers all came in at the start, asked at the same moment, gets the same hour.
      const showAt = now;
      now = START;
      const t2 = emptyTables(), s2 = memoryStore(t2, () => {}, () => now);
      const g2 = key(r), o2 = key(r);
      await svc.createPlan(s2, { groupKey: g2, organiserKey: o2, settings: { title: "Floor dinner", organiser_name: "Sam", size: 4, ...shape } });
      for (const m of ms.slice(0, 3)) await svc.saveEntry(s2, { groupKey: g2, memberKey: m, entry: answer() });
      await svc.showOptions(s2, { organiserKey: o2, confirmFew: true });
      for (const m of ms.slice(2)) await svc.saveEntry(s2, { groupKey: g2, memberKey: m, entry: answer() });
      now = showAt;
      const res2 = await svc.showOptions(s2, { organiserKey: o2 });
      if (t2.plans[0].published && res2.ok) expect(res2.updateAt).toBe(res.updateAt);
      const round = tables.plans[0].round;
      now = res.updateAt! - 1;
      expect(await svc.publishScheduled(s, { planId: tables.plans[0]._id })).toBe(false); // not before the hour
      expect(tables.plans[0].round).toBe(round);
    }, Math.ceil(RUNS / 3));
  });
});
