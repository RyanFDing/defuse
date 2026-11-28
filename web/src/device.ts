// Keys this phone holds, per plan. Kept in localStorage so the group link opens your own answers again.
// Wrapped in try/catch: in a private window or with storage blocked, the page still works for this visit.

export interface DeviceKeys { memberKey?: string; organiserKey?: string; draft?: unknown }
const K = (groupKey: string) => `defuse.plan.${groupKey}`;
const memory = new Map<string, DeviceKeys>();

export function keysFor(groupKey: string): DeviceKeys {
  try {
    const raw = localStorage.getItem(K(groupKey));
    if (raw) return JSON.parse(raw);
  } catch {
    /* fall through to memory */
  }
  return memory.get(groupKey) ?? {};
}

export function saveKeys(groupKey: string, patch: Partial<DeviceKeys>): DeviceKeys {
  const next = { ...keysFor(groupKey), ...patch };
  for (const k of Object.keys(next) as (keyof DeviceKeys)[]) if (next[k] === undefined) delete next[k];
  memory.set(groupKey, next);
  try {
    localStorage.setItem(K(groupKey), JSON.stringify(next));
  } catch {
    /* memory only */
  }
  return next;
}

/** "Forget this plan on this phone": removes the keys, not the answers on the server. */
export function forget(groupKey: string) {
  memory.delete(groupKey);
  rememberAnswers(null);
  try {
    localStorage.removeItem(K(groupKey));
    clearVoteMarks(groupKey);
    sessionStorage.removeItem(`defuse.draft.${groupKey}`);
  } catch {
    /* nothing stored */
  }
}

/** The place this phone voted for and the last round it saw carry the group key: clear them with the answers (SECURITY-REVIEW-4 m2). */
export function clearVoteMarks(groupKey: string) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(`defuse.vote.${groupKey}.`) || k === `defuse.seen.${groupKey}`) localStorage.removeItem(k);
  } catch {
    /* nothing stored */
  }
}

// "Use my answers from last time" (PRO-BAR step 8): only if the person ticked "Remember", only on this phone, and without
// times (they're per plan) or the note. Forgetting any plan on this phone clears it too.
const LAST = "defuse.lastAnswers";
export interface LastAnswers { budget: unknown; avoid: string[]; diet: string[]; walk_min: unknown }
export function rememberAnswers(a: LastAnswers | null) {
  try {
    if (a) localStorage.setItem(LAST, JSON.stringify({ ...a, savedAt: Date.now() }));
    else localStorage.removeItem(LAST);
  } catch {
    /* not remembered */
  }
}
export function lastAnswers(): LastAnswers | null {
  try {
    const raw = localStorage.getItem(LAST);
    const a = raw ? JSON.parse(raw) : null;
    // Kept 30 days at most, so they don't outlive a shared phone's last user for long (SECURITY-REVIEW-3 m5).
    if (a && !(Date.now() - (a.savedAt ?? 0) < 30 * 86400000)) { localStorage.removeItem(LAST); return null; }
    return a;
  } catch {
    return null;
  }
}
