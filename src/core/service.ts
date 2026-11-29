// What the backend does, written once against a small storage interface.
// convex/plans.ts runs it on Convex; web/src/localBackend.ts runs it in the browser for sample mode.
// Every function takes the caller's key and finds rows by the key's hash, so a key can only reach its own rows.

import venuesJson from "../../data/venues.json";
import {
  computePublish, MAX_CUSTOM_VENUES, PLAN_TTL_MS, tally, validateCustomVenue, validateSettings,
  type PlanSettings, type Published,
} from "./engine";
import { UserError } from "./errors";
import { hashKey } from "./keys";
import { nextFullHour, planIsOver } from "./time";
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
  /** Answers ever added (never goes down), from a hidden random start: what the answer cap counts (REGRESSION-REVIEW M4). */
  inserted?: number;
  published: Published | null;
  publishedAt: number;
  final: { option_id: string; window: Window | null; by_majority?: boolean } | null;
  customVenues: Venue[];
  /** Hashes of people whose answers changed (or were deleted) since the places were last shown. Never sent to a browser. */
  changedSince?: string[];
  /** Hashes of the people whose answers went into the places now shown. Never sent to a browser. */
  publishedFrom?: string[];
  /** When an update the organiser asked for will publish: always on the hour, never the moment an answer arrives (PRO-BAR B2). */
  updateAt?: number;
  /** Whether the last update cleared votes, for the group's notice. */
  votesReset?: boolean;
  createdAt: number;
  expiresAt: number;
}
/**
 * What changes when someone saves, deletes or the organiser asks for an update. It lives in its own row, never on the plan:
 * the group's live page reads the plan document, and any write to it reaches every open group page at that moment, which
 * let anyone with the group link count and time answers (live review H1).
 */
export interface PlanStateRow {
  _id: string;
  planId: string;
  /** Answers ever added (never goes down), from a hidden random start: what the answer cap counts. */
  inserted: number;
  /** Hashes of people whose answers changed (or were deleted) since the places were last shown. */
  changedSince: string[];
  /** Hashes of the people who had saved when the places now shown were published. */
  publishedFrom?: string[];
  /** When an update the organiser asked for will publish: always on the hour. */
  updateAt?: number;
  /** Whether price tiers are shown, decided at the first showing and kept (live review M1). */
  priced?: boolean;
  /** Places the organiser added by hand. Kept here so adding one doesn't reach every open group page (SECURITY-REVIEW-6 m2). */
  customVenues?: Venue[];
}
type StateFields = Omit<PlanStateRow, "_id" | "planId">;

export interface EntryRow { _id: string; planId: string; memberHash: string; entry: Entry; updatedAt: number; voteOnly?: boolean; countedAt?: number } // voteOnly: saved only so its owner could vote; not counted as an answer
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
  remove(table: "plans" | "entries" | "votes" | "planState", id: string): Promise<void>;
  /** Counts one use against `key` (one per window); false, without counting, once `limit` is reached. */
  bump(key: string, windowStart: number, limit: number): Promise<boolean>;
  /** Deletes counters from windows that started before `before`; returns how many. */
  purgeCounters(before: number, limit: number): Promise<number>;
  stateOf(planId: string): Promise<PlanStateRow | null>;
  insertState(row: Omit<PlanStateRow, "_id">): Promise<string>;
  patchState(id: string, patch: Partial<PlanStateRow>): Promise<void>;
  expiredPlans(now: number, limit: number): Promise<PlanRow[]>;
  /** How many plans expire after `after` (so were made after `after - PLAN_TTL_MS`), counting at most `limit`. */
  plansExpiringAfter(after: number, limit: number): Promise<number>;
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
  /** Shown after an update. Never says who or why (PRO-BAR B2). */
  change_notice: "changed" | null;
  /** by_majority: the locked place has votes from more than half the group. Otherwise the page says the organiser locked it (PSYCH-PROBAR-1 #1). */
  final: { option: PublicOption | null; window: Window | null; window_label: string | null; by_majority: boolean } | null;
  expiresAt: number;
}

