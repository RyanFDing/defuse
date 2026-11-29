// A tiny seeded property-test helper (no new dependency). Each property runs `runs` cases from a fixed seed, so a failure
// prints the seed and case number and reruns the same way. Set PROP_SEED to try other seeds, PROP_RUNS for more cases.

export interface Rng {
  next(): number; // [0, 1)
  int(lo: number, hi: number): number; // inclusive
  pick<T>(xs: readonly T[]): T;
  bool(p?: number): boolean;
  subset<T>(xs: readonly T[], p?: number): T[];
}

export function rng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  const next = () => {
    // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r: Rng = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    bool: (p = 0.5) => next() < p,
    subset: (xs, p = 0.3) => xs.filter(() => next() < p),
  };
  return r;
}

export const SEED = Number(process.env.PROP_SEED ?? 20261128);
export const RUNS = Number(process.env.PROP_RUNS ?? 300);

/** Runs `body` on `runs` seeded cases; on failure, rethrows with the seed and case so it can be replayed. */
export async function forAll(name: string, body: (r: Rng, i: number) => void | Promise<void>, runs = RUNS): Promise<void> {
  for (let i = 0; i < runs; i++) {
    const seed = (SEED * 1000003 + i * 7919) >>> 0;
    try {
      await body(rng(seed), i);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new Error(`property "${name}" failed on case ${i} (PROP_SEED=${SEED}, case seed ${seed}): ${msg}`);
    }
  }
}
