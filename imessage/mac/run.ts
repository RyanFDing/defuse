// Defuse's group-chat agent on a Mac: reads Messages' chat.db, runs the agent, sends with AppleScript.
// Build: npm run build:mac   Run: node imessage/mac/dist/run.js [--check | --dry-run] [--once] [--config imessage/mac/config.json]
// Needs: macOS signed in to Messages, Full Disk Access for the terminal app (to read chat.db). See docs/IMESSAGE-SETUP.md.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Agent, newAgentState, type AgentState } from "../../src/agent/agent";
import { modelFromEnv } from "../../src/agent/model";
import { appleScriptFor, checkSetup, macCycle, type MacConfig, type MacCursor } from "../../src/agent/transports/mac";
import type { Action } from "../../src/agent/types";
import { newKey } from "../../src/core/keys";
import { emptyTables, memoryStore, type Tables } from "../../src/core/memoryStore";
import { purgeExpired } from "../../src/core/service";

const args = process.argv.slice(2);
const check = args.includes("--check");
const dry = args.includes("--dry-run") || check;
const once = args.includes("--once");
const configPath = resolve(args.includes("--config") && args[args.indexOf("--config") + 1] ? args[args.indexOf("--config") + 1] : "imessage/mac/config.json");
if (!existsSync(configPath)) { console.error(`No config at ${configPath}. Copy imessage/mac/config.example.json to imessage/mac/config.json first (docs/IMESSAGE-SETUP.md).`); process.exit(1); }
let cfg: MacConfig & { siteUrl: string; chatDb?: string; stateDir?: string };
try { cfg = JSON.parse(readFileSync(configPath, "utf8")); }
catch (e) {
  // The usual cause is a missing comma or a curly quote from TextEdit (Format > Make Plain Text, then retype the quotes).
  console.error(`config.json isn't valid: ${e instanceof Error ? e.message.split("\n")[0] : e}. Check for a missing comma or curly quotes (“ ”) instead of straight ones (").`);
  process.exit(1);
}
if (!cfg || typeof cfg !== "object" || !Array.isArray(cfg.groups) || !cfg.groups.length || cfg.groups.some((g) => typeof g !== "string" || g.startsWith("iMessage;+;chat000"))) {
  console.error("config.json: put your group's id in \"groups\" (step 5 of docs/IMESSAGE-SETUP.md). Nothing is read until then.");
  process.exit(1);
}
if (!cfg.names || typeof cfg.names !== "object") cfg.names = {};
cfg.siteUrl ||= "https://www.rding.dev/defuse/"; // without it the plan link would read "undefined#/g/…"
const stateDir = resolve(dirname(configPath), cfg.stateDir ?? "state");
if (!dry) mkdirSync(stateDir, { recursive: true, mode: 0o700 }); // only this account can read the state (SECURITY-REVIEW-2 m9)
const file = (n: string) => join(stateDir, n);
const readJson = <T,>(n: string, d: T): T => {
  if (check || !existsSync(file(n))) return d; // --check reads only Messages, so a damaged state file doesn't block it
  try { return JSON.parse(readFileSync(file(n), "utf8")); }
  catch { console.error(`${file(n)} is damaged. Stop here; to start fresh, move the state folder somewhere else (it holds the plans and answers).`); process.exit(1); }
};
/**
 * Write to a temp file and rename, so a crash mid-write never leaves half a file that stops the runner from starting.
 * A dry run writes nothing: otherwise its practice plan would still be open when the runner goes live, and the real
 * "plan dinner" would get "one plan at a time" while members already counted as texted never hear from it.
 */
const writeJson = (n: string, v: unknown) => {
  if (dry) return; writeFileSync(file(n) + ".tmp", JSON.stringify(v), { mode: 0o600 }); renameSync(file(n) + ".tmp", file(n)); };