export interface OrganiserView extends GroupView {
  answered: number;
  new_answers: boolean; // answers changed or were deleted since the places were shown (empty answers saved just to vote don't count)
  can_update: boolean; // at least two people's answers changed, so an update can't single anyone out
  custom_places_left: number;
  /** The plan takes no new answers (it hit the per-plan cap). Says only that, never a count (SECURITY-REVIEW-5 m3). */
  full: boolean;
  /** Organiser only: votes per place and how many have voted. */
  votes: Record<string, number>;
  voted: number;
  /** When an update the organiser asked for will publish, if one is waiting. */
  update_at: number | null;
  rejected_reason?: never;
}

/** An update needs answers from at least two people to have changed, so its effect can't be pinned on one person. */
export const MIN_CHANGES_TO_UPDATE = 2;

export function isEmpty(e: Entry): boolean {
  return e.slots === null && e.budget === null && e.avoid.length === 0 && e.diet.length === 0 && e.walk_min === null;
}

/**
 * Counts a change toward the two an update needs (SECURITY-REVIEW-3 M1): an edit or deletion by someone whose answers are
 * in the places shown, or a new answer while the plan has no more answers than people. A throwaway answer that is saved and
 * deleted again counts for nothing.
 */
async function markChanged(s: Store, p: PlanRow, memberHash: string, kind: "save" | "delete") {
  const st = await readState(s, p);
  const set = new Set(st.changedSince);
  const included = !st.publishedFrom || st.publishedFrom.includes(memberHash);
  if (included) set.add(memberHash);
  else if (kind === "delete") set.delete(memberHash);
  else if (answers(await s.entriesOf(p._id)).length <= p.settings.size) set.add(memberHash);
  await writeState(s, p, { changedSince: [...set] });
}

/** The plan's state row; plans made before it existed fall back to the fields they kept on the plan. Reads only. */
async function readState(s: Store, p: PlanRow): Promise<StateFields> {
  const st = await s.stateOf(p._id);
  if (st) { const { _id, planId, ...rest } = st; void _id; void planId; return rest; }
  return {
    inserted: p.inserted ?? 0, changedSince: p.changedSince ?? [], customVenues: p.customVenues ?? [],
    ...(p.publishedFrom ? { publishedFrom: p.publishedFrom } : {}), ...(p.updateAt ? { updateAt: p.updateAt } : {}),
    ...(p.published ? { priced: p.settings.size > 3 } : {}), // a plan shown before the deploy keeps the old rule (SECURITY-REVIEW-6 m5)
  };
}

/** Writes the state row (creating it on the first write for an older plan). Never touches the plan document. */
async function writeState(s: Store, p: PlanRow, patch: Partial<StateFields>): Promise<void> {
  const st = await s.stateOf(p._id);
  if (st) return s.patchState(st._id, patch);
  const row: Record<string, unknown> = { planId: p._id, ...(await readState(s, p)), ...patch };
  for (const k of Object.keys(row)) if (row[k] === undefined) delete row[k];
  await s.insertState(row as Omit<PlanStateRow, "_id">);
}

/** Rows that are answers: a vote-only row (always empty) is not one (0700-review M1, SECURITY-REVIEW-4 M1). */
const answers = (rows: EntryRow[]) => rows.filter((e) => !e.voteOnly);

/**
 * Rows per plan, so one group link can't grow a plan past what a single delete or read can handle (SECURITY-REVIEW-4 B1).
 * Votes need an entry, so this bounds votes too. It counts answers ever added, from a hidden random start of 0-29, so
 * deleting doesn't reopen room: someone with the group link who fills a plan learns roughly how many answers it had,
 * once, and the plan then takes no more (docs/PRIVACY.md row 6).
 */
export const MAX_ENTRIES_PER_PLAN = 200;

const notFound = () => new UserError("This plan has ended or the link is wrong.");

async function livePlan(s: Store, p: PlanRow | null): Promise<PlanRow> {
  if (!p || p.expiresAt <= s.now()) throw notFound();
  return p;
}

async function votesOf(s: Store, p: PlanRow): Promise<Record<string, number>> {
  return p.published ? tally((await s.votesOf(p._id)).map((v) => ({ option_id: v.optionId, round: v.round })), p.published) : {};
}

