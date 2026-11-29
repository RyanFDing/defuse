// The Store interface in memory: sample mode in the browser, the simulator, tests, and the Mac bridge (saved to a file).
import type { EntryRow, PlanRow, PlanStateRow, Store, VoteRow } from "./service";

export interface Tables { plans: PlanRow[]; entries: EntryRow[]; votes: VoteRow[]; planState?: PlanStateRow[]; counters?: Record<string, { windowStart: number; count: number }>; n: number }
export const emptyTables = (): Tables => ({ plans: [], entries: [], votes: [], planState: [], n: 0 });

export function memoryStore(t: Tables, save: () => void, now = () => Date.now()): Store {
  t.planState ??= []; // tables saved before plan state had its own rows
  const states = () => t.planState!;
  const id = () => `local-${++t.n}`;
  const patch = <T extends { _id: string }>(rows: T[], i: string, p: Partial<T>) => {
    const r = rows.find((x) => x._id === i);
    if (r) Object.assign(r, structuredClone(p));
    save();
  };
  const clone = <T,>(x: T): T => structuredClone(x);
  return {
    now,
    planByGroup: async (h) => clone(t.plans.find((p) => p.groupHash === h) ?? null),
    planByOrganiser: async (h) => clone(t.plans.find((p) => p.organiserHash === h) ?? null),
    getPlan: async (i) => clone(t.plans.find((p) => p._id === i) ?? null),
    insertPlan: async (row) => {
      const _id = id();
      t.plans.push({ ...clone(row), _id });
      save();
      return _id;
    },
    patchPlan: async (i, p) => patch(t.plans, i, p),
    entriesOf: async (planId) => clone(t.entries.filter((e) => e.planId === planId)),
    entryByMember: async (h) => clone(t.entries.find((e) => e.memberHash === h) ?? null),
    insertEntry: async (row) => {
      t.entries.push({ ...clone(row), _id: id() });
      save();
    },
    patchEntry: async (i, p) => patch(t.entries, i, p),
    votesOf: async (planId) => clone(t.votes.filter((v) => v.planId === planId)),
    insertVote: async (row) => {
      t.votes.push({ ...clone(row), _id: id() });
      save();
    },
    patchVote: async (i, p) => patch(t.votes, i, p),
    remove: async (table, i) => {
      (t as unknown as Record<string, { _id: string }[]>)[table] = (t[table] ?? []).filter((r) => r._id !== i) as never;
      save();
    },
    bump: async (key, windowStart, limit) => {
      const c = ((t.counters ??= {})[key] ??= { windowStart, count: 0 });
      if (c.count >= limit) return false;
      c.count++;
      save();
      return true;
    },
    purgeCounters: async (before, limit) => {
      const old = Object.entries(t.counters ?? {}).filter(([, c]) => c.windowStart < before).slice(0, limit);
      for (const [k] of old) delete t.counters![k];
      if (old.length) save();
      return old.length;
    },
    stateOf: async (planId) => clone(states().find((r) => r.planId === planId) ?? null),
    insertState: async (row) => {
      const _id = id();
      states().push({ ...clone(row), _id });
      save();
      return _id;
    },
    patchState: async (i, p) => {
      const r = states().find((x) => x._id === i);
      if (r) for (const [k, v] of Object.entries(structuredClone(p))) { if (v === undefined) delete (r as unknown as Record<string, unknown>)[k]; else (r as unknown as Record<string, unknown>)[k] = v; }
      save();
    },
    plansExpiringAfter: async (after, limit) => Math.min(limit, t.plans.filter((p) => p.expiresAt > after).length),
    expiredPlans: async (n, limit) => clone(t.plans.filter((p) => p.expiresAt <= n).slice(0, limit)),
  };
}

