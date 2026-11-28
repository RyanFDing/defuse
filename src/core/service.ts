// What the backend does, written once against a small storage interface.
// convex/plans.ts runs it on Convex; web/src/localBackend.ts runs it in the browser for sample mode.
// Every function takes the caller's key and finds rows by the key's hash, so a key can only reach its own rows.

import venuesJson from "../../data/venues.json";
import {
  computePublish, MAX_CUSTOM_VENUES, PLAN_TTL_MS, tally, validateCustomVenue, validateSettings,
  type PlanSettings, type Published,
} from "./engine";
import { hashKey } from "./keys";
import { validateEntry, type Entry, type Window } from "./pool";
import type { PublicOption, Venue } from "./venues";

export const CURATED_VENUES = venuesJson as unknown as Venue[];

export interface PlanRow {
  _id: string;
  groupHash: string;
  organiserHash: string;
  settings: PlanSettings;
  status: "collecting" | "voting" | "final";
  round: number;
  published: Published | null;
  publishedAt: number;
  final: { option_id: string; window: Window | null } | null;
  customVenues: Venue[];
  createdAt: number;
  expiresAt: number;
}
export interface EntryRow { _id: string; planId: string; memberHash: string; entry: Entry; updatedAt: number }
export interface VoteRow { _id: string; planId: string; memberHash: string; optionId: string; round: number }

export interface Store {
  now(): number;
  planByGroup(groupHash: string): Promise<PlanRow | null>;
  planByOrganiser(organiserHash: string): Promise<PlanRow | null>;
  getPlan(id: string): Promise<PlanRow | null>;
  insertPlan(row: Omit<PlanRow, "_id">): Promise<string>;
  patchPlan(id: string, patch: Partial<PlanRow>): Promise<void>;
  entriesOf(planId: string): Promise<EntryRow[]>;
  entryByMember(memberHash: string): Promise<EntryRow | null>;
  insertEntry(row: Omit<EntryRow, "_id">): Promise<void>;
  patchEntry(id: string, patch: Partial<EntryRow>): Promise<void>;
  votesOf(planId: string): Promise<VoteRow[]>;
  insertVote(row: Omit<VoteRow, "_id">): Promise<void>;
  patchVote(id: string, patch: Partial<VoteRow>): Promise<void>;
  remove(table: "plans" | "entries" | "votes", id: string): Promise<void>;
  expiredPlans(now: number, limit: number): Promise<PlanRow[]>;
}

/** What the group link can read. No answered count, no entries, no pooled values (SPEC-WEB section 3). */
export interface GroupView {
  title: string;
  organiser_name: string;
  size: number;
  days: string[];
  from_hour: number;
  to_hour: number;
  status: PlanRow["status"];
  round: number;
  options: PublicOption[];
  window: Window | null;
  window_label: string | null;
  empty: boolean;
  votes: Record<string, number>;
  final: { option: PublicOption | null; window: Window | null; window_label: string | null } | null;
  expiresAt: number;
}

export interface OrganiserView extends GroupView {
  answered: number;
  new_answers: boolean; // tapping Update would change the places (answers that change nothing, like an all-skip vote, don't count)
  custom_places_left: number;
  rejected_reason?: never;
}

const notFound = () => new Error("This plan has ended or the link is wrong.");

async function livePlan(s: Store, p: PlanRow | null): Promise<PlanRow> {
  if (!p || p.expiresAt <= s.now()) throw notFound();
  return p;
}

async function groupViewOf(s: Store, p: PlanRow): Promise<GroupView> {
  const pub = p.published;
  const votes = pub ? tally((await s.votesOf(p._id)).map((v) => ({ option_id: v.optionId, round: v.round })), pub) : {};
  const finalOption = p.final && pub ? pub.options.find((o) => o.id === p.final!.option_id) ?? null : null;
  return {
    title: p.settings.title,
    organiser_name: p.settings.organiser_name,
    size: p.settings.size,
    days: p.settings.days,
    from_hour: p.settings.from_hour,
    to_hour: p.settings.to_hour,
    status: p.status,
    round: pub?.round ?? 0,
    options: pub?.options ?? [],
    window: pub?.window ?? null,
    window_label: pub?.window_label ?? null,
    empty: pub?.empty ?? false,
    votes,
    final: p.final ? { option: finalOption, window: p.final.window, window_label: pub?.window_label ?? null } : null,
    expiresAt: p.expiresAt,
  };
}