async function groupViewOf(s: Store, p: PlanRow): Promise<GroupView> {
  const pub = p.published; // no vote read here: the group page shows no counts (SECURITY-REVIEW-4 m4)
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
    change_notice: (pub?.round ?? 0) > 1 ? "changed" : null, // one text: whether votes existed is a vote fact too (SECURITY-REVIEW-3 m2)
    final: p.final ? { option: finalOption, window: p.final.window, window_label: pub?.window_label ?? null, by_majority: !!p.final.by_majority } : null,
    expiresAt: p.expiresAt,
  };
}

export const PLANS_PER_HOUR = 300;

/**
 * Rate limits (live review M2). The backend has no accounts, so these are global ceilings per minute, far above real use,
 * that stop a script from filling the database or burning the monthly call budget; the HTTP API also limits per IP.
 */
export const busy = () => new UserError("Defuse is busy right now. Try again in a few minutes.");

/** Counts one use of `name` in the current window of `windowMs`; false once `limit` uses are in it. */
export async function allow(s: Store, name: string, windowMs: number, limit: number): Promise<boolean> {
  const windowStart = Math.floor(s.now() / windowMs) * windowMs;
  return s.bump(`${name}:${windowStart}`, windowStart, limit);
}

export async function createPlan(s: Store, a: { groupKey: string; organiserKey: string; settings: unknown }): Promise<void> {
  const settings = validateSettings(a.settings, s.now());
  const [groupHash, organiserHash] = await Promise.all([hashKey(a.groupKey), hashKey(a.organiserKey)]);
  if (a.groupKey === a.organiserKey) throw new UserError("keys must differ");
  if ((await s.planByGroup(groupHash)) || (await s.planByOrganiser(organiserHash))) throw new UserError("key already used");
  const now = s.now();
  const dayMs = (d: string) => Date.parse(d + "T12:00:00Z");
  if (settings.days.some((d) => dayMs(d) < now - 2 * 86400000 || dayMs(d) > now + 30 * 86400000)) throw new UserError("Pick days in the next few weeks.");
  // A global ceiling on new plans per hour, so a script can't fill the database (SECURITY-REVIEW-2 m7). Far above real use.
  // One counter row per hour, not a range read over recent plans (SECURITY-REVIEW-6 m6). No per-minute ceiling: a script
  // could use one to lock everyone out each minute, and to count other people's activity from the refusal (SECURITY-REVIEW-6 M1, M2).
  if (!(await allow(s, "plans", 3_600_000, PLANS_PER_HOUR))) throw busy();
  const planId = await s.insertPlan({
    groupHash, organiserHash, settings, status: "collecting", round: 0, published: null, publishedAt: 0,
    final: null, customVenues: [], createdAt: now, expiresAt: now + PLAN_TTL_MS,
  });
  await s.insertState({ planId, inserted: Math.floor(Math.random() * 30), changedSince: [], customVenues: [] });
}

export async function groupView(s: Store, a: { groupKey: string }): Promise<GroupView | null> {
  const p = await s.planByGroup(await hashKey(a.groupKey));
  if (!p || p.expiresAt <= s.now()) return null;
  return groupViewOf(s, p);
}

/** For the chat link preview: the plan's title and days, which everyone with the link sees anyway. Nothing else. */
export async function preview(s: Store, a: { groupKey: string }): Promise<{ title: string; days: string[]; locked: boolean } | null> {
  const p = await s.planByGroup(await hashKey(a.groupKey));
  return p && p.expiresAt > s.now() ? { title: p.settings.title, days: p.settings.days, locked: p.status === "final" } : null;
}

export async function organiserView(s: Store, a: { organiserKey: string }): Promise<OrganiserView | null> {
  const p = await s.planByOrganiser(await hashKey(a.organiserKey));
  if (!p || p.expiresAt <= s.now()) return null;
  const entries = await s.entriesOf(p._id);
  const votes = await votesOf(s, p);
  const st = await readState(s, p);
  return {
    ...(await groupViewOf(s, p)),
    votes,
    voted: Object.values(votes).reduce((a, b) => a + b, 0),
    update_at: st.updateAt ?? null,
    answered: answers(entries).length, // someone who only voted hasn't answered (0700-review M1)
    new_answers: !!p.published && p.status === "voting" && st.changedSince.length > 0,
    can_update: !!p.published && p.status === "voting" && !st.updateAt && st.changedSince.length >= MIN_CHANGES_TO_UPDATE,
    custom_places_left: MAX_CUSTOM_VENUES - (st.customVenues ?? []).length,
    full: st.inserted >= MAX_ENTRIES_PER_PLAN,
  };
}

