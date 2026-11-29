// A stand-in Convex deployment for browser tests: runs src/core/service.ts on src/core/memoryStore.ts in this Node process
// and speaks just enough of the Convex sync WebSocket protocol (convex/browser 1.49, see
// node_modules/convex/dist/esm/browser/sync/) for ConvexClient's query, mutation and onUpdate to work.
// It mirrors convex/plans.ts: the same public functions and argument validators, UserError text sent back as
// ConvexError data, and any other error turned into "Something went wrong. Try again." (and recorded, so tests fail on it).
//
// Protocol pieces implemented:
//   client Connect                    -> remembered; the client resets its query-set version to 0 on every connect
//   client ModifyQuerySet (Add/Remove)-> Transition from the connection's current version to {querySet: newVersion, ts: now}
//                                        with QueryUpdated / QueryFailed / QueryRemoved for the changed queries
//   client Mutation                   -> MutationResponse (success: result + ts, or failure: message + errorData), then a
//                                        Transition to that ts on every open connection, re-running all subscribed queries
//                                        (only changed results are sent, like the real server); the client resolves the
//                                        mutation only once it has seen a Transition at or past the mutation's ts
//   scheduler                         -> showOptions' runAt(updateAt, publishScheduled) is kept as a job on the mock's clock
//                                        (real time + an offset the test moves with advanceClock); when due it runs, ts moves
//                                        on, and every connection gets a Transition, like any committed mutation
//   server Ping                       -> sent every 15 s so the client's 60 s server-inactivity reconnect never fires
// Not implemented (the site doesn't use them): Authenticate/AuthError, Action/ActionResponse, TransitionChunk, journals,
// paginated queries, FatalError. Any unknown client message is recorded in `problems`.
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { convexToJson, jsonToConvex } from "convex/values";

const require = createRequire(import.meta.url);
const repo = resolve(import.meta.dirname, "..", "..");

