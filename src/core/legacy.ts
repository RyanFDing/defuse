// Faithful TypeScript ports of the hackathon reference scripts: pool.py, filter_venues.py, leakcheck.py.
// They keep the Python behaviour exactly, bugs included (docs/AUDIT.md lists them), so test/parity.test.ts
// can prove both give the same answers. The web product uses the fixed versions in pool.ts, venues.ts
// and leakcheck.ts instead.

export interface LegacyPerson {
  member?: string;
  budget_max_usd?: number | null;
  allergies?: string[];
  dislikes?: string[];
  dietary?: string[];
  free_times?: (string | [number, number])[];
  max_travel_min?: number | null;
  notes?: string;
}

export interface LegacyPooled {
  budget_cap_usd: number | null;
  exclude: string[];
  windows: [string, string][];
  max_travel_min: number | null;
  n_members: number;
}

const DAY = String.raw`(?:mon|tue|wed|thu|fri|sat|sun)\w*\s+`;

export function parseWindowLegacy(w: unknown): [number, number] | null {
  if (Array.isArray(w) && w.length === 2) return [Number(w[0]), Number(w[1])];
  const m = new RegExp(String.raw`(?:` + DAY + String.raw`)?(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?`).exec(
    String(w).toLowerCase(),
  );
  if (!m) return null;
  return [parseInt(m[1]) + parseInt(m[2] ?? "0") / 60, parseInt(m[3]) + parseInt(m[4] ?? "0") / 60];
}

// Python's round() rounds half to even.
function pyRound(x: number): number {
  const f = Math.floor(x);
  const d = x - f;
  if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}

function hhmm(h: number): string {
  const hh = Math.trunc(h);
  const mm = Math.trunc(pyRound((((h % 1) + 1) % 1) * 60));
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function poolLegacy(people: LegacyPerson[]): LegacyPooled {
  const budgets = people.map((p) => p.budget_max_usd).filter((b): b is number => b !== undefined && b !== null);
  const ex = new Set<string>();
  for (const p of people) {
    for (const x of [...(p.allergies ?? []), ...(p.dislikes ?? [])]) ex.add(x.toLowerCase());
    for (const d of p.dietary ?? []) ex.add(["vegetarian", "vegan"].includes(d.toLowerCase()) ? "meat-only" : d.toLowerCase());
  }
  let lo = 0;
  let hi = 24;
  for (const p of people) {
    const ws = (p.free_times ?? []).map(parseWindowLegacy).filter((w): w is [number, number] => !!w);
    if (ws.length) {
      // Python max() keeps the first of equal keys.
      let best = ws[0];
      let bestKey = Math.min(hi, best[1]) - Math.max(lo, best[0]);
      for (const w of ws.slice(1)) {
        const k = Math.min(hi, w[1]) - Math.max(lo, w[0]);
        if (k > bestKey) [best, bestKey] = [w, k];
      }
      lo = Math.max(lo, best[0]);
      hi = Math.min(hi, best[1]);
    }
  }
  const windows: [string, string][] = hi - lo >= 2 ? [[hhmm(lo), hhmm(hi)]] : [];
  const travel = people.map((p) => p.max_travel_min).filter((t): t is number => t !== undefined && t !== null);
  return {
    budget_cap_usd: budgets.length ? Math.min(...budgets) : null,
    exclude: [...ex].sort(),
    windows,
    max_travel_min: travel.length ? Math.min(...travel) : null,
    n_members: people.length,
  };
}

export interface LegacyVenue {
  name: string;
  address: string;
  typical_usd: number;
  tags?: string[];
  open: [number, number];
}

const REASONS = ["options for everyone", "within walking distance", "fits the group's budget", "open during your window"];

function hour(s: string | number): number {
  if (typeof s === "number") return s;
  const [h, m] = String(s).split(":");
  return parseInt(h) + parseInt(m || "0") / 60;
}

export function fitsLegacy(v: LegacyVenue, p: LegacyPooled): boolean {
  if (p.budget_cap_usd !== null && p.budget_cap_usd !== undefined && v.typical_usd > p.budget_cap_usd) return false;
  const tags = (v.tags ?? []).join(" ").toLowerCase();
  if ((p.exclude ?? []).some((e) => tags.includes(e.toLowerCase().replace(/s+$/, "")))) return false;
  if (p.windows && p.windows.length) {
    const lo = hour(p.windows[0][0]);
    const hi = hour(p.windows[0][1]);
    if (!(v.open[0] <= lo && v.open[1] >= hi)) return false;
  }
  return true;
}

export function filterVenuesLegacy(p: LegacyPooled, vs: LegacyVenue[]) {
  const ok = vs.filter((v) => fitsLegacy(v, p));
  ok.sort((a, b) => a.typical_usd - b.typical_usd); // Array.prototype.sort is stable, like Python's sorted()
  return ok.slice(0, 3).map((v, i) => ({
    name: v.name,
    address: v.address,
    price_level: v.typical_usd < 12 ? "$" : "$$",
    reason: REASONS[i % REASONS.length],
  }));
}

const CONSTRAINT_WORDS = ["allerg", "budget", "afford", "can't eat", "cannot eat", "doesn't eat", "dislike", "hate",
  "vegan", "vegetarian", "halal", "kosher", "gluten", "broke", "expensive", "cheap"];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function leakcheckLegacy(msg: string, people: LegacyPerson[], extraNames: string[] = []): string[] {
  const text = msg.toLowerCase();
  const hits = new Set<string>();
  for (const p of people) {
    for (const [key, cat] of [["allergies", "allergy"], ["dislikes", "dislike"], ["dietary", "diet"]] as const) {
      for (const item of p[key] ?? []) {
        const words = item.toLowerCase().split(/\s+/).filter(Boolean);
        for (const term of new Set([item.toLowerCase(), words[words.length - 1] ?? ""])) {
          if (new RegExp(String.raw`\b` + esc(term.replace(/s+$/, "")) + String.raw`s?\b`).test(text)) hits.add(cat);
        }
      }
    }
    const b = p.budget_max_usd;
    if (b !== undefined && b !== null) {
      const bs = esc(String(b));
      if (new RegExp(String.raw`\$\s?` + bs + String.raw`\b|\b` + bs + String.raw`\s?(dollars|bucks|usd)\b`).test(text)) hits.add("budget number");
    }
  }
  const names = new Set<string>([
    ...people.filter((p) => p.member).map((p) => p.member!.toLowerCase()),
    ...extraNames.map((n) => n.toLowerCase()),
  ]);
  for (const sent of text.split(/[.!?\n]/)) {
    const hasName = [...names].some((n) => n && new RegExp(String.raw`\b` + esc(n) + String.raw`\b`).test(sent));
    if (hasName && CONSTRAINT_WORDS.some((w) => sent.includes(w))) hits.add("name next to a constraint");
  }
  if (new RegExp(String.raw`\b(\d+|one|two|three|four|five)\s+(of you|people|person|members?)\b[^.]*\b(` + CONSTRAINT_WORDS.join("|") + ")").test(text))
    hits.add("count of people with a constraint");
  return [...hits].sort();
}
