// Public API. Every function takes the caller's own key; src/core/service.ts finds rows by the key's hash.
// No function returns another person's entry, and the group key can only read the published plan.
import { internalMutationGeneric as internalMutation, mutationGeneric as mutation, queryGeneric as query } from "convex/server";
import { ConvexError, v } from "convex/values";
import * as svc from "../src/core/service";
import { convexStore } from "./store";

const key = v.string();

// Convex hides plain error messages from clients in production; ConvexError carries the user-facing text.
async function run<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (e instanceof ConvexError) throw e;
    throw new ConvexError(e instanceof Error ? e.message : "Something went wrong.");
  }
}

export const createPlan = mutation({
  args: { groupKey: key, organiserKey: key, settings: v.any() },
  handler: (ctx, a) => run(() => svc.createPlan(convexStore(ctx.db), a)),
});
export const groupView = query({ args: { groupKey: key }, handler: (ctx, a) => run(() => svc.groupView(convexStore(ctx.db), a)) });
export const organiserView = query({ args: { organiserKey: key }, handler: (ctx, a) => run(() => svc.organiserView(convexStore(ctx.db), a)) });
export const myEntry = query({ args: { memberKey: key }, handler: (ctx, a) => run(() => svc.myEntry(convexStore(ctx.db), a)) });
export const saveEntry = mutation({
  args: { groupKey: key, memberKey: key, entry: v.any() },
  handler: (ctx, a) => run(() => svc.saveEntry(convexStore(ctx.db), a)),
});
export const deleteEntry = mutation({ args: { memberKey: key }, handler: (ctx, a) => run(() => svc.deleteEntry(convexStore(ctx.db), a)) });
export const vote = mutation({
  args: { groupKey: key, memberKey: key, optionId: v.string() },
  handler: (ctx, a) => run(() => svc.vote(convexStore(ctx.db), a)),
});
export const showOptions = mutation({
  args: { organiserKey: key, confirmFew: v.optional(v.boolean()) },
  handler: (ctx, a) => run(() => svc.showOptions(convexStore(ctx.db), a)),
});
export const addPlace = mutation({ args: { organiserKey: key, place: v.any() }, handler: (ctx, a) => run(() => svc.addPlace(convexStore(ctx.db), a)) });
export const lockPlan = mutation({
  args: { organiserKey: key, optionId: v.string() },
  handler: (ctx, a) => run(() => svc.lockPlan(convexStore(ctx.db), a)),
});
export const deletePlan = mutation({ args: { organiserKey: key }, handler: (ctx, a) => run(() => svc.deletePlan(convexStore(ctx.db), a)) });
export const purgeExpired = internalMutation({ args: {}, handler: (ctx) => run(() => svc.purgeExpired(convexStore(ctx.db))) });
