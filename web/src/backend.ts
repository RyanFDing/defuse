// The site talks to one of two backends with the same calls:
// live: Convex (PUBLIC_CONVEX_URL set), sample: src/core/service.ts running in this browser.

import type { Entry } from "../../src/core/pool";
import * as svc from "../../src/core/service";
import { memoryStore, type Tables } from "../../src/core/memoryStore";
import type { GroupView, MyEntry, OrganiserView, ShowResult } from "../../src/core/service";
import { seedSample } from "./sample";

export interface Backend {
  mode: "live" | "sample";
  createPlan(a: { groupKey: string; organiserKey: string; settings: unknown }): Promise<void>;
  watchGroup(groupKey: string, cb: (v: GroupView | null) => void, onError: (e: Error) => void): () => void;
  organiserView(organiserKey: string): Promise<OrganiserView | null>;
  myEntry(memberKey: string): Promise<MyEntry | null>;
  myStatus(memberKey: string): Promise<{ counted: boolean } | null>;
  saveEntry(a: { groupKey: string; memberKey: string; entry: unknown; voteOnly?: boolean }): Promise<{ status: string }>;
  deleteEntry(memberKey: string): Promise<void>;
  vote(a: { groupKey: string; memberKey: string; optionId: string }): Promise<void>;
  showOptions(a: { organiserKey: string; confirmFew?: boolean }): Promise<ShowResult>;
  addPlace(a: { organiserKey: string; place: unknown }): Promise<{ message: string }>;
  lockPlan(a: { organiserKey: string; optionId: string }): Promise<void>;
  deletePlan(organiserKey: string): Promise<void>;
}

export const CONVEX_URL = (import.meta.env.PUBLIC_CONVEX_URL as string | undefined)?.trim() ?? "";

/** Error text a person can read. Convex wraps it in ConvexError.data. */
export function errorText(e: unknown): string {
  const d = (e as { data?: unknown })?.data;
  if (typeof d === "string") return d;
  const m = e instanceof Error ? e.message : String(e);
  if (/fetch|network|Failed to|WebSocket/i.test(m)) return "Couldn't reach Defuse. Check your connection and try again.";
  return m.replace(/^.*Uncaught (Convex)?Error:\s*/s, "").split("\n")[0] || "Something went wrong. Try again.";
}

// ---------- live ----------

async function liveBackend(url: string): Promise<Backend> {
  const [{ ConvexClient }, { anyApi }] = await Promise.all([import("convex/browser"), import("convex/server")]);
  return wrapClient(new ConvexClient(url), anyApi);
}

/** The subset of ConvexClient the site uses. Exported so test/live-wiring.test.ts can run it against convex-test. */
export interface ClientLike {
  query(ref: unknown, args: object): Promise<any>;
  mutation(ref: unknown, args: object): Promise<any>;
  onUpdate(ref: unknown, args: object, cb: (v: any) => void, onError: (e: Error) => void): () => void;
}

export function wrapClient(client: ClientLike, anyApi: any): Backend {
  const api = anyApi.plans;
  return {
    mode: "live",
    createPlan: (a) => client.mutation(api.createPlan, a),
    watchGroup(groupKey, cb, onError) {
      const unsub = client.onUpdate(api.groupView, { groupKey }, cb, onError);
      return () => unsub();
    },
    organiserView: (organiserKey) => client.query(api.organiserView, { organiserKey }),
    myEntry: (memberKey) => client.query(api.myEntry, { memberKey }),
    myStatus: (memberKey) => client.query(api.myStatus, { memberKey }),
    saveEntry: (a) => client.mutation(api.saveEntry, a),
    deleteEntry: (memberKey) => client.mutation(api.deleteEntry, { memberKey }),
    vote: (a) => client.mutation(api.vote, a),
    showOptions: (a) => client.mutation(api.showOptions, a),
    addPlace: (a) => client.mutation(api.addPlace, a),
    lockPlan: (a) => client.mutation(api.lockPlan, a),
    deletePlan: (organiserKey) => client.mutation(api.deletePlan, { organiserKey }),
  };
}

// ---------- sample ----------

const SAMPLE_STORE = "defuse.sample.v3"; // v3: Alex's sample budget is a band the form offers

/** The stored copy, or null when there is none or storage is blocked. */
function storedTables(): Tables | null {
  try {
    const raw = localStorage.getItem(SAMPLE_STORE);
    if (raw) return JSON.parse(raw);
  } catch {
    /* private window or blocked storage */
  }
  return null;
}

