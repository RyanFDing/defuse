// The relay path on Convex (lane D2): a group webhook with `participants`, option bubbles recorded in agentState.sent,
// and a tapback that arrives as quoted text counted as a vote through the real webhook mutation.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../convex/schema";
import { newKey } from "../src/core/keys";

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const LINE = "+15100000000";
const P = ["+15105550001", "+15105550002", "+15105550003", "+15105550004"];

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-01T20:00:00Z")); }); // noon in Berkeley
afterEach(() => vi.useRealTimers());

describe("relay webhook on Convex", () => {
  it("texts every listed participant once, remembers option bubbles, and counts a quoted tapback as a vote", async () => {
    const t = convexTest(schema, modules);
    const keys = () => Array.from({ length: 16 }, newKey);
    let n = 0;
    const hook = (from: string, content: string, group = "grp-1") =>
      t.mutation(anyApi.agent.handleWebhook, { body: { content, from_number: from, to_number: LINE, sendblue_number: LINE, is_outbound: false, message_handle: `h${++n}`, group_id: group, participants: group ? [...P, LINE] : undefined }, keys: keys() });
    await hook(P[0], "defuse plan dinner friday");
    vi.advanceTimersByTime(2 * 60_000);
    const queued = await t.mutation(anyApi.agent.tick, { keys: keys() });
    const privates = queued.filter((a: any) => a.type === "text" && a.thread.kind === "private").map((a: any) => a.thread.id);
    expect([...new Set(privates)].sort()).toEqual([...P].sort()); // everyone in `participants`, not the line, not only the speaker
    expect(privates).not.toContain(LINE);
    for (const p of P) await hook(p, "up to $25, anything, any time", "");
    vi.advanceTimersByTime(10 * 60_000);
    const shown = [...(await hook(P[0], "defuse go anyway")), ...(await t.mutation(anyApi.agent.tick, { keys: keys() }))];
    const option = shown.find((a: any) => a.type === "text" && a.ref);
    expect(option).toBeTruthy();
    const row = (await t.run((ctx) => ctx.db.query("agentState").collect()))[0] as any;
    expect(row.sent.some((s: any) => s.ref === option.ref)).toBe(true);
    await hook(P[1], `Liked “${option.text.slice(0, 30)}…”`);
    const votes = await t.run((ctx) => ctx.db.query("votes").collect());
    expect(votes).toHaveLength(1); // the same votes table the web page counts
    await hook(P[2], `Removed a like from “${option.text.slice(0, 30)}…”`); // taking a tapback off changes nothing
    expect(await t.run((ctx) => ctx.db.query("votes").collect())).toHaveLength(1);
  });
});
