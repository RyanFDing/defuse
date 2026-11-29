// The group-chat agent on Convex, for the relay transport (src/agent/transports/sendblue.ts).
// Mutations run the agent against the same database as the web product; actions do the network sends.
// Keys are made in the action (real randomness) and passed in, so mutations never make a key.
import { internalActionGeneric as internalAction, internalMutationGeneric as internalMutation, internalQueryGeneric as internalQuery, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { Agent, newAgentState, type AgentState } from "../src/agent/agent";
import { parseWebhook, sendAll, type SeenMembers } from "../src/agent/transports/sendblue";
import type { Action } from "../src/agent/types";
import { newKey } from "../src/core/keys";
import { convexStore } from "./store";

import type { GenericDataModel, GenericMutationCtx } from "convex/server";
type Ctx = GenericMutationCtx<GenericDataModel>;

async function load(ctx: Ctx) {
  const row = await ctx.db.query("agentState").withIndex("by_key", (q: any) => q.eq("key", "main")).unique();
  return { row, state: (row?.state as unknown as AgentState) ?? newAgentState(), seen: (row?.seen as unknown as SeenMembers) ?? {}, handled: (row?.handled as unknown as string[]) ?? [] };
}

async function save(ctx: Ctx, rowId: unknown, state: AgentState, seen: SeenMembers, handled: string[]) {
  const doc = { key: "main", state, seen, handled: handled.slice(-500) };
  if (rowId) await ctx.db.replace(rowId as never, doc as never);
  else await ctx.db.insert("agentState", doc as never);
}

function agentWith(ctx: Ctx, state: AgentState, keys: string[]) {
  return new Agent({
    store: convexStore(ctx.db), now: () => Date.now(), tapbacks: true,
    keySecret: process.env.AGENT_KEY_SECRET, // keys are derived, never stored in agentState (SECURITY-REVIEW-2 M2)
    newKey: () => { const k = keys.shift(); if (!k) throw new Error("out of keys"); return k; },
    siteUrl: process.env.SITE_URL ?? "https://www.rding.dev/defuse/",
  }, state);
}

const names = (): Record<string, string> => { try { return JSON.parse(process.env.AGENT_NAMES ?? "{}"); } catch { return {}; } };

export const handleWebhook = internalMutation({
  args: { body: v.any(), keys: v.array(v.string()) },
  handler: async (ctx, a): Promise<Action[]> => {
    const { row, state, seen, handled } = await load(ctx);
    const msg = parseWebhook(a.body, seen, names());
    if (!msg || handled.includes(msg.id)) return []; // the relay retries; each message is handled once
    const agent = agentWith(ctx, state, [...a.keys]);
    const out = await agent.handle(msg);
    await save(ctx, row?._id, agent.state, seen, [...handled, msg.id]);
    return out;
  },
});

export const tick = internalMutation({
  args: { keys: v.array(v.string()) },
  handler: async (ctx, a): Promise<Action[]> => {
    const { row, state, seen, handled } = await load(ctx);
    if (!row) return [];
    const agent = agentWith(ctx, state, [...a.keys]);
    const out = await agent.tick();
    await save(ctx, row._id, agent.state, seen, handled);
    return out;
  },
});

export function relayConfig() {
  const { SENDBLUE_API_KEY_ID: apiKeyId, SENDBLUE_API_SECRET: apiSecret, SENDBLUE_FROM_NUMBER: fromNumber, AGENT_KEY_SECRET: keySecret } = process.env;
  // The agent stays off unless keys can be derived from a long secret, so its stored state never holds keys.
  return apiKeyId && apiSecret && fromNumber && keySecret && keySecret.length >= 32 ? { apiKeyId, apiSecret, fromNumber } : null;
}

const freshKeys = () => Array.from({ length: 16 }, newKey);

/** Whether the agent has anything a tick could do: held texts, or a plan still collecting or voting. */
export const hasWork = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("agentState").withIndex("by_key", (q: any) => q.eq("key", "main")).unique();
    const st = row?.state as unknown as AgentState | undefined;
    return !!st && (st.outbox.length > 0 || st.plans.some((p) => p.status === "collecting" || p.status === "voting"));
  },
});

/** Whether a tick is already queued, so webhooks and ticks never start a second chain. */
export const tickQueued = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.system.query("_scheduled_functions").collect()).some((f: any) => String(f.name).includes("tickAndSend") && f.state?.kind === "pending"),
});

/**
 * The cron runs this hourly (convex/crons.ts), which costs almost nothing while no relay is set up (live review L6).
 * With a relay on and work waiting, each tick queues the next one a minute later, so held texts, updates on the hour
 * and vote closing still happen on time.
 */
async function keepTicking(ctx: any) {
  if (!(await ctx.runQuery(makeFunctionReference<"query">("agent:hasWork"), {}))) return;
  if (await ctx.runQuery(makeFunctionReference<"query">("agent:tickQueued"), {})) return;
  await ctx.scheduler.runAfter(60_000, makeFunctionReference<"action">("agent:tickAndSend"), {});
}

export const tickAndSend = internalAction({
  args: {},
  handler: async (ctx) => {
    const cfg = relayConfig();
    if (!cfg) return 0;
    const out: Action[] = await ctx.runMutation(makeFunctionReference<"mutation">("agent:tick") as never, { keys: freshKeys() } as never);
    const sent = await sendAll(out, cfg);
    await keepTicking(ctx);
    return sent;
  },
});

export const webhookAndSend = internalAction({
  args: { body: v.any() },
  handler: async (ctx, a) => {
    const cfg = relayConfig();
    if (!cfg) return 0;
    const out: Action[] = await ctx.runMutation(makeFunctionReference<"mutation">("agent:handleWebhook") as never, { body: a.body, keys: freshKeys() } as never);
    const sent = await sendAll(out, cfg);
    await keepTicking(ctx);
    return sent;
  },
});
