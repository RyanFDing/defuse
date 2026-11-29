// The sample run: a fictional group of four; three have answered, Drew answers late in the demo. Names and limits are made up.
import * as svc from "../../src/core/service";
import type { Store } from "../../src/core/service";
import { pacific } from "../../src/core/time";

export const SAMPLE = {
  groupKey: "SAMPLE-group-000000001",
  organiserKey: "SAMPLE-organiser-00001",
  people: [
    { name: "Alex", key: "SAMPLE-member-alex-001", says: "Up to $25. Not sushi. Free 5 to 10 PM." },
    { name: "Blake", key: "SAMPLE-member-blake-01", says: "Up to $10. Peanuts and tree nuts. Free 6 to 9 PM." },
    { name: "Casey", key: "SAMPLE-member-casey-01", says: "Up to $15. Vegetarian. Free after 6 PM." },
  ],
  fourth: { name: "Drew", key: "SAMPLE-member-drew-001", says: "No pizza for me." },
  caseyChange: "Actually, I won't walk more than 5 minutes.",
};

/** The date `offset` days from today, Berkeley time, whatever the phone's own time zone (0700-review m4). */
export function isoDay(offset: number, now = Date.now()): string {
  return new Date(Date.parse(pacific(now).date + "T00:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
}

const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

export async function seedSample(s: Store): Promise<void> {
  // Reseed once the sample's day is today or past, so a visit days later still has a day ahead to vote and lock (REGRESSION-REVIEW M5).
  const v = await svc.groupView(s, { groupKey: SAMPLE.groupKey });
  if (v && v.days.every((d) => d > isoDay(0))) return;
  await svc.deletePlan(s, { organiserKey: SAMPLE.organiserKey });
  const day = isoDay(1);
  await svc.createPlan(s, {
    groupKey: SAMPLE.groupKey,
    organiserKey: SAMPLE.organiserKey,
    settings: { title: "CS 61B study session", organiser_name: "Alex", size: 4, days: [day], from_hour: 12, to_hour: 23, session_hours: 2 },
  });
  const [a, b, c] = SAMPLE.people;
  await svc.saveEntry(s, { groupKey: SAMPLE.groupKey, memberKey: a.key, entry: { budget: 25, avoid: ["sushi"], slots: { [day]: range(17, 22) } } });
  await svc.saveEntry(s, { groupKey: SAMPLE.groupKey, memberKey: b.key, entry: { budget: 10, avoid: ["peanut", "tree nut"], slots: { [day]: range(18, 21) } } });
  await svc.saveEntry(s, { groupKey: SAMPLE.groupKey, memberKey: c.key, entry: { budget: 15, diet: ["vegetarian"], slots: { [day]: range(18, 23) } } });
  await svc.showOptions(s, { organiserKey: SAMPLE.organiserKey, confirmFew: true });
}

export const FOURTH_ENTRY = { avoid: ["pizza"] };
export const CASEY_CHANGED = { budget: 15, diet: ["vegetarian"], walk_min: 5 };
