// The Store interface in memory: sample mode in the browser, the simulator, tests, and the Mac bridge (saved to a file).
import type { EntryRow, PlanRow, Store, VoteRow } from "./service";

export interface Tables { plans: PlanRow[]; entries: EntryRow[]; votes: VoteRow[]; n: number }
export const emptyTables = (): Tables => ({ plans: [], entries: [], votes: [], n: 0 });

export function memoryStore(t: Tables, save: () => void, now = () => Date.now()): Store {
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
      (t as unknown as Record<string, { _id: string }[]>)[table] = t[table].filter((r) => r._id !== i) as never;
      save();
    },
    plansExpiringAfter: async (after, limit) => Math.min(limit, t.plans.filter((p) => p.expiresAt > after).length),
    expiredPlans: async (n, limit) => clone(t.plans.filter((p) => p.expiresAt <= n).slice(0, limit)),
  };
}

