// The plan engine: everything the backend does with private entries, as pure functions.
// convex/plans.ts and web/src/localBackend.ts both call these, so sample mode and the real flow behave the same.

import { contextFromEntries, leakCheck } from "./leakcheck";
import { pool, type Entry, type PlanShape, type Window } from "./pool";
import { chooseOptions, toPublic, weekdayOf, type PublicOption, type Venue } from "./venues";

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
export function validateSettings(raw: unknown): PlanSettings {
  if (!raw || typeof raw !== "object") throw new Error("settings must be an object");
  const r = raw as Record<string, unknown>;
  const title = String(r.title ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const organiser_name = String(r.organiser_name ?? "").replace(/\s+/g, " ").trim().slice(0, 30);
  if (!title) throw new Error("Add what the plan is for.");
  if (!organiser_name) throw new Error("Add your first name.");
  const size = Number(r.size);
  if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) throw new Error(`Pick between ${MIN_SIZE} and ${MAX_SIZE} people.`);
  const days = Array.isArray(r.days) ? r.days.map(String) : [];
  if (days.length < 1 || days.length > 3 || days.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error("Pick one to three days.");
  const from_hour = Number(r.from_hour);
  const to_hour = Number(r.to_hour);
  const session_hours = Number(r.session_hours);
  if (![from_hour, to_hour, session_hours].every(Number.isInteger) || from_hour < 6 || to_hour > 24 || to_hour - from_hour < session_hours || session_hours < 1 || session_hours > 3)
    throw new Error("Check the times.");
  for (const text of [title, organiser_name]) {
    const r = leakCheck(text, { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] });
    if (!r.pass) throw new Error("Defuse keeps food, money and other limits private, so the plan's name can't mention them.");
  }
  return { title, organiser_name, size, days: [...new Set(days)].sort(), from_hour, to_hour, session_hours };
}

/** Checks an organiser-added place. Unknown price stays unknown: it never passes a budget check. */
export function validateCustomVenue(raw: unknown, id: string): Venue {
  if (!raw || typeof raw !== "object") throw new Error("place must be an object");
  const r = raw as Record<string, unknown>;
  const name = String(r.name ?? "").trim().slice(0, 60);
  const address = String(r.address ?? "").trim().slice(0, 100);
  if (!name) throw new Error("Add the place's name.");
  const price = r.typical_usd === null || r.typical_usd === undefined || r.typical_usd === "" ? null : Number(r.typical_usd);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 200)) throw new Error("Check the price.");
  const serves = Array.isArray(r.serves) ? r.serves.map((s) => String(s).toLowerCase().trim().slice(0, 30)).filter(Boolean).slice(0, 10) : [];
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

/**
 * Pools the entries, picks options and runs the leak check. Returns ok:false when the check fails as a whole
 * or cannot run, so the caller publishes nothing. A single option that fails the check is dropped like an excluded place.
 */
export function computePublish(settings: PlanSettings, entries: Entry[], venues: Venue[], round: number): PublishResult {
  try {
    const pooled = pool(entries, settings);
    const { chosen, excluded } = chooseOptions(venues, pooled);
    let options = chosen.map(toPublic);
    const window_label = pooled.window ? windowLabel(pooled.window) : null;
    const ctx = (shown: PublicOption[]) =>
      contextFromEntries(entries, excluded.map((v) => v.name), shown.map((o) => o.name), pooled.budget_cap ? [pooled.budget_cap] : []);
    options = options.filter((o) => leakCheck(publishedText({ options: [o], window_label: null }), ctx([o])).pass);
    const published: Published = { round, options, window: pooled.window, window_label, empty: options.length === 0 };
    if (!leakCheck(publishedText(published), ctx(options)).pass) return { ok: false };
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
