// Venue filter for the web product. Fixes filter_venues.py's substring matching, inverted diets,
// unused walking limit and unknown prices (docs/AUDIT.md gaps 2-6).

import { FAMILIES, type Diet } from "./lexicon";
import type { Pooled, Window } from "./pool";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface Venue {
  id: string;
  name: string;
  address: string;
  kind: "cafe" | "restaurant" | "free";
  typical_usd: number | null; // null = price not listed: never passes a budget check
  price_estimate: boolean;
  serves: string[];
  prominent: string[]; // canonical avoid keys central to the menu, e.g. "peanut", "fish", "dairy"
  diet_options: Diet[]; // only where a source says so
  meat_only: boolean;
  hours: Partial<Record<Weekday, [number, number][]>> | null; // null = hours not listed
  hours_estimate: boolean;
  walk_min: number | null; // from Sather Gate
  walk_estimate: boolean;
  source_url: string | null;
  added_by_organiser?: boolean;
}

export interface PublicOption {
  id: string;
  name: string;
  address: string;
  kind: Venue["kind"];
  /** null in groups of 3 or fewer: a price band there lets people work out the lowest limit (PRO-BAR M2). */
  price_label: string | null;
  walk_label: string;
  hours_label: string | null;
  map_url: string;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const wordRe = (w: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}($|[^\\p{L}\\p{N}])`, "iu");

/** Every word that means `key` on a menu, including the key itself. */
export function familyOf(key: string): string[] {
  return [...new Set([key, ...(Object.hasOwn(FAMILIES, key) ? FAMILIES[key] : [])])];
}

export function weekdayOf(isoDate: string): Weekday {
  const d = new Date(isoDate + "T12:00:00Z").getUTCDay();
  return (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const)[d];
}

function avoids(v: Venue, key: string): boolean {
  if (v.kind === "free") return false; // people bring their own food
  if (v.prominent.includes(key)) return true;
  const text = [v.name, ...v.serves].join(" | ");
  return familyOf(key).some((w) => wordRe(w).test(text));
}

function dietOk(v: Venue, d: Diet): boolean {
  if (v.kind === "free") return true;
  if (d === "vegetarian" || d === "vegan") return !v.meat_only && (d === "vegetarian" || v.diet_options.includes("vegan") || v.diet_options.includes("vegetarian"));
  return v.diet_options.includes(d); // halal, kosher, gluten-free: only where a source says so
}

function openFor(v: Venue, w: Window): boolean {
  if (!v.hours) return true; // shown with "check opening hours"
  const spans = v.hours[weekdayOf(w.day)] ?? [];
  return spans.some(([a, b]) => a <= w.start && b >= w.end);
}

export function fits(v: Venue, p: Pooled): boolean {
  if (p.budget_cap !== null) {
    if (p.budget_cap === 0 && v.kind !== "free") return false;
    if (v.typical_usd === null || v.typical_usd > p.budget_cap) return false; // unknown price never passes
  }
  if (p.exclude.some((k) => avoids(v, k))) return false;
  if (!p.diets.every((d) => dietOk(v, d))) return false;
  if (p.window && !openFor(v, p.window)) return false;
  if (p.max_walk !== null && (v.walk_min === null || v.walk_min > p.max_walk)) return false;
  return true;
}

/** $ under $12 a person, $$ under $20, $$$ above: tier edges that are never one of the answer bands (0/10/15/25). */
export function priceLabel(v: Venue): string {
  if (v.kind === "free") return "Free";
  if (v.typical_usd === null) return "Price not listed";
  return v.typical_usd < 12 ? "$" : v.typical_usd < 20 ? "$$" : "$$$";
}

/** One caption over the list covers estimates (PRO-BAR gap 9), so labels carry no "(estimate)" pills. */
export function toPublic(v: Venue, showPrice = true): PublicOption {
  return {
    id: v.id,
    name: v.name,
    address: v.address,
    kind: v.kind,
    price_label: showPrice || v.kind === "free" ? priceLabel(v) : null,
    walk_label: v.walk_min === null ? "Walk time not listed" : `${v.walk_min} min walk`,
    hours_label: v.hours === null ? "Check opening hours" : null,
    map_url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${v.name}, ${v.address}`),
  };
}

/**
 * Up to three food places (seeded order when a seed is given, shown cheapest first) and one free spot that fit everyone.
 * Returns the chosen venues and the ones that did not fit (for the leak check's excluded-place list).
 */
export function chooseOptions(venues: Venue[], p: Pooled, maxFood = 3, seed?: string): { chosen: Venue[]; excluded: Venue[] } {
  const ok = venues.filter((v) => fits(v, p));
  const excluded = venues.filter((v) => !ok.includes(v));
  const byCost = (a: Venue, b: Venue) => (a.typical_usd ?? 99) - (b.typical_usd ?? 99) || (a.walk_min ?? 99) - (b.walk_min ?? 99) || a.name.localeCompare(b.name);
  // With a seed, places are taken in a fixed per-plan order that members can't compute (the seed comes from the organiser's key),
  // so the shown list isn't a lookup table of the group's limits for anyone holding the public venue list (VERDICT.md, SECURITY-REVIEW m6).
  const order = seed ? (a: Venue, b: Venue) => fnv(seed + a.id) - fnv(seed + b.id) : byCost;
  const food = ok.filter((v) => v.kind !== "free").sort(order).slice(0, maxFood);
  const free = ok.filter((v) => v.kind === "free").sort(order).slice(0, food.length ? 1 : 2);
  return { chosen: [...food.sort(byCost), ...free], excluded };
}

/** FNV-1a, 32-bit: a fast, stable hash for ordering, not for security. */
function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
