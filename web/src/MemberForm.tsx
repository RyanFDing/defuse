import { useState } from "preact/hooks";
import { dayLabel, hourLabel } from "../../src/core/engine";
import type { Diet } from "../../src/core/lexicon";
import { canonical, type Budget, type Entry, type Walk } from "../../src/core/pool";
import type { GroupView } from "../../src/core/service";
import { Chip } from "./ui";

const BUDGETS: { v: Budget; label: string }[] = [
  { v: 10, label: "Up to $10" }, { v: 15, label: "Up to $15" }, { v: 20, label: "Up to $20" }, { v: 30, label: "Up to $30" },
  { v: 0, label: "Free spots only" }, { v: null, label: "No limit" },
];
const DIET_CHIPS: { v: Diet; label: string }[] = [
  { v: "vegetarian", label: "Vegetarian" }, { v: "vegan", label: "Vegan" }, { v: "halal", label: "Halal" },
  { v: "kosher", label: "Kosher" }, { v: "gluten-free", label: "Gluten-free" },
];
const AVOID_CHIPS: { v: string; label: string }[] = [
  { v: "peanut", label: "Peanuts" }, { v: "tree nut", label: "Tree nuts" }, { v: "dairy", label: "Dairy" }, { v: "egg", label: "Eggs" },
  { v: "shellfish", label: "Shellfish" }, { v: "fish", label: "Fish" }, { v: "soy", label: "Soy" }, { v: "sesame", label: "Sesame" },
  { v: "pork", label: "Pork" }, { v: "beef", label: "Beef" }, { v: "spicy", label: "Spicy food" }, { v: "sushi", label: "Sushi" },
];
const WALKS: { v: Walk; label: string }[] = [
  { v: 5, label: "5 min" }, { v: 10, label: "10 min" }, { v: 15, label: "15 min" }, { v: 25, label: "25 min" }, { v: null, label: "Any" },
];

export const EMPTY_ENTRY: Entry = { slots: null, budget: null, avoid: [], diet: [], walk_min: null };

export function MemberForm(p: {
  view: GroupView;
  initial: Entry | null;
  saving: boolean;
  smallGroup: boolean;
  onSave: (e: Entry) => void;
  onCancel?: () => void;
}) {
  const v = p.view;
  const init = p.initial ?? EMPTY_ENTRY;
  const [slots, setSlots] = useState<Record<string, number[]> | null>(init.slots);
  const [budget, setBudget] = useState<Budget | undefined>(p.initial ? init.budget : undefined);
  const [avoid, setAvoid] = useState<string[]>(init.avoid);
  const [diet, setDiet] = useState<Diet[]>(init.diet);
  const [walk, setWalk] = useState<Walk | undefined>(p.initial ? init.walk_min : undefined);
  const [other, setOther] = useState(init.avoid.filter((a) => !AVOID_CHIPS.some((c) => c.v === a)).join(", "));
  const [note, setNote] = useState(init.note ?? "");
  const hours = Array.from({ length: v.to_hour - v.from_hour }, (_, i) => v.from_hour + i);

  const toggleHour = (day: string, h: number) => {
    const cur = slots ?? {};
    const list = cur[day] ?? [];
    const next = list.includes(h) ? list.filter((x) => x !== h) : [...list, h].sort((a, b) => a - b);
    const out = { ...cur, [day]: next };
    setSlots(Object.values(out).every((l) => l.length === 0) ? null : out);
  };
  const toggle = <T,>(list: T[], x: T, set: (l: T[]) => void) => set(list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  const submit = (ev: Event) => {
    ev.preventDefault();
    const typed = other.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map(canonical);
    const chipAvoid = avoid.filter((a) => AVOID_CHIPS.some((c) => c.v === a));
    p.onSave({
      slots,
      budget: budget === undefined ? null : budget,
      avoid: [...new Set([...chipAvoid, ...typed])].slice(0, 30),
      diet,
      walk_min: walk === undefined ? null : walk,
      ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}),
    });
  };

  return (
    <form class="form" onSubmit={submit}>
      <fieldset>
        <legend>When are you free?</legend>
        <p class="hint">Tap each hour you could be there. Skip = free any time, so the time may not suit you.</p>
        {v.days.map((day) => (
          <div class="day" key={day}>
            <div class="daylabel">{dayLabel(day)}</div>
            <div class="chips">
              {hours.map((h) => (
                <Chip key={h} on={!!slots?.[day]?.includes(h)} onClick={() => toggleHour(day, h)} label={`${dayLabel(day)}, ${hourLabel(h)} to ${hourLabel(h + 1)}`}>
                  {hourLabel(h).replace(":00", "")}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>How much would you like to spend?</legend>
        <p class="hint">Per person. Skip = no limit, so pricier places may show.</p>
        <div class="chips">
          {BUDGETS.map((b) => (
            <Chip key={String(b.v)} on={budget === b.v} onClick={() => setBudget(budget === b.v ? undefined : b.v)}>
              {b.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Anything you can't or won't eat?</legend>
        <p class="hint">Skip = we can't filter for anything.</p>
        <div class="chips">
          {DIET_CHIPS.map((d) => (
            <Chip key={d.v} on={diet.includes(d.v)} onClick={() => toggle(diet, d.v, setDiet)}>
              {d.label}
            </Chip>
          ))}
          {AVOID_CHIPS.map((a) => (
            <Chip key={a.v} on={avoid.includes(a.v)} onClick={() => toggle(avoid, a.v, setAvoid)}>
              {a.label}
            </Chip>
          ))}
        </div>
        <label class="field">
          <span>Something else</span>
          <input type="text" value={other} maxLength={200} placeholder="e.g. mushrooms, coffee" onInput={(e) => setOther((e.target as HTMLInputElement).value)} />
        </label>
        <p class="hint strong">
          We can only filter what you tell us. For a serious allergy, also tell the group or the place.
          {p.smallGroup && " An allergy is worth telling them directly."}
        </p>
      </fieldset>

      <fieldset>
        <legend>How far will you walk from campus?</legend>
        <p class="hint">Skip = any distance.</p>
        <div class="chips">
          {WALKS.map((w) => (
            <Chip key={String(w.v)} on={walk === w.v} onClick={() => setWalk(walk === w.v ? undefined : w.v)}>
              {w.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>A note to yourself (optional)</legend>
        <label class="field">
          <span class="hint">Never shown to the group and not used for planning.</span>
          <textarea rows={2} maxLength={500} value={note} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />
        </label>
      </fieldset>

      <div class="actions">
        <button class="btn primary big" type="submit" disabled={p.saving}>
          {p.saving ? "Saving…" : "Save my answers"}
        </button>
        {p.onCancel && (
          <button class="btn quiet" type="button" onClick={p.onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