/** Bundles the pure backend (service.ts + memoryStore.ts, with its JSON import) into one .mjs and imports it. */
export async function loadCore() {
  const esbuild = require("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "defuse-core-"));
  const out = join(dir, "core.mjs");
  await esbuild.build({
    stdin: {
      contents: `export * as svc from "./src/core/service"; export { memoryStore, emptyTables } from "./src/core/memoryStore"; export { UserError } from "./src/core/errors"; export { hashKey } from "./src/core/keys"; export { FAMILIES } from "./src/core/lexicon";`,
      resolveDir: repo, loader: "ts",
    },
    bundle: true, format: "esm", platform: "node", target: "node20", outfile: out, logLevel: "error",
  });
  try { return await import(pathToFileURL(out).href); } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Argument validators, copied from convex/plans.ts: s = v.string(), b = v.boolean(), any = v.any(); "?" = v.optional.
const ARGS = {
  groupView: { groupKey: "s" }, preview: { groupKey: "s" }, organiserView: { organiserKey: "s" }, myStatus: { memberKey: "s" }, myEntry: { memberKey: "s" },
  createPlan: { groupKey: "s", organiserKey: "s", settings: "any" },
  saveEntry: { groupKey: "s", memberKey: "s", entry: "any", voteOnly: "b?" },
  deleteEntry: { memberKey: "s" }, vote: { groupKey: "s", memberKey: "s", optionId: "s" },
  showOptions: { organiserKey: "s", confirmFew: "b?" }, addPlace: { organiserKey: "s", place: "any" },
  lockPlan: { organiserKey: "s", optionId: "s" }, deletePlan: { organiserKey: "s" },
};
const QUERIES = new Set(["groupView", "preview", "organiserView", "myStatus", "myEntry"]);

function validate(name, args) {
  const spec = ARGS[name];
  if (typeof args !== "object" || args === null || Array.isArray(args)) return `ArgumentValidationError: args must be an object`;
  for (const k of Object.keys(args)) if (!(k in spec)) return `ArgumentValidationError: Object contains extra field \`${k}\` that is not in the validator.`;
  for (const [k, t] of Object.entries(spec)) {
    const v = args[k], optional = t.endsWith("?"), base = t.replace("?", "");
    if (v === undefined) { if (!optional && base !== "any") return `ArgumentValidationError: Object is missing the required field \`${k}\`.`; continue; }
    if (base === "s" && typeof v !== "string") return `ArgumentValidationError: Value does not match validator. Path: .${k}`;
    if (base === "b" && typeof v !== "boolean") return `ArgumentValidationError: Value does not match validator. Path: .${k}`;
  }
  return null;
}

const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b.toString("base64"); };

/**
 * Starts a mock deployment. Call `attach(context)` on each Playwright BrowserContext before opening pages.
 * `problems` collects anything the mock couldn't handle or any internal (non-UserError) backend error.
 */
export async function startMockConvex({ log = () => {} } = {}) {
  const core = await loadCore();
  const { svc, memoryStore, emptyTables, UserError, hashKey } = core;
  const tables = emptyTables();
  // The deployment's clock: the real clock (so next week's days validate) plus an offset the test can move forward.
  const clock = { offset: 0 };
  const now = () => Date.now() + clock.offset;
  const store = memoryStore(tables, () => {}, now);
  const problems = [];
  const stats = { connections: 0, mutations: 0, queries: 0, transitions: 0, failedMutations: 0, httpRequests: [], scheduled: [], scheduledRuns: [], views: [] };
  // views: every result sent for plans:groupView / plans:preview, as { name, args, json, at }.
  const jobs = new Set(); // scheduled publishScheduled runs: { at, planId, timer }
  const conns = new Set();
  let ts = 1n; // the deployment's commit timestamp; each successful mutation moves it on by one
  let chain = Promise.resolve(); // every message is handled in order, one at a time, like serialized transactions
  const serial = (f) => (chain = chain.then(f).catch((e) => { problems.push("mock crashed: " + (e?.stack ?? e)); }));

  // Mirrors run() in convex/plans.ts.
  async function call(name, args) {
    const bad = validate(name, args);
    if (bad) return { ok: false, message: `[Request ID: mock] Server Error\n${bad}` };
    const f = svc[name];
    try {
      let value = await f(store, args);
      if (name === "showOptions" && value?.ok && value.scheduled && value.updateAt) schedulePublish(args.organiserKey, value.updateAt);
      if (value === undefined) value = null; // a function that returns nothing sends null
      return { ok: true, value };
    } catch (e) {
      if (!(e instanceof UserError)) problems.push(`internal error in plans:${name}: ${e?.stack ?? e}`);
      const data = e instanceof UserError ? e.message : "Something went wrong. Try again.";
      return { ok: false, message: `[Request ID: mock] Server Error\nUncaught ConvexError: ${data}`, data };
    }
  }

  // ctx.scheduler.runAt(updateAt, plans:publishScheduled) in convex/plans.ts. A job runs when the deployment's clock
  // reaches `at`: on a real-time timer, or at once when advanceClock() moves the clock past it.
  async function schedulePublish(organiserKey, at) {
    const planId = (await store.planByOrganiser(await hashKey(organiserKey)))._id;
    const job = { at, planId, timer: null };
    jobs.add(job);
    stats.scheduled.push({ at, planId });
    job.timer = setTimeout(() => serial(runDue), Math.max(0, at - now()));
    job.timer.unref();
  }
  async function runDue() {
    for (const job of [...jobs]) {
      if (job.at > now()) continue;
      jobs.delete(job);
      clearTimeout(job.timer);
      const published = await svc.publishScheduled(store, { planId: job.planId });
      stats.scheduledRuns.push({ at: job.at, ranAt: now(), published });
      log(`scheduled plans:publishScheduled -> ${published}`);
      ts += 1n; // a scheduled mutation commits like any other, and every subscriber gets the new results
      for (const c of conns) await c.refresh();
    }
  }

  const fnName = (udfPath) => {
    const m = /^plans(?:\.js)?:(\w+)$/.exec(udfPath ?? "");
    return m && m[1] in ARGS ? m[1] : null;
  };

  async function runQuery(q) {
    stats.queries++;
    const name = fnName(q.udfPath);
    if (!name || !QUERIES.has(name)) return { ok: false, message: `Could not find public function for '${q.udfPath}'` };
    const r = await call(name, q.args);
    if (r.ok && (name === "groupView" || name === "preview")) stats.views.push({ name, json: JSON.stringify(convexToJson(r.value)), at: Date.now() });
    return r;
  }

  function connection(ws) {
    stats.connections++;
    const queries = new Map(); // queryId -> { udfPath, args, last }
    let version = { querySet: 0, ts: 0n, identity: 0 };
    const send = (m) => ws.send(JSON.stringify(m));
    const modOf = async (queryId, q) => {
      const r = await runQuery(q);
      const json = r.ok ? JSON.stringify(convexToJson(r.value)) : JSON.stringify(["err", r.message, r.data]);
      if (json === q.last) return null;
      q.last = json;
      return r.ok
        ? { type: "QueryUpdated", queryId, value: convexToJson(r.value), logLines: [] }
        : { type: "QueryFailed", queryId, errorMessage: r.message, errorData: r.data === undefined ? undefined : convexToJson(r.data), logLines: [] };
    };
    const transition = (modifications, querySet = version.querySet) => {
      const end = { querySet, ts, identity: version.identity };
      send({ type: "Transition", startVersion: { ...version, ts: u64(version.ts) }, endVersion: { ...end, ts: u64(end.ts) }, modifications });
      version = end;
      stats.transitions++;
    };
    const c = {
      // Re-runs every subscribed query and moves this client to the current ts.
      async refresh() {
        if (ws.closed) return;
        const mods = [];
        for (const [id, q] of queries) { const m = await modOf(id, q); if (m) mods.push(m); }
        transition(mods);
      },
    };
    conns.add(c);
    const ping = setInterval(() => { if (!ws.closed) send({ type: "Ping" }); }, 15000);
    ping.unref();
    ws.onClose(() => { ws.closed = true; clearInterval(ping); conns.delete(c); });

    ws.onMessage((raw) => serial(async () => {
      const m = JSON.parse(String(raw));
      switch (m.type) {
        case "Connect":
          // A (re)connect starts a fresh RemoteQuerySet on the client: version 0, no queries.
          queries.clear();
          version = { querySet: 0, ts: 0n, identity: 0 };
          return;
        case "ModifyQuerySet": {
          if (m.baseVersion !== version.querySet) { problems.push(`ModifyQuerySet base ${m.baseVersion} != ${version.querySet}`); return; }
          const mods = [];
          for (const mod of m.modifications) {
            if (mod.type === "Add") {
              const q = { udfPath: mod.udfPath, args: jsonToConvex(mod.args[0] ?? {}), last: undefined };
              queries.set(mod.queryId, q);
              mods.push(await modOf(mod.queryId, q));
            } else if (mod.type === "Remove") {
              queries.delete(mod.queryId);
              mods.push({ type: "QueryRemoved", queryId: mod.queryId });
            } else problems.push("unknown query-set modification " + mod.type);
          }
          transition(mods, m.newVersion);
          return;
        }
        case "Mutation": {
          stats.mutations++;
          const name = fnName(m.udfPath);
          const r = name && !QUERIES.has(name)
            ? await call(name, jsonToConvex(m.args[0] ?? {}))
            : { ok: false, message: `Could not find public function for '${m.udfPath}'` };
          log(`mutation ${m.udfPath} -> ${r.ok ? "ok" : "error: " + (r.data ?? r.message)}`);
          if (!r.ok) {
            stats.failedMutations++;
            send({ type: "MutationResponse", requestId: m.requestId, success: false, result: r.message, errorData: r.data === undefined ? undefined : convexToJson(r.data), logLines: [] });
            return;
          }
          ts += 1n;
          send({ type: "MutationResponse", requestId: m.requestId, success: true, result: convexToJson(r.value), ts: u64(ts), logLines: [] });
          // The write is visible to every subscriber at the new ts; the caller's mutation resolves on its Transition.
          for (const other of conns) await other.refresh();
          return;
        }
        case "Event":
          return; // client analytics; the real server just records it
        default:
          problems.push("unhandled client message: " + m.type);
      }
    }));
  }

  return {
    tables, problems, stats, now, core,
    /** Moves the deployment's clock forward by `ms`, then runs every scheduled job now due (and refreshes subscribers). */
    advanceClock(ms) {
      clock.offset += ms;
      return serial(runDue);
    },
    /** Routes this context's Convex WebSocket to the mock, and records (and refuses) any HTTP request to Convex. */
    async attach(context) {
      await context.routeWebSocket(/convex\.cloud/, (ws) => connection(ws));
      await context.route(/convex\.(cloud|site)/, (route) => {
        stats.httpRequests.push(route.request().method() + " " + route.request().url());
        return route.fulfill({ status: 404, body: "not mocked" });
      });
    },
    async stop() {
      for (const j of jobs) clearTimeout(j.timer);
      await chain;
    },
  };
}
