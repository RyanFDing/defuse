import { useState } from "preact/hooks";
import { dayLabel, hourLabel } from "../../src/core/engine";
import type { Diet } from "../../src/core/lexicon";
import { canonical, type Budget, type Entry, type Walk } from "../../src/core/pool";
import type { GroupView } from "../../src/core/service";
import { Chip } from "./ui";

// PRO-BAR M3: an honest answer for someone who can spend nothing, and no word like "cheap". "or less" because a place
// priced exactly at the band still fits it.
const BUDGETS: { v: Budget; label: string }[] = [
  { v: 0, label: "Free" }, { v: 10, label: "$10 or less" }, { v: 15, label: "$15 or less" }, { v: 25, label: "$25 or less" }, { v: null, label: "Any price" },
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
  { v: 5, label: "5 min" }, { v: 10, label: "10 min" }, { v: 15, label: "15 min" }, { v: 25, label: "25 min" }, { v: null, label: "Any distance" },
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
  const [step, setStep] = useState(0);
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

  // One question per screen, written as a sentence; free times first so the money step doesn't stand out (PRO-BAR gap 6, M3).
  const steps = [
    { title: "I'm free", skip: "Skip means any time works for you, so the time may not suit you." },
    { title: "I'd rather keep it to", skip: "Skip means any price is fine for you. The group doesn't see what you pick." },
    { title: "I can't or won't eat", skip: "Skip means there's nothing to filter for." },
    { title: "I'll walk up to", skip: "Skip means any distance." },
    { title: "A note to yourself", skip: "Never shown to the group and not used for planning." },
  ];
  const last = step === steps.length - 1;
  const answered = [slots !== null, budget !== undefined, avoid.length + diet.length > 0 || !!other.trim(), walk !== undefined, !!note.trim()][step];
  const go = (n: number) => { setStep(n); requestAnimationFrame(() => document.getElementById("step-h")?.focus()); };

  return (
    <form class="form steps" onSubmit={submit}>
      <div class="progress" aria-hidden="true">{steps.map((_, i) => <span key={i} class={i === step ? "on" : i < step ? "done" : ""} />)}</div>
      <fieldset>
        <legend id="step-h" tabIndex={-1} class="sentence"><span class="sr-only">Question {step + 1} of {steps.length}: </span>{steps[step].title}</legend>
        {step === 0 && v.days.map((day) => (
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
        {step === 1 && (
          <div class="chips">
            {BUDGETS.map((b) => (
              <Chip key={String(b.v)} on={budget === b.v} onClick={() => setBudget(budget === b.v ? undefined : b.v)}>{b.label}</Chip>
            ))}
            <span class="hint chipnote">a person</span>
          </div>
        )}
        {step === 2 && (
          <>
            <div class="chips">
              {DIET_CHIPS.map((d) => <Chip key={d.v} on={diet.includes(d.v)} onClick={() => toggle(diet, d.v, setDiet)}>{d.label}</Chip>)}
              {AVOID_CHIPS.map((a) => <Chip key={a.v} on={avoid.includes(a.v)} onClick={() => toggle(avoid, a.v, setAvoid)}>{a.label}</Chip>)}
            </div>
            <label class="field">
              <span>Something else</span>
              <input type="text" value={other} maxLength={200} placeholder="e.g. mushrooms, coffee" onInput={(e) => setOther((e.target as HTMLInputElement).value)} />
            </label>
            <p class="hint strong">
              Defuse can only filter what you tell it. For a serious allergy, also tell the group or the place.
              {p.smallGroup && " An allergy is worth telling them directly."}
            </p>
          </>
        )}
        {step === 3 && (
          <div class="chips">
            {WALKS.map((w) => <Chip key={String(w.v)} on={walk === w.v} onClick={() => setWalk(walk === w.v ? undefined : w.v)}>{w.label}</Chip>)}
            <span class="hint chipnote">from campus</span>
          </div>
        )}
        {step === 4 && (
          <label class="field">
            <span class="sr-only">Note</span>
            <textarea rows={2} maxLength={500} value={note} placeholder="Optional" onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />
          </label>
        )}
        <p class="hint">{steps[step].skip}</p>
      </fieldset>

      <div class="actions">
        {last ? (
          <button key="save" class="btn primary big" type="submit" disabled={p.saving}>{p.saving ? "Saving…" : "Save my answers"}</button>
        ) : (
          <button key="next" class="btn primary big" type="button" onClick={() => go(step + 1)}>{answered ? "Next" : "Skip"}</button>
        )}
        <div class="row">
          {step > 0 && <button class="btn quiet" type="button" onClick={() => go(step - 1)}>Back</button>}
          {p.initial && !last && <button class="btn quiet" type="submit" disabled={p.saving}>Save now</button>}
          {p.onCancel && <button class="btn quiet" type="button" onClick={p.onCancel}>Cancel</button>}
        </div>
      </div>
    </form>
  );
}
