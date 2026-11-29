// Public API. Every function takes the caller's own key; src/core/service.ts finds rows by the key's hash.
// No function returns another person's entry, and the group key can only read the published plan.
import { internalMutationGeneric as internalMutation, makeFunctionReference, mutationGeneric as mutation, queryGeneric as query } from "convex/server";
import { ConvexError, v } from "convex/values";
import { UserError } from "../src/core/errors";
import * as svc from "../src/core/service";
import { hashKey } from "../src/core/keys";
import { convexStore } from "./store";

const key = v.string();

// Convex hides plain error messages from clients in production; ConvexError carries the user-facing text.
async function run<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (e instanceof ConvexError) throw e;
    // Only messages written for people go back; anything internal becomes a generic line (SECURITY-REVIEW m8).
    throw new ConvexError(e instanceof UserError ? e.message : "Something went wrong. Try again.");
  }
}

export const createPlan = mutation({
  args: { groupKey: key, organiserKey: key, settings: v.any() },
  handler: (ctx, a) => run(() => svc.createPlan(convexStore(ctx.db), a)),
});
/** For the HTTP API's per-IP limits: counts one use and says whether it's allowed. */
export const rateCheck = internalMutation({
  args: { name: v.string(), windowMs: v.number(), limit: v.number() },
  handler: (ctx, a) => svc.allow(convexStore(ctx.db), a.name, a.windowMs, a.limit),
});
export const groupView = query({ args: { groupKey: key }, handler: (ctx, a) => run(() => svc.groupView(convexStore(ctx.db), a)) });
export const preview = query({ args: { groupKey: key }, handler: (ctx, a) => run(() => svc.preview(convexStore(ctx.db), a)) });
export const organiserView = query({ args: { organiserKey: key }, handler: (ctx, a) => run(() => svc.organiserView(convexStore(ctx.db), a)) });
export const myStatus = query({ args: { memberKey: key }, handler: (ctx, a) => run(() => svc.myStatus(convexStore(ctx.db), a)) });
export const myEntry = query({ args: { memberKey: key }, handler: (ctx, a) => run(() => svc.myEntry(convexStore(ctx.db), a)) });
export const saveEntry = mutation({
  args: { groupKey: key, memberKey: key, entry: v.any(), voteOnly: v.optional(v.boolean()) },
  handler: (ctx, a) => run(() => svc.saveEntry(convexStore(ctx.db), a)),
});
export const deleteEntry = mutation({ args: { memberKey: key }, handler: (ctx, a) => run(() => svc.deleteEntry(convexStore(ctx.db), a)) });
export const vote = mutation({
  args: { groupKey: key, memberKey: key, optionId: v.string() },
  handler: (ctx, a) => run(() => svc.vote(convexStore(ctx.db), a)),
});
export const showOptions = mutation({
  args: { organiserKey: key, confirmFew: v.optional(v.boolean()) },
  handler: (ctx, a) =>
    run(async () => {
      const r = await svc.showOptions(convexStore(ctx.db), a);
      // An update publishes on the hour, not now (PRO-BAR B2). Only the call that set the hour schedules it, so repeated taps queue nothing.
      if (r.ok && r.scheduled && r.updateAt) await ctx.scheduler.runAt(r.updateAt, makeFunctionReference<"mutation">("plans:publishScheduled"), { planId: await planIdOf(ctx, a.organiserKey) });
      return r;
    }),
});
export const publishScheduled = internalMutation({
  args: { planId: v.id("plans") },
  handler: (ctx, a) => svc.publishScheduled(convexStore(ctx.db), a),
});
async function planIdOf(ctx: { db: Parameters<typeof convexStore>[0] }, organiserKey: string): Promise<string> {
  return (await convexStore(ctx.db).planByOrganiser(await hashKey(organiserKey)))!._id;
}
export const addPlace = mutation({ args: { organiserKey: key, place: v.any() }, handler: (ctx, a) => run(() => svc.addPlace(convexStore(ctx.db), a)) });
export const lockPlan = mutation({
  args: { organiserKey: key, optionId: v.string() },
  handler: (ctx, a) => run(() => svc.lockPlan(convexStore(ctx.db), a)),
});
export const deletePlan = mutation({ args: { organiserKey: key }, handler: (ctx, a) => run(() => svc.deletePlan(convexStore(ctx.db), a)) });
export const purgeExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const n = await svc.purgeExpired(convexStore(ctx.db));
    // A full batch means there may be more: run again right away instead of waiting an hour (SECURITY-REVIEW m9).
    if (n >= svc.PURGE_BATCH) await ctx.scheduler.runAfter(0, makeFunctionReference<"mutation">("plans:purgeExpired"), {});
    return n;
  },
});
