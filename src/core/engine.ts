// The plan engine: everything the backend does with private entries, as pure functions.
// convex/plans.ts and web/src/localBackend.ts both call these, so sample mode and the real flow behave the same.

import { UserError } from "./errors";
import { contextFromEntries, leakCheck } from "./leakcheck";
import { clean, pool, type Entry, type PlanShape, type Window } from "./pool";
import { FAMILIES } from "./lexicon";
import { chooseOptions, toPublic, weekdayOf, wordRe, type PublicOption, type Venue } from "./venues";
import { pacific } from "./time";

export const PLAN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // plans and entries delete themselves after 7 days
export const MAX_CUSTOM_VENUES = 5;
export const MIN_SIZE = 2;
export const MAX_SIZE = 12;

export interface PlanSettings extends PlanShape {
  title: string;
  organiser_name: string;
  size: number; // how many people, including the organiser
}

export interface Published {
  round: number;
  options: PublicOption[];
  window: Window | null; // the shared time, also shown as window_label; needed for the calendar file
  window_label: string | null;
  empty: boolean; // nothing fits: the group sees a neutral message, never a reason
}

export type PublishResult = { ok: true; published: Published } | { ok: false };

const DAY_NAMES: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function hourLabel(h: number): string {
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:00 ${h < 12 || h === 24 ? "AM" : "PM"}`;
}

export function dayLabel(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${DAY_NAMES[weekdayOf(iso)]}, ${MONTHS[m - 1]} ${d}`;
}

export function windowLabel(w: Window): string {
  return `${dayLabel(w.day)} · ${hourLabel(w.start)}–${hourLabel(w.end)}`;
}

/** Checks the organiser's settings. Text the organiser types reaches the group before anyone answers, so it is checked for limit words now. */
/** `now` (ms), when given, also checks every day falls before the plan deletes itself: today to 6 days ahead, Berkeley time (PRO-BAR M4). */
export function validateSettings(raw: unknown, now?: number): PlanSettings {
  if (!raw || typeof raw !== "object") throw new UserError("settings must be an object");
  const r = raw as Record<string, unknown>;
  const title = clean(String(r.title ?? "")).replace(/\s+/g, " ").trim().slice(0, 80);
  const organiser_name = clean(String(r.organiser_name ?? "")).replace(/\s+/g, " ").trim().slice(0, 30);
  if (!title) throw new UserError("Add what the plan is for.");
  if (!organiser_name) throw new UserError("Add your first name.");
  const size = Number(r.size);
  if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) throw new UserError(`Pick between ${MIN_SIZE} and ${MAX_SIZE} people.`);
  const days = Array.isArray(r.days) ? r.days.map(String) : [];
  const realDate = (d: string) => {
    const t = Date.parse(d + "T12:00:00Z");
    return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  };
  if (days.length < 1 || days.length > 3 || !days.every(realDate)) throw new UserError("Pick one to three days.");
  if (now !== undefined) {
    const today = Date.parse(pacific(now).date + "T12:00:00Z");
    const ahead = (d: string) => (Date.parse(d + "T12:00:00Z") - today) / 86400000;
    if (!days.every((d) => ahead(d) >= -1 && ahead(d) <= 6)) throw new UserError("Pick days in the next week: plans delete themselves 7 days after they're made.");
  }
  const from_hour = Number(r.from_hour);
  const to_hour = Number(r.to_hour);
  const session_hours = Number(r.session_hours);
  if (![from_hour, to_hour, session_hours].every(Number.isInteger) || from_hour < 6 || to_hour > 24 || to_hour - from_hour < session_hours || session_hours < 1 || session_hours > 3)
    throw new UserError("Check the times.");
  const limitWords = (text: string) => !leakCheck(text, { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] }).pass;
  if (limitWords(title)) throw new UserError(`Defuse keeps food, money and other limits private, so the plan's name can't include them. Try a name like "CS 61B study session".`);
  if (limitWords(organiser_name)) throw new UserError(`Defuse keeps food, money and other limits private, so please leave them out of your name. Just your first name is fine, like "Sam".`);
  return { title, organiser_name, size, days: [...new Set(days)].sort(), from_hour, to_hour, session_hours };
}

