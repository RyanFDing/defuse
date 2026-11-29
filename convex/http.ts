import { httpActionGeneric as httpAction, httpRouter, makeFunctionReference } from "convex/server";
import { KEY_RE, sha256Hex } from "../src/core/keys";
import { previewHtml } from "../src/core/preview";

// Relay webhook: POST /relay/sendblue?secret=<SENDBLUE_WEBHOOK_SECRET>. Off (404) unless the relay is configured.
// The relay's docs show no signing header, so a long random secret in the URL is the check (docs/IMESSAGE-RELAY-API.md).
const http = httpRouter();

/** Constant-time comparison, so response timing doesn't reveal how much of a guess was right. */
function sameSecret(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
http.route({
  path: "/relay/sendblue",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = process.env.SENDBLUE_WEBHOOK_SECRET;
    // A short secret is as good as none: require 24+ characters, or stay off (SECURITY-REVIEW-2 M4).
    if (!secret || secret.length < 24 || !process.env.SENDBLUE_API_KEY_ID) return new Response("not configured", { status: 404 });
    if (!sameSecret(new URL(req.url).searchParams.get("secret") ?? "", secret)) return new Response("forbidden", { status: 403 });
    // The relay can also send its own signing secret in an `sb-signing-secret` header (a plain value, not a signature).
    // When SENDBLUE_SIGNING_SECRET is set, that header must match too.
    const signing = process.env.SENDBLUE_SIGNING_SECRET;
    if (signing && !sameSecret(req.headers.get("sb-signing-secret") ?? "", signing)) return new Response("forbidden", { status: 403 });
    let body: unknown;
    try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
    // Answer the relay at once (it waits 45 s and retries on errors); the agent runs right after.
    await ctx.scheduler.runAfter(0, makeFunctionReference<"action">("agent:webhookAndSend"), { body });
    return new Response("ok", { status: 200 });
  }),
});
// Organiser API, for a Grok Bot "Defuse Organiser" (bots/6-organiser.md, defuse_api.py) or any script.
// It only ever acts with the organiser's key and only returns what the organiser page shows: never anyone's answers.
// Keys are made here, in an action, where randomness is real.
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  // JSON only: a cross-site form can't send application/json without a preflight (SECURITY-REVIEW-2 m7).
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return null;
  try { const b = await req.json(); return b && typeof b === "object" ? (b as Record<string, unknown>) : null; } catch { return null; }
}
const errorOf = (e: unknown) => ({ error: (e as { data?: string })?.data ?? "Something went wrong. Try again." });
/**
 * Per-IP limit for the organiser API (live review M2). The IP is hashed before it's counted, and counters are deleted
 * after two hours. Returns a 429 response when over, or null to go on.
 */
async function overLimit(ctx: { runMutation: (ref: never, args: never) => Promise<unknown> }, req: Request, route: string, perHour: number): Promise<Response | null> {
  // The last x-forwarded-for entry is the one the platform's own proxy added; earlier ones are whatever the client sent
  // (SECURITY-REVIEW-6 M3). Not yet confirmed on the live deployment: see docs/DECISIONS.md "Needs Ryan".
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean).at(-1) || "unknown";
  const ok = await ctx.runMutation(makeFunctionReference<"mutation">("plans:rateCheck") as never, { name: `ip:${route}:${await sha256Hex(ip)}`, windowMs: 3600000, limit: perHour } as never);
  return ok ? null : new Response(JSON.stringify({ error: "Too many requests from here. Try again in an hour." }), { status: 429, headers: { "content-type": "application/json", "retry-after": "3600" } });
}

const site = () => (process.env.SITE_URL ?? "https://www.rding.dev/defuse/").replace(/\/?$/, "/");