// Plans and answers, the agent's memory and the cursor live in one file written in one step, so a crash can never
// keep one without the others (say, an answer deleted by "stop" but the agent not yet knowing the person stopped).
// Older installs had three files; they are read once and replaced.
type Saved = { tables: Tables; agent: AgentState; cursor: MacCursor };
const saved: Saved = readJson<Saved | null>("runner.json", null) ?? {
  tables: readJson("store.json", emptyTables()),
  agent: readJson("agent.json", newAgentState()),
  cursor: readJson("cursor.json", { lastRowid: -1, refs: {}, pending: [] }),
};
const tables: Tables = saved.tables;
const agentState: AgentState = saved.agent;
const cursor: MacCursor = saved.cursor;
let agentRef: { state: AgentState } | null = null;
const saveAll = () => writeJson("runner.json", { tables, agent: agentRef?.state ?? agentState, cursor });
const saveStore = saveAll;

const store = memoryStore(tables, saveStore);
let lastPurge = 0;
const agent: Agent = new Agent({
  store, now: () => Date.now(), newKey, tapbacks: false, siteUrl: cfg.siteUrl,
  model: modelFromEnv(process.env), modelCaps: { perPlan: 40, perDay: 300 },
}, agentState);
agentRef = agent;

let db: DatabaseSync;
if (cfg.chatDb && !existsSync(cfg.chatDb)) { console.error(`No file at "chatDb": ${cfg.chatDb}. Remove that line from config.json to use Messages' own database.`); process.exit(1); }
try { db = new DatabaseSync(cfg.chatDb ?? join(homedir(), "Library/Messages/chat.db"), { readOnly: true }); db.prepare("SELECT 1 FROM message LIMIT 1").get(); }
catch (e) {
  console.error(`Can't read Messages on this Mac (${e instanceof Error ? e.message.split("\n")[0] : e}).`);
  console.error("Turn on Full Disk Access for Terminal (step 4 of docs/IMESSAGE-SETUP.md), then quit and reopen Terminal.");
  process.exit(1);
}
if (check) {
  const r = checkSetup(db, cfg);
  console.log(r.lines.join("\n"));
  console.log(r.ok ? "Setup looks right. Next: the dry run (step 9)." : "Fix the lines marked ✗, then run --check again.");
  process.exit(r.ok ? 0 : 1);
}
if (cursor.lastRowid < 0) cursor.lastRowid = (db.prepare("SELECT COALESCE(MAX(ROWID), 0) AS m FROM message").get() as { m: number }).m; // start from now, never replay history

const SEND_TIMEOUT_MS = 20_000; // Messages can hang on a send; give up and log rather than stall every other reply

function send(a: Action, opts: { sms: boolean }): Promise<void> {
  const script = appleScriptFor(a, opts);
  if (!script) return Promise.resolve();
  if (dry) { console.log(`--- would send to ${a.thread.kind} ${a.thread.kind === "group" ? a.thread.id : "…" + a.thread.id.slice(-4)} ---\n${a.type === "text" ? a.text : ""}`); return Promise.resolve(); }
  return new Promise((res) => execFile("osascript", ["-e", script], { timeout: SEND_TIMEOUT_MS }, (err) => {
    // Only the kind and exit code: Node's error message repeats the whole script, which holds the text and the chat id.
    if (err) console.error(`[send failed] ${a.thread.kind}: ${err.killed ? "timed out" : `osascript exit ${err.code ?? "?"}`}`);
    res();
  }));
}

// The cursor first: a crash between the two writes then skips a message rather than handling (and answering) it twice.
const persist = saveAll;

async function cycle() {
  await macCycle({ db, cfg, cursor, agent, send, persist, dry });
  persist();
  if (Date.now() - lastPurge > 3600000) { lastPurge = Date.now(); await purgeExpired(store); } // plans and answers delete after 7 days here too
}

console.log(`Defuse agent on this Mac${dry ? " (dry run: nothing is sent or saved)" : ""}. Groups: ${cfg.groups.length}. Model: ${process.env.OPENAI_API_KEY ? "on" : "off (plain reader)"}.`);
for (;;) {
  let failed = false;
  try { await cycle(); } catch (e) { failed = true; console.error("[cycle failed]", e instanceof Error ? e.message : e); }
  if (once) process.exit(failed ? 1 : 0);
  await new Promise((r) => setTimeout(r, 3000));
}