/** A member's own entry, found by their key. The entry is the only private thing any call returns, and only to its owner. */
export async function myEntry(s: Store, a: { memberKey: string }): Promise<MyEntry | null> {
  const row = await s.entryByMember(await hashKey(a.memberKey));
  if (!row) return null;
  const p = await s.getPlan(row.planId);
  if (!p || p.expiresAt <= s.now()) return null;
  // vote_only tells the owner's page "only voted" apart from "saved with nothing to plan around" (1500-review M2).
  return row.voteOnly ? { ...row.entry, vote_only: true } : row.entry;
}

export type MyEntry = Entry & { vote_only?: true };

/** Whether the places on the page include this person's latest answers. About their own entry only. */
export async function myStatus(s: Store, a: { memberKey: string }): Promise<{ counted: boolean } | null> {
  const row = await s.entryByMember(await hashKey(a.memberKey));
  if (!row) return null;
  const p = await s.getPlan(row.planId);
  if (!p || p.expiresAt <= s.now()) return null;
  return { counted: !!p.published && (row.updatedAt <= p.publishedAt || (row.countedAt ?? 0) >= row.updatedAt) };
}

export async function saveEntry(s: Store, a: { groupKey: string; memberKey: string; entry: unknown; voteOnly?: boolean }): Promise<{ status: PlanRow["status"] }> {
  const p = await livePlan(s, await s.planByGroup(await hashKey(a.groupKey)));
  if (p.status === "final") throw new UserError(`${p.settings.organiser_name} has locked the plan.`);
  const entry = validateEntry(a.entry, p.settings);
  const memberHash = await hashKey(a.memberKey);
  if (memberHash === p.organiserHash || memberHash === p.groupHash) throw new UserError("bad key");
  const existing = await s.entryByMember(memberHash);
  if (existing && existing.planId !== p._id) throw new UserError("bad key");
  if (!existing) {
    const inserted = (await readState(s, p)).inserted;
    if (inserted >= MAX_ENTRIES_PER_PLAN) throw new UserError("This plan is full, so your answers were not saved. Ask whoever started it to make a new plan.");
    await writeState(s, p, { inserted: inserted + 1 });
  }
  // Vote-only: only while voting is open, only while the row stays empty, and only if it was vote-only from the start,
  // so a real answer is always counted and a throwaway can't hide from the organiser's count before the vote.
  const voteOnly = !!a.voteOnly && p.status === "voting" && isEmpty(entry) && (!existing || !!existing.voteOnly);
  if (existing) await s.patchEntry(existing._id, { entry, updatedAt: s.now(), voteOnly });
  else await s.insertEntry({ planId: p._id, memberHash, entry, updatedAt: s.now(), voteOnly });
  if (p.published && (!isEmpty(entry) || (existing && !isEmpty(existing.entry)))) await markChanged(s, p, memberHash, "save");
  return { status: p.status };
}

export async function deleteEntry(s: Store, a: { memberKey: string }): Promise<void> {
  const memberHash = await hashKey(a.memberKey);
  const row = await s.entryByMember(memberHash);
  if (!row) return;
  const p = await s.getPlan(row.planId);
  for (const v of (await s.votesOf(row.planId)).filter((v) => v.memberHash === memberHash)) await s.remove("votes", v._id);
  await s.remove("entries", row._id);
  if (p?.published && !isEmpty(row.entry)) await markChanged(s, p, memberHash, "delete");
}

export async function vote(s: Store, a: { groupKey: string; memberKey: string; optionId: string }): Promise<void> {
  const p = await livePlan(s, await s.planByGroup(await hashKey(a.groupKey)));
  if (p.status !== "voting" || !p.published) throw new UserError("Voting isn't open.");
  if (!p.published.options.some((o) => o.id === a.optionId)) throw new UserError("That place isn't on the list.");
  const memberHash = await hashKey(a.memberKey);
  const entry = await s.entryByMember(memberHash);
  if (!entry || entry.planId !== p._id) throw new UserError("Answer first (you can skip everything), then vote.");
  const mine = (await s.votesOf(p._id)).find((v) => v.memberHash === memberHash);
  if (mine) await s.patchVote(mine._id, { optionId: a.optionId, round: p.published.round });
  else await s.insertVote({ planId: p._id, memberHash, optionId: a.optionId, round: p.published.round });
}