// The group link people paste into a chat: /p/<groupKey> serves this plan's preview tags, then opens the plan page.
http.route({
  pathPrefix: "/p/",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const groupKey = new URL(req.url).pathname.slice(3);
    if (!KEY_RE.test(groupKey)) return new Response("not found", { status: 404 });
    const plan = await ctx.runQuery(makeFunctionReference<"query">("plans:preview"), { groupKey }).catch(() => null);
    return new Response(previewHtml(site(), groupKey, plan), {
      headers: {
        "content-type": "text/html; charset=utf-8", "cache-control": "private, max-age=300", "referrer-policy": "no-referrer", "x-robots-tag": "noindex",
        "strict-transport-security": "max-age=31536000", "x-content-type-options": "nosniff", "x-frame-options": "DENY", // live review L5
      },
    });
  }),
});

http.route({
  path: "/api/plans",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const limited = await overLimit(ctx as never, req, "/api/plans".slice(5), 20);
    if (limited) return limited;
    const b = await readJson(req);
    if (!b) return json({ error: "Send JSON." }, 400);
    const { newKey } = await import("../src/core/keys");
    const { pacific } = await import("../src/core/time");
    const day = (offset: number) => pacific(Date.now() + offset * 86400000).date;
    const settings = {
      title: b.title, organiser_name: b.organiser_name, size: b.size,
      days: Array.isArray(b.days) && b.days.length ? b.days : [day(0), day(1), day(2)],
      from_hour: b.from_hour ?? 10, to_hour: b.to_hour ?? 22, session_hours: b.session_hours ?? 2,
    };
    const groupKey = newKey(), organiserKey = newKey();
    try {
      await ctx.runMutation(makeFunctionReference<"mutation">("plans:createPlan"), { groupKey, organiserKey, settings });
    } catch (e) {
      return json(errorOf(e), 400);
    }
    return json({ group_link: `${site()}#/g/${groupKey}`, organiser_link: `${site()}#/o/${groupKey}.${organiserKey}`, organiser_key: organiserKey });
  }),
});

http.route({
  path: "/api/plans/status",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const limited = await overLimit(ctx as never, req, "/api/plans/status".slice(5), 300);
    if (limited) return limited;
    const b = await readJson(req);
    try {
      const v = await ctx.runQuery(makeFunctionReference<"query">("plans:organiserView"), { organiserKey: String(b?.organiser_key ?? "") });
      if (!v) return json({ error: "This plan has ended or the key is wrong." }, 404);
      return json({ title: v.title, size: v.size, answered: v.answered, status: v.status, can_update: v.can_update,
        when: v.window_label, places: v.options.map((o: { name: string; address: string; price_label: string }, i: number) => ({ n: i + 1, name: o.name, address: o.address, price: o.price_label, votes: v.votes[(o as { id: string } & typeof o).id] ?? 0 })),
        final: v.final?.option ? { name: v.final.option.name, when: v.final.window_label } : null });
    } catch (e) { return json(errorOf(e), 400); }
  }),
});

http.route({
  path: "/api/plans/show",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const limited = await overLimit(ctx as never, req, "/api/plans/show".slice(5), 300);
    if (limited) return limited;
    const b = await readJson(req);
    try {
      return json(await ctx.runMutation(makeFunctionReference<"mutation">("plans:showOptions"), { organiserKey: String(b?.organiser_key ?? ""), confirmFew: b?.confirm_few === true }));
    } catch (e) { return json(errorOf(e), 400); }
  }),
});

http.route({
  path: "/api/plans/lock",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const limited = await overLimit(ctx as never, req, "/api/plans/lock".slice(5), 300);
    if (limited) return limited;
    const b = await readJson(req);
    const organiserKey = String(b?.organiser_key ?? "");
    try {
      const v = await ctx.runQuery(makeFunctionReference<"query">("plans:organiserView"), { organiserKey });
      if (!v) return json({ error: "This plan has ended or the key is wrong." }, 404);
      const pick = Number(b?.place);
      const option = v.options[pick - 1];
      if (!v.options.length) return json({ error: "There are no places to lock yet. Show the places first." }, 400); // live review L4
      if (!option) return json({ error: `Pick a place number from 1 to ${v.options.length}.` }, 400);
      await ctx.runMutation(makeFunctionReference<"mutation">("plans:lockPlan"), { organiserKey, optionId: option.id });
      return json({ ok: true, place: option.name, when: v.window_label, group_link: null });
    } catch (e) { return json(errorOf(e), 400); }
  }),
});

export default http;
