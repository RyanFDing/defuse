// @vitest-environment edge-runtime
// TEMPORARY review test (SECURITY-REVIEW-2). Delete after running.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../convex/schema";
import { newKey } from "../src/core/keys";

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const keys = () => Array.from({ length: 16 }, newKey);
let n = 0;
const gmsg = (from: string, content: string, group: string) => ({ content, from_number: from, is_outbound: false, message_handle: "h" + ++n, group_id: group });
const pmsg = (from: string, content: string) => ({ content, from_number: from, is_outbound: false, message_handle: "h" + ++n });
const NOON = Date.parse("2026-12-01T20:00:00Z"); // noon Pacific

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOON); });
afterEach(() => vi.useRealTimers());
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);
const texts = (out: any[]) => out.map((a) => `${a.thread?.kind}:${a.thread?.id}: ${a.text ?? a.emoji}`);

describe("review2", () => {
  it("R1 relay: plan size frozen at speakers seen; organiser + 1 answer posts to a group of 4", async () => {
    const t = convexTest(schema, modules);
    const W = (b: object) => t.mutation(anyApi.agent.handleWebhook, { body: b, keys: keys() });
    const G = "grp-r1", A = "+15105550001", B = "+15105550002", C = "+15105550003", D = "+15105550004";
    await W(gmsg(A, "defuse plan dinner friday", G));
    for (const x of [B, C, D]) await W(gmsg(x, "hi all", G));
    const plans = await t.run((ctx) => ctx.db.query("plans").collect());
    console.log("R1 size", plans[0].settings.size);
    advance(5 * 60_000);
    await t.mutation(anyApi.agent.tick, { keys: keys() });
    console.log("R1 B", texts(await W(pmsg(B, "up to $10, no dairy"))));
    console.log("R1 A", texts(await W(pmsg(A, "no limit"))));
    console.log("R1 A status", texts(await W(pmsg(A, "status"))));
    const go = await W(gmsg(A, "go", G));
    console.log("R1 go", texts(go));
    const st = await t.run((ctx) => ctx.db.query("agentState").collect());
    const p = (st[0].state as any).plans[0];
    console.log("R1 members", p.members.length, "status", p.status);
    // R2: plaintext keys in agentState open answers
    const keyB = p.memberKeys[B];
    console.log("R2 keyB", keyB, "groupKey", p.groupKey, "organiserKey", p.organiserKey);
    console.log("R2 entry via stored key", JSON.stringify(await t.query(anyApi.plans.myEntry, { memberKey: keyB })));
    // R3: forged private webhook from B's number rewrites B's entry
    await W(pmsg(B, "free only"));
    console.log("R3 B after forged", JSON.stringify(await t.query(anyApi.plans.myEntry, { memberKey: keyB })));
    // Stop: what remains about B in agentState
    await W(pmsg(B, "stop"));
    const st2 = JSON.stringify((await t.run((ctx) => ctx.db.query("agentState").collect()))[0]);
    console.log("R5 B occurrences after stop", st2.split(B).length - 1);
  });

  it("R4 forged webhook: strangers get texted; agentState growth", async () => {
    const t = convexTest(schema, modules);
    const W = (b: object) => t.mutation(anyApi.agent.handleWebhook, { body: b, keys: keys() });
    let total = 0;
    for (let g = 0; g < 3; g++) {
      const G = "evil-" + g;
      for (let i = 0; i < 12; i++) await W(gmsg(`+1999555${g}${String(i).padStart(3, "0")}`, "yo", G));
      await W(gmsg(`+1999555${g}000`, "defuse plan dinner", G));
    }
    advance(3 * 60_000);
    const out = await t.mutation(anyApi.agent.tick, { keys: keys() });
    total = new Set(out.filter((a: any) => a.thread.kind === "private").map((a: any) => a.thread.id)).size;
    console.log("R4 strangers privately texted from 39 forged webhooks:", total, "sample:", texts(out)[0]);
    // growth: 60 plans of 6 members, each answered and cancelled
    for (let g = 0; g < 60; g++) {
      const G = "grow-" + g, mem = Array.from({ length: 6 }, (_, i) => `+1510${String(g).padStart(3, "0")}${String(i).padStart(4, "0")}`);
      await W(gmsg(mem[0], "defuse plan dinner", G));
      for (const m of mem.slice(1)) await W(gmsg(m, "hi", G));
      for (const m of mem) await W(pmsg(m, "up to $15 no dairy after 6"));
      await W(gmsg(mem[0], "cancel plan", G));
    }
    const row = (await t.run((ctx) => ctx.db.query("agentState").collect()))[0];
    const s = row.state as any;
    console.log("R4 bytes", JSON.stringify(row).length, "plans kept", s.plans.length, "lastInbound keys", Object.keys(s.lastInbound).length, "seen groups", Object.keys(row.seen as object).length, "backend plans", (await t.run((ctx) => ctx.db.query("plans").collect())).length);
  }, 300000);

  it("R6 webhook secret check and error shapes", async () => {
    const t = convexTest(schema, modules);
    process.env.SENDBLUE_WEBHOOK_SECRET = "x"; process.env.SENDBLUE_API_KEY_ID = "k";
    const r1 = await t.fetch("/relay/sendblue?secret=y", { method: "POST", body: "{}" });
    const r2 = await t.fetch("/relay/sendblue?secret=x", { method: "POST", body: "{}" });
    console.log("R6", r1.status, r2.status, "(a 1-char secret is accepted as configured)");
    delete process.env.SENDBLUE_WEBHOOK_SECRET; delete process.env.SENDBLUE_API_KEY_ID;
    const post = async (path: string, body: string) => { const r = await t.fetch(path, { method: "POST", headers: { "content-type": "text/plain" }, body }); return `${r.status} ${await r.text()}`; };
    console.log("R7 text/plain create", await post("/api/plans", JSON.stringify({ title: "Study", organiser_name: "Sam", size: 4 })));
    console.log("R7 bad settings", await post("/api/plans", JSON.stringify({ title: { a: 1 }, organiser_name: "Sam", size: 4 })));
    console.log("R7 days junk", await post("/api/plans", JSON.stringify({ title: "Study", organiser_name: "Sam", size: 4, days: ["x"] })));
    console.log("R7 status bad key", await post("/api/plans/status", JSON.stringify({ organiser_key: "short" })));
    console.log("R7 status wrong key", await post("/api/plans/status", JSON.stringify({ organiser_key: newKey() })));
    console.log("R7 lock array", await post("/api/plans/lock", JSON.stringify({ organiser_key: ["a"] })));
  });

  it("R8 myStatus flips when an update ran with unchanged places", async () => {
    const t = convexTest(schema, modules);
    const g = newKey(), o = newKey();
    const settings = { title: "Study", organiser_name: "Sam", size: 5, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 };
    await t.mutation(anyApi.plans.createPlan, { groupKey: g, organiserKey: o, settings });
    const k = [newKey(), newKey(), newKey(), newKey()];
    for (const x of k.slice(0, 3)) await t.mutation(anyApi.plans.saveEntry, { groupKey: g, memberKey: x, entry: { budget: 30 } });
    await t.mutation(anyApi.plans.showOptions, { organiserKey: o, confirmFew: true });
    const before = await t.query(anyApi.plans.groupView, { groupKey: g });
    advance(1000);
    const probe = newKey(); // a stranger with the group link
    await t.mutation(anyApi.plans.saveEntry, { groupKey: g, memberKey: probe, entry: {} });
    console.log("R8 probe counted before", JSON.stringify(await t.query(anyApi.plans.myStatus, { memberKey: probe })));
    advance(1000);
    await t.mutation(anyApi.plans.saveEntry, { groupKey: g, memberKey: k[0], entry: { budget: 20 } });
    await t.mutation(anyApi.plans.saveEntry, { groupKey: g, memberKey: k[1], entry: { budget: 20 } });
    advance(1000);
    console.log("R8 update", JSON.stringify(await t.mutation(anyApi.plans.showOptions, { organiserKey: o })));
    const after = await t.query(anyApi.plans.groupView, { groupKey: g });
    console.log("R8 round", before.round, after.round, "probe counted after", JSON.stringify(await t.query(anyApi.plans.myStatus, { memberKey: probe })));
  });
});
