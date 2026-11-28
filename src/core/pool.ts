// Pooling for the web product. One private entry per person in, one pooled record out.
// The pooled record never leaves the server (or, in sample mode, the in-browser backend).

import { UserError } from "./errors";
import { ALIASES, DIETS, type Diet } from "./lexicon";
import { pacific } from "./time";

export type Budget = 0 | 10 | 15 | 20 | 25 | 30 | null; // 0 = free spots only, null = no limit / skipped
export type Walk = 5 | 10 | 15 | 25 | null;

export interface Entry {
  slots: Record<string, number[]> | null; // day ISO date -> hour starts free; null = skipped = free any time
  budget: Budget;
  avoid: string[];
  diet: Diet[];
  walk_min: Walk;
  note?: string;
}

export interface PlanShape {
  days: string[]; // ISO dates, in order
  from_hour: number; // earliest start, e.g. 10
  to_hour: number; // latest end, e.g. 22
  session_hours: number; // 1, 2 or 3
}

export interface Window {
  day: string;
  start: number;
  end: number;
}

export interface Pooled {
  budget_cap: Budget;
  exclude: string[];
  diets: Diet[];
  window: Window | null;
  max_walk: Walk;
  n: number;
}

export const BUDGETS: Exclude<Budget, null>[] = [0, 10, 15, 20, 25, 30]; // the site offers 0/10/15/25 (PRO-BAR M3); 20 and 30 stay valid for older answers and the chat agent
export const WALKS: Exclude<Walk, null>[] = [5, 10, 15, 25];

/** Lower-case, trim, and map common spellings to one canonical word ("Peanuts" -> "peanut"). */
export function canonical(item: string): string {
  const s = clean(item).toLowerCase().replace(/\s+/g, " ").trim();
  if (Object.hasOwn(ALIASES, s)) return ALIASES[s];
  const singular = s.replace(/(?<=[a-z]{3})s$/, "");
  return Object.hasOwn(ALIASES, singular) ? ALIASES[singular] : singular;
}

/** NFKC, and no invisible format characters (zero-width spaces and the like), which would slip past word matching. */
export function clean(s: string): string {
  return s.normalize("NFKC").replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, "");
}

// Words the product itself prints on the group page. An "avoid" word from this list would match the page's own labels.
const LABEL_WORDS = new Set(["am", "pm", "mon", "tue", "wed", "thu", "fri", "sat", "sun", "monday", "tuesday", "wednesday", "thursday", "friday",
  "saturday", "sunday", "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec", "about", "min", "minute", "walk",
  "sather", "gate", "free", "estimate", "price", "listed", "hour", "check", "opening", "place", "berkeley", "ca", "way", "ave", "st", "street"]);

/** Checks and cleans an entry from a browser. Throws on anything outside the allowed values. */
export function validateEntry(raw: unknown, plan: PlanShape): Entry {
  if (!raw || typeof raw !== "object") throw new UserError("entry must be an object");
  const r = raw as Record<string, unknown>;
  let slots: Entry["slots"] = null;
  if (r.slots !== null && r.slots !== undefined) {
    if (typeof r.slots !== "object") throw new UserError("slots must be an object");
    slots = {};
    for (const [day, hours] of Object.entries(r.slots as Record<string, unknown>)) {
      if (!plan.days.includes(day)) throw new UserError("unknown day");
      if (!Array.isArray(hours)) throw new UserError("hours must be a list");
      const hs = [...new Set(hours.map(Number))].sort((a, b) => a - b);
      if (hs.some((h) => !Number.isInteger(h) || h < plan.from_hour || h >= plan.to_hour)) throw new UserError("hour out of range");
      slots[day] = hs;
    }
  }
  const budget = r.budget ?? null;
  if (budget !== null && !BUDGETS.includes(budget as never)) throw new UserError("budget must be a listed band");
  const walk = r.walk_min ?? null;
  if (walk !== null && !WALKS.includes(walk as never)) throw new UserError("walk must be a listed value");
  const avoid = Array.isArray(r.avoid) ? r.avoid : [];
  if (avoid.length > 30 || avoid.some((a) => typeof a !== "string" || a.length > 40)) throw new UserError("avoid list too long");
  const diet = Array.isArray(r.diet) ? r.diet : [];
  if (diet.some((d) => !DIETS.includes(d as Diet))) throw new UserError("unknown diet");
  const note = typeof r.note === "string" ? r.note.slice(0, 500) : undefined;
  return {
    slots,
    budget: budget as Budget,
    avoid: [...new Set((avoid as string[]).map(canonical).filter((a) => a.length >= 3 && !LABEL_WORDS.has(a) && /^\p{L}[\p{L}\s'-]*$/u.test(a)))],
    diet: [...new Set(diet as Diet[])],
    walk_min: walk as Walk,
    ...(note ? { note } : {}),
  };
}

/**
 * The earliest block of `session_hours` consecutive hours inside everyone's free hours, trying the days in order.
 * A person who skipped times counts as free all day. Fixes pool.py's greedy overlap and missing day (docs/AUDIT.md gap 1).
 * With `now`, days already gone are skipped and today starts at the next full hour, Berkeley time (0700-review B1).
 */
export function sharedWindow(entries: Entry[], plan: PlanShape, now?: number): Window | null {
  const today = now === undefined ? null : pacific(now);
  for (const day of plan.days) {
    if (today && day < today.date) continue;
    const first = today && day === today.date ? Math.max(plan.from_hour, today.hour + 1) : plan.from_hour;
    const free = (h: number) =>
      entries.every((e) => e.slots === null || allDaysSkipped(e) || (e.slots[day] ?? []).includes(h));
    let run = 0;
    for (let h = first; h < plan.to_hour; h++) {
      run = free(h) ? run + 1 : 0;
      if (run >= plan.session_hours) return { day, start: h - plan.session_hours + 1, end: h + 1 };
    }
  }
  return null;
}

// An entry with a slots object but no hours on any day is treated as "skipped" too.
function allDaysSkipped(e: Entry): boolean {
  return e.slots !== null && Object.values(e.slots).every((hs) => hs.length === 0);
}

export function pool(entries: Entry[], plan: PlanShape, now?: number): Pooled {
  const budgets = entries.map((e) => e.budget).filter((b): b is Exclude<Budget, null> => b !== null);
  const walks = entries.map((e) => e.walk_min).filter((w): w is Exclude<Walk, null> => w !== null);
  return {
    budget_cap: budgets.length ? (Math.min(...budgets) as Budget) : null,
    exclude: [...new Set(entries.flatMap((e) => e.avoid))].sort(),
    diets: [...new Set(entries.flatMap((e) => e.diet))].sort() as Diet[],
    window: sharedWindow(entries, plan, now),
    max_walk: walks.length ? (Math.min(...walks) as Walk) : null,
    n: entries.length,
  };
}
