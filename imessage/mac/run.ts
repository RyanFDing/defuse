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
if (!Array.isArray(cfg.groups) || !cfg.groups.length || cfg.groups.some((g) => g.startsWith("iMessage;+;chat000"))) {
  console.error("config.json: put your group's id in \"groups\" (step 5 of docs/IMESSAGE-SETUP.md). Nothing is read until then.");
  process.exit(1);
}
cfg.names ??= {};
const stateDir = resolve(dirname(configPath), cfg.stateDir ?? "state");
if (!dry) mkdirSync(stateDir, { recursive: true, mode: 0o700 }); // only this account can read the state (SECURITY-REVIEW-2 m9)
const file = (n: string) => join(stateDir, n);
const readJson = <T,>(n: string, d: T): T => {
  if (!existsSync(file(n))) return d;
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

const tables: Tables = readJson("store.json", emptyTables());
const saveStore = () => writeJson("store.json", tables);
const agentState: AgentState = readJson("agent.json", newAgentState());
const cursor: MacCursor = readJson("cursor.json", { lastRowid: -1, refs: {}, pending: [] });

const store = memoryStore(tables, saveStore);
let lastPurge = 0;
const agent = new Agent({
  store, now: () => Date.now(), newKey, tapbacks: false, siteUrl: cfg.siteUrl,
  model: modelFromEnv(process.env), modelCaps: { perPlan: 40, perDay: 300 },
}, agentState);

let db: DatabaseSync;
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
const persist = () => { writeJson("cursor.json", cursor); writeJson("agent.json", agent.state); };

async function cycle() {
  await macCycle({ db, cfg, cursor, agent, send, persist, dry });
  persist();
  if (Date.now() - lastPurge > 3600000) { lastPurge = Date.now(); await purgeExpired(store); } // plans and answers delete after 7 days here too
}

console.log(`Defuse agent on this Mac${dry ? " (dry run: nothing is sent or saved)" : ""}. Groups: ${cfg.groups.length}. Model: ${process.env.OPENAI_API_KEY ? "on" : "off (plain reader)"}.`);
for (;;) {
  try { await cycle(); } catch (e) { console.error("[cycle failed]", e instanceof Error ? e.message : e); }
  if (once) break;
  await new Promise((r) => setTimeout(r, 3000));
}