/** Checks an organiser-added place. Unknown price stays unknown: it never passes a budget check. */
export function validateCustomVenue(raw: unknown, id: string): Venue {
  if (!raw || typeof raw !== "object") throw new UserError("place must be an object");
  const r = raw as Record<string, unknown>;
  const name = clean(String(r.name ?? "")).replace(/\s+/g, " ").trim().slice(0, 60);
  const address = clean(String(r.address ?? "")).replace(/\s+/g, " ").trim().slice(0, 100);
  if (!name) throw new UserError("Add the place's name.");
  // The address can't be filtered like a menu, so it can't carry food, diet or money words (SECURITY-REVIEW m5).
  const foodWord = Object.values(FAMILIES).flat().some((w) => !/^\p{Extended_Pictographic}/u.test(w) && wordRe(w).test(address));
  if (foodWord || !leakCheck(address, { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] }).pass) throw new UserError("Leave food and price words out of the address.");
  const price = r.typical_usd === null || r.typical_usd === undefined || r.typical_usd === "" ? null : Number(r.typical_usd);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 200)) throw new UserError("Check the price: a number of dollars like 12, from 0 to 200.");
  const serves = Array.isArray(r.serves) ? r.serves.map((s) => clean(String(s)).toLowerCase().replace(/\s+/g, " ").trim().slice(0, 30)).filter(Boolean).slice(0, 10) : [];
  const free = price === 0;
  return {
    id, name, address: address || "Address not listed", kind: free ? "free" : "restaurant",
    typical_usd: price, price_estimate: false, serves, prominent: [], diet_options: [], meat_only: false,
    hours: null, hours_estimate: false, walk_min: null, walk_estimate: false, source_url: null, added_by_organiser: true,
  };
}

/** The text of a published plan, exactly as the group will read it. */
export function publishedText(p: Pick<Published, "options" | "window_label">): string {
  return [p.window_label ?? "", ...p.options.flatMap((o) => [o.name, o.address, o.price_label, o.walk_label, o.hours_label ?? ""])].join("\n");
}

/** The parts of a published plan that come from data (place names and addresses). Labels are fixed product text from closed lists. */
function dataText(p: Pick<Published, "options">): string {
  return p.options.flatMap((o) => [o.name, o.address]).join("\n");
}

/**
 * Pools the entries, picks options and runs the leak check. Returns ok:false when the check fails as a whole
 * or cannot run, so the caller publishes nothing. A single option that fails the check is dropped like an excluded place.
 */
export function computePublish(settings: PlanSettings, entries: Entry[], venues: Venue[], round: number, seed?: string, now?: number, priced?: boolean): PublishResult {
  try {
    const pooled = pool(entries, settings, now);
    const { chosen, excluded } = chooseOptions(venues, pooled, 3, seed);
    // No price tiers in groups of 3 or fewer (PRO-BAR M2). In bigger groups tiers always show: hiding them when they're all
    // "$" made their absence a signal, and the place names give prices away anyway (SECURITY-REVIEW-3 m1).
    let options = chosen.map((v) => toPublic(v, priced ?? settings.size > 3));
    const window_label = pooled.window ? windowLabel(pooled.window) : null;
    const ctx = (shown: PublicOption[]) =>
      contextFromEntries(entries, excluded.map((v) => v.name), shown.map((o) => o.name), pooled.budget_cap ? [pooled.budget_cap] : []);
    options = options.filter((o) => leakCheck(dataText({ options: [o] }), ctx([o])).pass);
    // The time label is built from numbers and day names; if it ever trips the check, publish the places without a time.
    const timeOk = !window_label || leakCheck(window_label, { ...ctx(options), terms: [] }).pass;
    const published: Published = { round, options, window: timeOk ? pooled.window : null, window_label: timeOk ? window_label : null, empty: options.length === 0 };
    if (!leakCheck(dataText(published), ctx(options)).pass) return { ok: false };
    return { ok: true, published };
  } catch {
    return { ok: false }; // if the check cannot run, post nothing
  }
}

/** Votes from earlier rounds don't count: an update replaces the options whole. */
export function tally(votes: { option_id: string; round: number }[], published: Published | null): Record<string, number> {
  const out: Record<string, number> = {};
  if (!published) return out;
  for (const o of published.options) out[o.id] = 0;
  for (const v of votes) if (v.round === published.round && v.option_id in out) out[v.option_id]++;
  return out;
}
