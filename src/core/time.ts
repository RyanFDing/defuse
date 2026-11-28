// Berkeley local time without Intl time zones (some server runtimes ship without full time-zone data).
// US rules since 2007: daylight time from the second Sunday of March, 2:00 local, to the first Sunday of November, 2:00 local.
// shortcut: Pacific time only; other campuses would need their own rules or Intl (docs/next/other-campuses.md).

const DAY = 86400000;

function nthSunday(year: number, month: number, n: number): number {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}

/** Offset of Berkeley local time from UTC, in hours (-7 in daylight time, -8 otherwise). */
export function pacificOffset(ms: number): number {
  const y = new Date(ms).getUTCFullYear();
  const start = Date.UTC(y, 2, nthSunday(y, 2, 2), 10); // 2:00 PST = 10:00 UTC
  const end = Date.UTC(y, 10, nthSunday(y, 10, 1), 9); // 2:00 PDT = 09:00 UTC
  return ms >= start && ms < end ? -7 : -8;
}

export interface LocalParts { date: string; hour: number; minute: number; weekday: number } // weekday: 0 = Sunday

export function pacific(ms: number): LocalParts {
  const d = new Date(ms + pacificOffset(ms) * 3600000);
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`, hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay() };
}

/** The UTC time of `hour`:00 Berkeley time on the local date `date` (YYYY-MM-DD). */
export function pacificToUtc(date: string, hour: number): number {
  const naive = Date.parse(date + "T00:00:00Z") + hour * 3600000;
  const guess = naive + 8 * 3600000;
  return naive - pacificOffset(guess) * 3600000;
}

export function timeLabel(ms: number): string {
  const { hour, minute } = pacific(ms);
  return `${((hour + 11) % 12) + 1}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** The next full hour after `ms`. Updates to the places land only on the hour, so their timing doesn't follow anyone's answer (PRO-BAR B2). */
export function nextFullHour(ms: number): number {
  return Math.floor(ms / 3600000) * 3600000 + 3600000;
}

/** Every day of the plan is before today, Berkeley time (QA-PASS-2 M2). */
export function planIsOver(days: string[], now: number): boolean {
  const today = pacific(now).date;
  return days.every((d) => d < today);
}

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export { DAY };
