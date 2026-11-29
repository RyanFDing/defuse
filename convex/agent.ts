// The group-chat agent on Convex, for the relay transport (src/agent/transports/sendblue.ts).
// Mutations run the agent against the same database as the web product; actions do the network sends.
// Keys are made in the action (real randomness) and passed in, so mutations never make a key.
import { internalActionGeneric as internalAction, internalMutationGeneric as internalMutation, internalQueryGeneric as internalQuery, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { Agent, newAgentState, type AgentState } from "../src/agent/agent";
import type { SentRef } from "../src/agent/transports/reactions";
import { parseWebhook, rememberSent, sendAll, shapeOf, type SeenMembers, type SendFailure } from "../src/agent/transports/sendblue";
import type { Action } from "../src/agent/types";
import { newKey } from "../src/core/keys";
import { convexStore } from "./store";

import type { GenericDataModel, GenericMutationCtx } from "convex/server";
type Ctx = GenericMutationCtx<GenericDataModel>;

async function load(ctx: Ctx) {
  const row = await ctx.db.query("agentState").withIndex("by_key", (q: any) => q.eq("key", "main")).unique();
  return {
    row, state: (row?.state as unknown as AgentState) ?? newAgentState(), seen: (row?.seen as unknown as SeenMembers) ?? {}, handled: (row?.handled as unknown as string[]) ?? [],
    sent: (row?.sent as unknown as SentRef[]) ?? [], // recent option bubbles, for tapbacks that arrive as quoted text
  };
}

async function save(ctx: Ctx, rowId: unknown, state: AgentState, seen: SeenMembers, handled: string[], sent: SentRef[] = []) {
  const doc = { key: "main", state, seen, handled: handled.slice(-500), sent };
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
    const { row, state, seen, handled, sent } = await load(ctx);
    // Field names and types only, never values: for checking the relay's unconfirmed fields on the first live send.
    if (process.env.SENDBLUE_LOG_SHAPE === "1") console.log("[webhook shape]", shapeOf(a.body, process.env.SENDBLUE_FROM_NUMBER ?? ""));
    const msg = parseWebhook(a.body, seen, names(), sent, process.env.SENDBLUE_FROM_NUMBER ?? "");
    if (!msg || handled.includes(msg.id)) return []; // the relay retries; each message is handled once
    const agent = agentWith(ctx, state, [...a.keys]);
    const out = await agent.handle(msg);
    await save(ctx, row?._id, agent.state, seen, [...handled, msg.id], rememberSent(out, sent));
    return out;
  },
});

export const tick = internalMutation({
  args: { keys: v.array(v.string()) },
  handler: async (ctx, a): Promise<Action[]> => {
    const { row, state, seen, handled, sent } = await load(ctx);
    if (!row) return [];
    const agent = agentWith(ctx, state, [...a.keys]);
    const out = await agent.tick();
    await save(ctx, row._id, agent.state, seen, handled, rememberSent(out, sent));
    return out;
  },
});

export function relayConfig() {
  const { SENDBLUE_API_KEY_ID: apiKeyId, SENDBLUE_API_SECRET: apiSecret, SENDBLUE_FROM_NUMBER: fromNumber, AGENT_KEY_SECRET: keySecret } = process.env;
  // The agent stays off unless keys can be derived from a long secret, so its stored state never holds keys.
  return apiKeyId && apiSecret && fromNumber && keySecret && keySecret.length >= 32 ? { apiKeyId, apiSecret, fromNumber } : null;
}

const freshKeys = () => Array.from({ length: 16 }, newKey);
/** Logs a failed relay send without its text or number; 400 with LINE_*_LIMIT_REACHED means over the line's sending caps. */
const logFail = (f: SendFailure) => console.warn(`[send failed] ${f.kind} ${f.thread}: ${f.http || "no response"} ${f.key}`);

/** Whether the agent has anything a tick could do: held texts, or a plan still collecting or voting. */
export const hasWork = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("agentState").withIndex("by_key", (q: any) => q.eq("key", "main")).unique();
    const st = row?.state as unknown as AgentState | undefined;
    return !!st && (st.outbox.length > 0 || st.plans.some((p) => p.status === "collecting" || p.status === "voting"));
  },
});

/**
 * Queues the next tick a minute ahead unless one is already queued. The queued tick's id is kept on the agent's state row,
 * so this reads one scheduled-function row, not the whole table, and two callers can't both queue (SECURITY-REVIEW-6 M4).
 */
export const queueTick = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { row, state, seen, handled, sent } = await load(ctx);
    if (!row) return false;
    const queued = state.tickId ? await ctx.db.system.get(state.tickId as never) : null;
    if (queued && (queued as any).state?.kind === "pending") return false;
    state.tickId = String(await ctx.scheduler.runAfter(60_000, makeFunctionReference<"action">("agent:tickAndSend"), {}));
    await save(ctx, row._id, state, seen, handled, sent);
    return true;
  },
});

/**
 * The cron runs this hourly (convex/crons.ts), which costs almost nothing while no relay is set up (live review L6).
 * With a relay on and work waiting, each tick queues the next one a minute later, so held texts, updates on the hour
 * and vote closing still happen on time.
 */
async function keepTicking(ctx: any) {
  if (!(await ctx.runQuery(makeFunctionReference<"query">("agent:hasWork"), {}))) return;
  await ctx.runMutation(makeFunctionReference<"mutation">("agent:queueTick"), {});
}

export const tickAndSend = internalAction({
  args: {},
  handler: async (ctx) => {
    const cfg = relayConfig();
    if (!cfg) return 0;
    try {
      const out: Action[] = await ctx.runMutation(makeFunctionReference<"mutation">("agent:tick") as never, { keys: freshKeys() } as never);
      return await sendAll(out, cfg, fetch, logFail);
    } finally {
      await keepTicking(ctx); // even after an error, so the minute-by-minute chain doesn't stall (SECURITY-REVIEW-6 m4)
    }
  },
});

export const webhookAndSend = internalAction({
  args: { body: v.any() },
  handler: async (ctx, a) => {
    const cfg = relayConfig();
    if (!cfg) return 0;
    try {
      const out: Action[] = await ctx.runMutation(makeFunctionReference<"mutation">("agent:handleWebhook") as never, { body: a.body, keys: freshKeys() } as never);
      return await sendAll(out, cfg, fetch, logFail);
    } finally {
      await keepTicking(ctx);
    }
  },
});
