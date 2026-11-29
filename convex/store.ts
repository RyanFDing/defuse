// The Store interface from src/core/service.ts, on Convex's database.
import type { GenericDatabaseReader, GenericDatabaseWriter, GenericDataModel } from "convex/server";
import type { EntryRow, PlanRow, PlanStateRow, Store, VoteRow } from "../src/core/service";

type Db = GenericDatabaseReader<GenericDataModel> & Partial<GenericDatabaseWriter<GenericDataModel>>;

export function convexStore(db: Db): Store {
  const w = () => {
    if (!db.insert) throw new Error("read-only");
    return db as GenericDatabaseWriter<GenericDataModel>;
  };
  const one = async <T,>(table: string, index: string, field: string, value: string) =>
    (await db.query(table).withIndex(index, (q) => q.eq(field, value)).unique()) as T | null;
  return {
    now: () => Date.now(),
    planByGroup: (h) => one<PlanRow>("plans", "by_group", "groupHash", h),
    planByOrganiser: (h) => one<PlanRow>("plans", "by_organiser", "organiserHash", h),
    getPlan: async (id) => ((await db.get(id as never)) as PlanRow | null),
    insertPlan: async (row) => (await w().insert("plans", row as never)) as string,
    patchPlan: async (id, patch) => w().patch(id as never, patch as never),
    entriesOf: async (planId) => (await db.query("entries").withIndex("by_plan", (q) => q.eq("planId", planId)).collect()) as unknown as EntryRow[],
    entryByMember: (h) => one<EntryRow>("entries", "by_member", "memberHash", h),
    insertEntry: async (row) => void (await w().insert("entries", row as never)),
    patchEntry: async (id, patch) => w().patch(id as never, patch as never),
    votesOf: async (planId) => (await db.query("votes").withIndex("by_plan", (q) => q.eq("planId", planId)).collect()) as unknown as VoteRow[],
    insertVote: async (row) => void (await w().insert("votes", row as never)),
    patchVote: async (id, patch) => w().patch(id as never, patch as never),
    remove: async (_table, id) => w().delete(id as never),
    bump: async (key, windowStart, limit) => {
      const row = await one<{ _id: string; count: number }>("rateCounters", "by_key", "key", key);
      if (row && row.count >= limit) return false;
      if (row) await w().patch(row._id as never, { count: row.count + 1 } as never);
      else await w().insert("rateCounters", { key, windowStart, count: 1 } as never);
      return true;
    },
    purgeCounters: async (before, limit) => {
      const old = await db.query("rateCounters").withIndex("by_window", (q) => q.lt("windowStart", before)).take(limit);
      for (const r of old) await w().delete(r._id as never);
      return old.length;
    },
    stateOf: (planId) => one<PlanStateRow>("planState", "by_plan", "planId", planId),
    insertState: async (row) => (await w().insert("planState", row as never)) as string,
    patchState: async (id, patch) => w().patch(id as never, patch as never),
    plansExpiringAfter: async (after, limit) =>
      (await db.query("plans").withIndex("by_expires", (q) => q.gt("expiresAt", after)).take(limit)).length,
    expiredPlans: async (now, limit) =>
      (await db.query("plans").withIndex("by_expires", (q) => q.lte("expiresAt", now)).take(limit)) as unknown as PlanRow[],
  };
}
