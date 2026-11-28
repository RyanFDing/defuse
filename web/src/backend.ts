// The site talks to one of two backends with the same calls:
// live: Convex (PUBLIC_CONVEX_URL set), sample: src/core/service.ts running in this browser.

import type { Entry } from "../../src/core/pool";
import * as svc from "../../src/core/service";
import type { EntryRow, GroupView, OrganiserView, PlanRow, ShowResult, Store, VoteRow } from "../../src/core/service";
import { seedSample } from "./sample";

export interface Backend {
  mode: "live" | "sample";
  createPlan(a: { groupKey: string; organiserKey: string; settings: unknown }): Promise<void>;
  watchGroup(groupKey: string, cb: (v: GroupView | null) => void, onError: (e: Error) => void): () => void;
  organiserView(organiserKey: string): Promise<OrganiserView | null>;
  myEntry(memberKey: string): Promise<Entry | null>;
  saveEntry(a: { groupKey: string; memberKey: string; entry: unknown }): Promise<{ status: string }>;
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

interface Tables { plans: PlanRow[]; entries: EntryRow[]; votes: VoteRow[]; n: number }
const SAMPLE_STORE = "defuse.sample.v2";

function loadTables(): Tables {
  try {
    const raw = localStorage.getItem(SAMPLE_STORE);
    if (raw) return JSON.parse(raw);
  } catch {
    /* private window or blocked storage: start fresh */
  }
  return { plans: [], entries: [], votes: [], n: 0 };
}

export function memoryStore(t: Tables, save: () => void, now = () => Date.now()): Store {
  const id = () => `local-${++t.n}`;
  const patch = <T extends { _id: string }>(rows: T[], i: string, p: Partial<T>) => {
    const r = rows.find((x) => x._id === i);
    if (r) Object.assign(r, structuredClone(p));
    save();
  };
  const clone = <T,>(x: T): T => structuredClone(x);
  return {
    now,
    planByGroup: async (h) => clone(t.plans.find((p) => p.groupHash === h) ?? null),
    planByOrganiser: async (h) => clone(t.plans.find((p) => p.organiserHash === h) ?? null),
    getPlan: async (i) => clone(t.plans.find((p) => p._id === i) ?? null),
    insertPlan: async (row) => {
      const _id = id();
      t.plans.push({ ...clone(row), _id });
      save();
      return _id;
    },
    patchPlan: async (i, p) => patch(t.plans, i, p),
    entriesOf: async (planId) => clone(t.entries.filter((e) => e.planId === planId)),
    entryByMember: async (h) => clone(t.entries.find((e) => e.memberHash === h) ?? null),
    insertEntry: async (row) => {
      t.entries.push({ ...clone(row), _id: id() });
      save();
    },
    patchEntry: async (i, p) => patch(t.entries, i, p),
    votesOf: async (planId) => clone(t.votes.filter((v) => v.planId === planId)),
    insertVote: async (row) => {
      t.votes.push({ ...clone(row), _id: id() });
      save();
    },
    patchVote: async (i, p) => patch(t.votes, i, p),
    remove: async (table, i) => {
      (t as unknown as Record<string, { _id: string }[]>)[table] = t[table].filter((r) => r._id !== i) as never;
      save();
    },
    expiredPlans: async (n, limit) => clone(t.plans.filter((p) => p.expiresAt <= n).slice(0, limit)),
  };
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
  await svc.purgeExpired(s);
  await seedSample(s);
  const changed = <T,>(p: Promise<T>) => p.finally(() => listeners.forEach((l) => l()));
  // A small delay so the sample feels like a network call and loading states get exercised.
  const slow = <T,>(f: () => Promise<T>) => new Promise<T>((res, rej) => setTimeout(() => f().then(res, rej), 120));
  return {
    mode: "sample",
    createPlan: (a) => changed(slow(() => svc.createPlan(s, a))),
    watchGroup(groupKey, cb, onError) {
      const run = () => svc.groupView(s, { groupKey }).then(cb, onError);
      listeners.add(run);
      run();
      return () => listeners.delete(run);
    },
    organiserView: (organiserKey) => slow(() => svc.organiserView(s, { organiserKey })),
    myEntry: (memberKey) => slow(() => svc.myEntry(s, { memberKey })),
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