export async function createPlan(s: Store, a: { groupKey: string; organiserKey: string; settings: unknown }): Promise<void> {
  const settings = validateSettings(a.settings);
  const [groupHash, organiserHash] = await Promise.all([hashKey(a.groupKey), hashKey(a.organiserKey)]);
  if (a.groupKey === a.organiserKey) throw new Error("keys must differ");
  if ((await s.planByGroup(groupHash)) || (await s.planByOrganiser(organiserHash))) throw new Error("key already used");
  const now = s.now();
  await s.insertPlan({
    groupHash, organiserHash, settings, status: "collecting", round: 0, published: null, publishedAt: 0,
    final: null, customVenues: [], createdAt: now, expiresAt: now + PLAN_TTL_MS,
  });
}

export async function groupView(s: Store, a: { groupKey: string }): Promise<GroupView | null> {
  const p = await s.planByGroup(await hashKey(a.groupKey));
  if (!p || p.expiresAt <= s.now()) return null;
  return groupViewOf(s, p);
}

export async function organiserView(s: Store, a: { organiserKey: string }): Promise<OrganiserView | null> {
  const p = await s.planByOrganiser(await hashKey(a.organiserKey));
  if (!p || p.expiresAt <= s.now()) return null;
  const entries = await s.entriesOf(p._id);
  return {
    ...(await groupViewOf(s, p)),
    answered: entries.length,
    new_answers: !!p.published && p.status === "voting" && entries.some((e) => e.updatedAt > p.publishedAt) && wouldChange(p, entries),
    custom_places_left: MAX_CUSTOM_VENUES - p.customVenues.length,
  };
}

/** A member's own entry, found by their key. The entry is the only private thing any call returns, and only to its owner. */
export async function myEntry(s: Store, a: { memberKey: string }): Promise<Entry | null> {
  const row = await s.entryByMember(await hashKey(a.memberKey));
  if (!row) return null;
  const p = await s.getPlan(row.planId);
  if (!p || p.expiresAt <= s.now()) return null;
  return row.entry;
}

export async function saveEntry(s: Store, a: { groupKey: string; memberKey: string; entry: unknown }): Promise<{ status: PlanRow["status"] }> {
  const p = await livePlan(s, await s.planByGroup(await hashKey(a.groupKey)));
  if (p.status === "final") throw new Error(`${p.settings.organiser_name} has locked the plan.`);
  const entry = validateEntry(a.entry, p.settings);
  const memberHash = await hashKey(a.memberKey);
  if (memberHash === p.organiserHash || memberHash === p.groupHash) throw new Error("bad key");
  const existing = await s.entryByMember(memberHash);
  if (existing && existing.planId !== p._id) throw new Error("bad key");
  if (existing) await s.patchEntry(existing._id, { entry, updatedAt: s.now() });
  else {
    const count = (await s.entriesOf(p._id)).length;
    if (count >= p.settings.size + 3) throw new Error("This plan already has more answers than people.");
    await s.insertEntry({ planId: p._id, memberHash, entry, updatedAt: s.now() });
  }
  return { status: p.status };
}

export async function deleteEntry(s: Store, a: { memberKey: string }): Promise<void> {
  const memberHash = await hashKey(a.memberKey);
  const row = await s.entryByMember(memberHash);
  if (!row) return;
  for (const v of (await s.votesOf(row.planId)).filter((v) => v.memberHash === memberHash)) await s.remove("votes", v._id);
  await s.remove("entries", row._id);
}

