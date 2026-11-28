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
  try {
    localStorage.removeItem(K(groupKey));
  } catch {
    /* nothing stored */
  }
}
