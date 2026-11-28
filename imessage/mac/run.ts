// Defuse's group-chat agent on a Mac: reads Messages' chat.db, runs the agent, sends with AppleScript.
// Build: npm run build:mac   Run: node imessage/mac/dist/run.js [--dry-run] [--config imessage/mac/config.json]
// Needs: macOS signed in to Messages, Full Disk Access for the terminal app (to read chat.db). See docs/IMESSAGE-SETUP.md.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Agent, newAgentState, type AgentState } from "../../src/agent/agent";
import { modelFromEnv } from "../../src/agent/model";
import { appleScriptFor, readNew, type MacConfig } from "../../src/agent/transports/mac";
import type { Action } from "../../src/agent/types";
import { newKey } from "../../src/core/keys";
import { emptyTables, memoryStore, type Tables } from "../../src/core/memoryStore";
import { purgeExpired } from "../../src/core/service";

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const once = args.includes("--once");
const configPath = resolve(args[args.indexOf("--config") + 1] && args.includes("--config") ? args[args.indexOf("--config") + 1] : "imessage/mac/config.json");
const cfg = JSON.parse(readFileSync(configPath, "utf8")) as MacConfig & { siteUrl: string; chatDb?: string; stateDir?: string };
const stateDir = resolve(dirname(configPath), cfg.stateDir ?? "state");
mkdirSync(stateDir, { recursive: true, mode: 0o700 }); // only this account can read the state (SECURITY-REVIEW-2 m9)
const file = (n: string) => join(stateDir, n);
const readJson = <T,>(n: string, d: T): T => (existsSync(file(n)) ? JSON.parse(readFileSync(file(n), "utf8")) : d);

const tables: Tables = readJson("store.json", emptyTables());
const saveStore = () => writeFileSync(file("store.json"), JSON.stringify(tables), { mode: 0o600 });
const agentState: AgentState = readJson("agent.json", newAgentState());
const cursor = readJson("cursor.json", { lastRowid: -1, refs: {} as Record<string, string>, pending: [] as { text: string; chat: string; ref: string }[] });

const store = memoryStore(tables, saveStore);
let lastPurge = 0;
const agent = new Agent({
  store, now: () => Date.now(), newKey, tapbacks: false, siteUrl: cfg.siteUrl,
  model: modelFromEnv(process.env), modelCaps: { perPlan: 40, perDay: 300 },
}, agentState);

const db = new DatabaseSync(cfg.chatDb ?? join(homedir(), "Library/Messages/chat.db"), { readOnly: true });
if (cursor.lastRowid < 0) cursor.lastRowid = (db.prepare("SELECT COALESCE(MAX(ROWID), 0) AS m FROM message").get() as { m: number }).m; // start from now, never replay history

function send(a: Action): Promise<void> {
  const script = appleScriptFor(a);
  if (!script) return Promise.resolve();
  if (a.type === "text" && a.ref) cursor.pending.push({ text: a.text, chat: a.thread.id, ref: a.ref });
  if (dry) { console.log(`--- would send to ${a.thread.kind} ${a.thread.id} ---\n${a.type === "text" ? a.text : ""}`); return Promise.resolve(); }
  return new Promise((res) => execFile("osascript", ["-e", script], (err) => { if (err) console.error(`[send failed] ${a.thread.kind}: ${err.message.split("\n")[0]}`); res(); }));
}

async function cycle() {
  const r = readNew(db, cursor.lastRowid, cfg);
  cursor.lastRowid = r.lastRowid;
  // Match our own sent option bubbles to their message guids, so a tapback on one counts as a vote for it.
  for (const own of r.ownSent) {
    const i = cursor.pending.findIndex((p) => p.text === own.text);
    if (i >= 0) { cursor.refs[own.guid] = cursor.pending[i].ref; cursor.pending.splice(i, 1); }
  }
  for (const m of r.inbound) {
    if (m.reaction) {
      const ref = cursor.refs[m.reaction.targetRef];
      if (!ref) continue;
      m.reaction.targetRef = ref;
    }
    for (const a of await agent.handle(m)) await send(a);
  }
  for (const a of await agent.tick()) await send(a);
  writeFileSync(file("agent.json"), JSON.stringify(agent.state), { mode: 0o600 });
  writeFileSync(file("cursor.json"), JSON.stringify(cursor), { mode: 0o600 });
  if (Date.now() - lastPurge > 3600000) { lastPurge = Date.now(); await purgeExpired(store); } // plans and answers delete after 7 days here too
}

console.log(`Defuse agent on this Mac${dry ? " (dry run: nothing is sent)" : ""}. Groups: ${cfg.groups.length}. Model: ${process.env.OPENAI_API_KEY ? "on" : "off (plain reader)"}.`);
for (;;) {
  try { await cycle(); } catch (e) { console.error("[cycle failed]", e instanceof Error ? e.message : e); }
  if (once) break;
  await new Promise((r) => setTimeout(r, 3000));
}