export async function vote(s: Store, a: { groupKey: string; memberKey: string; optionId: string }): Promise<void> {
  const p = await livePlan(s, await s.planByGroup(await hashKey(a.groupKey)));
  if (p.status !== "voting" || !p.published) throw new Error("Voting isn't open.");
  if (!p.published.options.some((o) => o.id === a.optionId)) throw new Error("That place isn't on the list.");
  const memberHash = await hashKey(a.memberKey);
  const entry = await s.entryByMember(memberHash);
  if (!entry || entry.planId !== p._id) throw new Error("Answer first (you can skip everything), then vote.");
  const mine = (await s.votesOf(p._id)).find((v) => v.memberHash === memberHash);
  if (mine) await s.patchVote(mine._id, { optionId: a.optionId, round: p.published.round });
  else await s.insertVote({ planId: p._id, memberHash, optionId: a.optionId, round: p.published.round });
}

function samePlaces(a: Published, b: Published): boolean {
  // Field by field: the database may store object keys in a different order.
  const key = (p: Published) => JSON.stringify([p.options.map((o) => o.id), p.window ? [p.window.day, p.window.start, p.window.end] : null]);
  return key(a) === key(b);
}

function wouldChange(p: PlanRow, entries: EntryRow[]): boolean {
  const r = computePublish(p.settings, entries.map((e) => e.entry), [...CURATED_VENUES, ...p.customVenues], p.round + 1);
  return !r.ok || !p.published || !samePlaces(r.published, p.published);
}

export type ShowResult = { ok: true } | { ok: false; needsConfirm: number } | { ok: false; error: string };

/** Shows (or updates) the places. Late answers are folded in only here, never live (PSYCH finding 4). */
export async function showOptions(s: Store, a: { organiserKey: string; confirmFew?: boolean }): Promise<ShowResult> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  if (p.status === "final") return { ok: false, error: "The plan is locked." };
  const entries = await s.entriesOf(p._id);
  if (entries.length <= 3 && !a.confirmFew) return { ok: false, needsConfirm: entries.length };
  const round = p.round + 1;
  const r = computePublish(p.settings, entries.map((e) => e.entry), [...CURATED_VENUES, ...p.customVenues], round);
  if (!r.ok) return { ok: false, error: "Couldn't show the options right now. Nothing was shared. Try again in a minute." };
  if (p.published && samePlaces(r.published, p.published)) {
    await s.patchPlan(p._id, { publishedAt: s.now() }); // nothing changed: keep the round and everyone's votes
    return { ok: true };
  }
  for (const v of await s.votesOf(p._id)) await s.remove("votes", v._id); // an update replaces the options whole; votes start again
  await s.patchPlan(p._id, { published: r.published, round, status: "voting", publishedAt: s.now() });
  return { ok: true };
}

/** The reply is the same whether or not the place fits anyone (AUDIT B1). */
export async function addPlace(s: Store, a: { organiserKey: string; place: unknown }): Promise<{ message: string }> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  if (p.customVenues.length >= MAX_CUSTOM_VENUES) throw new Error(`You can add up to ${MAX_CUSTOM_VENUES} places to a plan.`);
  const venue = validateCustomVenue(a.place, `custom-${p.customVenues.length + 1}`);
  await s.patchPlan(p._id, { customVenues: [...p.customVenues, venue] });
  return { message: "Added. Places are checked when you show options." };
}

export async function lockPlan(s: Store, a: { organiserKey: string; optionId: string }): Promise<void> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  if (!p.published || !p.published.options.some((o) => o.id === a.optionId)) throw new Error("Pick one of the places on the list.");
  await s.patchPlan(p._id, { status: "final", final: { option_id: a.optionId, window: p.published.window } });
}

async function removePlan(s: Store, p: PlanRow): Promise<void> {
  for (const v of await s.votesOf(p._id)) await s.remove("votes", v._id);
  for (const e of await s.entriesOf(p._id)) await s.remove("entries", e._id);
  await s.remove("plans", p._id);
}

export async function deletePlan(s: Store, a: { organiserKey: string }): Promise<void> {
  const p = await s.planByOrganiser(await hashKey(a.organiserKey));
  if (p) await removePlan(s, p);
}

/** Runs every hour (convex/crons.ts). Deletes plans, entries and votes 7 days after the plan was made. */
export async function purgeExpired(s: Store): Promise<number> {
  const old = await s.expiredPlans(s.now(), 50);
  for (const p of old) await removePlan(s, p);
  return old.length;
}