function samePlaces(a: Published, b: Published): boolean {
  // Field by field: the database may store object keys in a different order.
  const key = (p: Published) => JSON.stringify([p.options.map((o) => o.id), p.window ? [p.window.day, p.window.start, p.window.end] : null]);
  return key(a) === key(b);
}

export type ShowResult =
  | { ok: true; updateAt?: number; scheduled?: boolean } // updateAt: the update waits for the next full hour; scheduled: newly set by this call
  | { ok: false; needsConfirm: number } // few answers: ask the organiser first
  | { ok: false; needMore: number } // not enough answers (or changes) yet
  | { ok: false; error: string };

/** Shows (or updates) the places. Late answers are folded in only here, never live (PSYCH finding 4). */
export async function showOptions(s: Store, a: { organiserKey: string; confirmFew?: boolean; immediate?: boolean }): Promise<ShowResult> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  if (p.status === "final") return { ok: false, error: "The plan is locked." };
  const entries = await s.entriesOf(p._id);
  const answered = answers(entries).length;
  if (!p.published) {
    // A first showing needs at least 2 answers, and 3 when the group is bigger than 3 (SECURITY-REVIEW M2).
    const need = p.settings.size > 3 ? 3 : 2;
    if (answered < need) return { ok: false, needMore: need - answered };
    if (answered <= 3 && !a.confirmFew) return { ok: false, needsConfirm: answered };
  } else {
    const st = await readState(s, p);
    if (st.updateAt && st.updateAt > s.now()) return { ok: true, updateAt: st.updateAt }; // a past one is stale: schedule again (SECURITY-REVIEW-3 m3)
    const changed = st.changedSince.length;
    if (changed < MIN_CHANGES_TO_UPDATE) return { ok: false, needMore: MIN_CHANGES_TO_UPDATE - changed };
    // An update waits for the next full hour, so when the list changes doesn't follow when anyone answered (PRO-BAR B2).
    // `immediate` is for the group-chat agent, which already holds its updates to the hour itself.
    if (!a.immediate) {
      const updateAt = nextFullHour(s.now() + 10 * 60000); // at least 10 minutes away, like the chat agent (SECURITY-REVIEW-3 m4)
      await writeState(s, p, { updateAt });
      return { ok: true, updateAt, scheduled: true };
    }
  }
  return publish(s, p, entries);
}

/** Publishes a waiting update once its hour has come. Run by the scheduler on the backend and by a timer in sample mode. */
export async function publishScheduled(s: Store, a: { planId: string }): Promise<boolean> {
  const p = await s.getPlan(a.planId);
  if (!p || p.expiresAt <= s.now()) return false;
  const st = await readState(s, p);
  if (!st.updateAt || st.updateAt > s.now()) return false;
  await writeState(s, p, { updateAt: undefined });
  if (p.status !== "voting") return false;
  if (st.changedSince.length < MIN_CHANGES_TO_UPDATE) return false; // a change was taken back since the tap
  return (await publish(s, p, await s.entriesOf(p._id))).ok;
}

async function publish(s: Store, p: PlanRow, entries: EntryRow[]): Promise<ShowResult> {
  const round = p.round + 1;
  const st = await readState(s, p);
  // Price tiers are decided once, at the first showing: only when the group is bigger than 3 AND more than 3 have answered,
  // so a 4-person plan shown with 3 answers never prices (live review M1). Kept for every later update.
  const priced = st.priced ?? (p.settings.size > 3 && answers(entries).length > 3);
  const r = computePublish(p.settings, entries.map((e) => e.entry), [...CURATED_VENUES, ...(st.customVenues ?? [])], round, p.organiserHash, s.now(), priced);
  if (!r.ok) return { ok: false, error: "Couldn't show the options right now. Nothing was shared. Try again in a minute." };
  // Everyone who had saved counts as "in" this showing, including someone who skipped everything, so their later change
  // counts toward the two an update needs (live review L1). Vote-only rows aren't answers.
  const from = answers(entries).map((e) => e.memberHash);
  await writeState(s, p, { changedSince: [], publishedFrom: from, priced });
  if (p.published && samePlaces(r.published, p.published)) {
    // Nothing changed: keep the round and everyone's votes, and leave the plan row alone so open group pages get nothing.
    // The folded-in answers are marked counted on their own rows, which only their owners read (SECURITY-REVIEW-6 m3).
    for (const e of entries) if (e.updatedAt > p.publishedAt && !((e.countedAt ?? 0) >= e.updatedAt)) await s.patchEntry(e._id, { countedAt: s.now() });
    return { ok: true };
  }
  for (const v of await s.votesOf(p._id)) await s.remove("votes", v._id); // an update replaces the options whole; votes start again
  await s.patchPlan(p._id, { published: r.published, round, status: "voting", publishedAt: s.now() });
  return { ok: true };
}