function loadTables(): Tables {
  return storedTables() ?? { plans: [], entries: [], votes: [], n: 0 };
}

async function sampleBackend(): Promise<Backend> {
  const t = loadTables();
  const listeners = new Set<() => void>();
  const save = () => {
    try {
      localStorage.setItem(SAMPLE_STORE, JSON.stringify(t));
    } catch {
      /* storage blocked: the sample still works until the tab closes */
    }
  };
  const s = memoryStore(t, save);
  sampleStore = s;
  // Another tab may have saved since: read the stored copy before every call, so tabs don't write over each other (QA-PASS-2 M3).
  // shortcut: two tabs saving in the very same instant can still race; fine for a one-browser sample.
  // Only a copy that was actually read replaces memory: with storage blocked, the in-memory tables are all there is (REGRESSION-REVIEW M1).
  const reread = () => { const st = storedTables(); if (st) Object.assign(t, st); };
  const fresh = <T,>(f: () => Promise<T>) => { reread(); return f(); };
  addEventListener("storage", (e) => { if (e.key === SAMPLE_STORE) { reread(); listeners.forEach((l) => l()); } });
  await svc.purgeExpired(s);
  await seedSample(s);
  const changed = <T,>(p: Promise<T>) => p.finally(() => listeners.forEach((l) => l()));
  // Waiting updates publish on the hour (PRO-BAR B2); the backend uses its scheduler, the sample checks every 20 seconds.
  const publishDue = async () => {
    // Waiting updates live in plan-state rows now (or, for plans saved before that, on the plan itself).
    const ids = [...(t.planState ?? []).filter((r) => r.updateAt && r.updateAt <= Date.now()).map((r) => r.planId),
      ...t.plans.filter((p) => p.updateAt && p.updateAt <= Date.now()).map((p) => p._id)];
    const due = [...new Set(ids)];
    for (const id of due) await svc.publishScheduled(s, { planId: id });
    if (due.length) listeners.forEach((l) => l());
  };
  await publishDue();
  setInterval(publishDue, 20000);
  // No artificial delay: the sample runs in this browser, so it renders at once (PRO-BAR gap 11).
  const slow = fresh;
  return {
    mode: "sample",
    createPlan: (a) => changed(slow(() => svc.createPlan(s, a))),
    watchGroup(groupKey, cb, onError) {
      const run = () => fresh(() => svc.groupView(s, { groupKey })).then(cb, onError);
      listeners.add(run);
      run();
      return () => listeners.delete(run);
    },
    organiserView: (organiserKey) => slow(() => svc.organiserView(s, { organiserKey })),
    myEntry: (memberKey) => slow(() => svc.myEntry(s, { memberKey })),
    myStatus: (memberKey) => fresh(() => svc.myStatus(s, { memberKey })),
    saveEntry: (a) => changed(slow(() => svc.saveEntry(s, a))),
    deleteEntry: (memberKey) => changed(slow(() => svc.deleteEntry(s, { memberKey }))),
    vote: (a) => changed(slow(() => svc.vote(s, a))),
    showOptions: (a) => changed(slow(() => svc.showOptions(s, a))),
    addPlace: (a) => changed(slow(() => svc.addPlace(s, a))),
    lockPlan: (a) => changed(slow(() => svc.lockPlan(s, a))),
    deletePlan: (organiserKey) => changed(slow(() => svc.deletePlan(s, { organiserKey }))),
  };
}

export function resetSample() {
  try {
    localStorage.removeItem(SAMPLE_STORE);
  } catch {
    /* nothing stored */
  }
}

let sampleStore: import("../../src/core/service").Store | null = null;
/** The in-browser store behind sample mode; the group-chat simulator plans into it so its links open real plan pages here. */
export async function sampleStoreOnce() {
  await sampleBackendOnce();
  return sampleStore!;
}

let current: Promise<Backend> | null = null;
let sample: Promise<Backend> | null = null;
/** The backend for real plans: Convex when configured, otherwise the in-browser sample backend. */
export function backend(): Promise<Backend> {
  return (current ??= CONVEX_URL ? liveBackend(CONVEX_URL) : sampleBackendOnce());
}
/** The sample run always uses the in-browser backend, even when a live one exists. */
export function sampleBackendOnce(): Promise<Backend> {
  return (sample ??= sampleBackend());
}
