import { httpActionGeneric as httpAction, httpRouter, makeFunctionReference } from "convex/server";

// Relay webhook: POST /relay/sendblue?secret=<SENDBLUE_WEBHOOK_SECRET>. Off (404) unless the relay is configured.
// The relay's docs show no signing header, so a long random secret in the URL is the check (docs/IMESSAGE-RELAY-API.md).
const http = httpRouter();
http.route({
  path: "/relay/sendblue",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const secret = process.env.SENDBLUE_WEBHOOK_SECRET;
    if (!secret || !process.env.SENDBLUE_API_KEY_ID) return new Response("not configured", { status: 404 });
    if (new URL(req.url).searchParams.get("secret") !== secret) return new Response("forbidden", { status: 403 });
    let body: unknown;
    try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
    // Answer the relay at once (it waits 45 s and retries on errors); the agent runs right after.
    await ctx.scheduler.runAfter(0, makeFunctionReference<"action">("agent:webhookAndSend"), { body });
    return new Response("ok", { status: 200 });
  }),
});
export default http;