/** The reply is the same whether or not the place fits anyone (AUDIT B1). */
export async function addPlace(s: Store, a: { organiserKey: string; place: unknown }): Promise<{ message: string }> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  const custom = (await readState(s, p)).customVenues ?? [];
  if (custom.length >= MAX_CUSTOM_VENUES) throw new UserError(`You can add up to ${MAX_CUSTOM_VENUES} places to a plan.`);
  // A random id, so option ids don't tell the group how many places were added (SECURITY-REVIEW m6).
  const venue = validateCustomVenue(a.place, `custom-${Math.random().toString(36).slice(2, 10)}`);
  const same = (n: string) => n.toLowerCase().replace(/\s+/g, " ").trim();
  if (custom.some((v) => same(v.name) === same(venue.name))) throw new UserError("That place is already on your list.");
  await writeState(s, p, { customVenues: [...custom, venue] });
  return { message: "Added. Places are checked when you show options." };
}

export async function lockPlan(s: Store, a: { organiserKey: string; optionId: string }): Promise<void> {
  const p = await livePlan(s, await s.planByOrganiser(await hashKey(a.organiserKey)));
  if (p.status === "final") throw new UserError("The plan is already locked.");
  if (planIsOver(p.settings.days, s.now())) throw new UserError("This plan's days have passed, so nothing can be locked now. Start a new plan with new days.");
  if (!p.published || !p.published.options.some((o) => o.id === a.optionId)) throw new UserError("Pick one of the places on the list.");
  // Majority is frozen at the lock, so a later deletion can't flip it (SECURITY-REVIEW-3 m2).
  // Only votes from people who answered count toward "Most votes", so vote-only throwaways can't claim it (SECURITY-REVIEW-4 m1).
  const counted = new Set(answers(await s.entriesOf(p._id)).map((e) => e.memberHash));
  const real = (await s.votesOf(p._id)).filter((v) => v.round === p.published!.round && v.optionId === a.optionId && counted.has(v.memberHash)).length;
  const by_majority = real * 2 > p.settings.size;
  await s.patchPlan(p._id, { status: "final", final: { option_id: a.optionId, window: p.published.window, by_majority } });
  await writeState(s, p, { updateAt: undefined });
}

async function removePlan(s: Store, p: PlanRow): Promise<void> {
  for (const v of await s.votesOf(p._id)) await s.remove("votes", v._id);
  for (const e of await s.entriesOf(p._id)) await s.remove("entries", e._id);
  const st = await s.stateOf(p._id);
  if (st) await s.remove("planState", st._id);
  await s.remove("plans", p._id);
}

export async function deletePlan(s: Store, a: { organiserKey: string }): Promise<void> {
  const p = await s.planByOrganiser(await hashKey(a.organiserKey));
  if (p) await removePlan(s, p);
}

export const PURGE_BATCH = 10; // with MAX_ENTRIES_PER_PLAN, at most about 4,000 rows per run; a full batch reschedules at once

/** Runs every hour (convex/crons.ts). Deletes plans, entries and votes 7 days after the plan was made. */
export async function purgeExpired(s: Store): Promise<number> {
  const counters = await s.purgeCounters(s.now() - 2 * 3600000, 500); // rate-limit counters older than two hours
  const old = await s.expiredPlans(s.now(), PURGE_BATCH);
  for (const p of old) await removePlan(s, p);
  // A full batch of either means there may be more: report a full batch so the caller runs again at once (SECURITY-REVIEW-6 m1).
  return counters >= 500 ? Math.max(old.length, PURGE_BATCH) : old.length;
}
