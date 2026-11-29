import { useEffect, useState } from "preact/hooks";
import { dayLabel, hourLabel } from "../../src/core/engine";
import type { Diet } from "../../src/core/lexicon";
import { canonical, type Budget, type Entry, type Walk } from "../../src/core/pool";
import type { GroupView } from "../../src/core/service";
import { Chip } from "./ui";
import { pacific } from "../../src/core/time";
import { lastAnswers, rememberAnswers } from "./device";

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
  /** Where this tab keeps a half-done form, so a reload doesn't lose it (QA-PASS-2 m9). */
  draftKey?: string;
}) {
  const v = p.view;
  const init = p.initial ?? EMPTY_ENTRY;
  const [d] = useState(() => readDraft(p.draftKey));
  const [slots, setSlots] = useState<Record<string, number[]> | null>(d ? d.slots : init.slots);
  const [budget, setBudget] = useState<Budget | undefined>(d ? d.budget : p.initial ? init.budget : undefined);
  const [avoid, setAvoid] = useState<string[]>(d ? d.avoid : init.avoid);
  const [diet, setDiet] = useState<Diet[]>(d ? d.diet : init.diet);
  const [walk, setWalk] = useState<Walk | undefined>(d ? d.walk : p.initial ? init.walk_min : undefined);
  const [other, setOther] = useState(d ? d.other : init.avoid.filter((a) => !AVOID_CHIPS.some((c) => c.v === a)).join(", "));
  const [note, setNote] = useState(init.note ?? "");
  const [step, setStep] = useState(d ? d.step : 0);
  useEffect(() => writeDraft(p.draftKey, { slots, budget, avoid, diet, walk, other, step }), [slots, budget, avoid, diet, walk, other, step]);
  const last = p.initial ? null : lastAnswers();
  const [remember, setRemember] = useState(false); // never pre-ticked: the next person on a shared phone shouldn't inherit it
  const [filled, setFilled] = useState(false);
  const useLast = () => {
    if (!last) return;
    if (last.budget !== undefined) setBudget(last.budget as Budget);
    setAvoid(last.avoid ?? []);
    setDiet((last.diet ?? []) as Diet[]);
    if (last.walk_min !== undefined) setWalk(last.walk_min as Walk);
    setOther((last.avoid ?? []).filter((a) => !AVOID_CHIPS.some((c) => c.v === a)).join(", "));
  };
  const hours = Array.from({ length: v.to_hour - v.from_hour }, (_, i) => v.from_hour + i);
  // Hours that have already started aren't offered, and a day that's over isn't shown (0700-review B1).
  const now = pacific(Date.now());
  const hoursOf = (day: string) => (day < now.date ? [] : day === now.date ? hours.filter((h) => h > now.hour) : hours);
  const openDays = v.days.filter((d) => hoursOf(d).length > 0);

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
    // Enter in a text box moves on, it doesn't save half the questions (QA-PASS-2 M1); "Save now" still saves.
    const by = (ev as SubmitEvent).submitter as HTMLElement | null;
    if (!lastStep && !by?.dataset.save) { go(step + 1); return; }
    const typed = other.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map(canonical);
    const chipAvoid = avoid.filter((a) => AVOID_CHIPS.some((c) => c.v === a));
    const allAvoid = [...new Set([...chipAvoid, ...typed])].slice(0, 30);
    writeDraft(p.draftKey, null);
    rememberAnswers(remember ? { budget: budget === undefined ? null : budget, avoid: allAvoid, diet, walk_min: walk === undefined ? null : walk } : null);
    p.onSave({
      slots,
      budget: budget === undefined ? null : budget,
      avoid: allAvoid,
      diet,
      walk_min: walk === undefined ? null : walk,
      ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}),
    });
  };

  // One question per screen, written as a sentence; free times first so the money step doesn't stand out (PRO-BAR gap 6, M3).
  const steps = [
    { title: "I'm free", skip: "Tap each hour you're free: 6 PM means 6 to 7. Skip if any time works for you." },
    { title: "Per person, I'd rather keep it to", skip: "Skip means any price is fine for you. The group doesn't see what you pick." },
    { title: "I can't or won't eat", skip: "Skip means there's nothing to filter for." },
    { title: "From campus, I'll walk up to", skip: "Skip means any distance." },
  ]; // no free-text note step: the one free-text field the operator could read, and it stretched "about a minute" (PSYCH-PROBAR-1 #5)
  const lastStep = step === steps.length - 1;
  const answered = [slots !== null, budget !== undefined, avoid.length + diet.length > 0 || !!other.trim(), walk !== undefined][step];
  const go = (n: number) => { setStep(n); requestAnimationFrame(() => document.getElementById("step-h")?.focus()); };

  return (
    <form class="form steps" onSubmit={submit}>
      {last && step === 0 && (
        <button type="button" class="btn quiet" onClick={() => { useLast(); setFilled(true); }}>Use my budget, food and distance from last time</button>
      )}
      <div class="progress" aria-hidden="true">{steps.map((_, i) => <span key={i} class={i === step ? "on" : i < step ? "done" : ""} />)}</div>
      <fieldset>
        <legend id="step-h" tabIndex={-1} class="sentence"><span class="sr-only">Question {step + 1} of {steps.length}: </span>{steps[step].title}</legend>
        {step === 0 && openDays.length > 0 && <button type="button" class="skip" onClick={() => go(1)}>{slots ? "Next question" : "Skip times"}</button>}
        {step === 0 && openDays.length === 0 && <p class="hint">All of this plan's times have passed. Tap Skip, or ask {v.organiser_name} to start a new plan.</p>}
        {step === 0 && openDays.map((day) => (
          <div class="day" key={day}>
            <div class="daylabel">{dayLabel(day)}</div>
            <div class="chips">
              {hoursOf(day).map((h) => (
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
          </div>
        )}
        {filled && step === 0 && <p class="hint">Your budget, food and distance are filled in from last time; the group doesn't see them. Check them, then add your times.</p>}
        {step === 1 && filled && <p class="hint">Filled in from last time. Change anything you like.</p>}
        {step === 1 && budget === 0 && <p class="hint strong">With Free, every place shown is free, so the group may guess someone picked it.</p>}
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
          </div>
        )}
        {!(step === 0 && openDays.length === 0) && <p class="hint">{steps[step].skip}</p>}
      </fieldset>

      {lastStep && (
        <label class="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember((e.target as HTMLInputElement).checked)} />
          <span>Remember my budget, food and distance on this phone for 30 days, so I don't retype them. Not my times. Anyone holding this phone could see them.</span>
        </label>
      )}
      <div class="actions">
        {lastStep ? (
          <button key="save" class="btn primary big" type="submit" disabled={p.saving}>{p.saving ? "Saving…" : "Save my answers"}</button>
        ) : (
          <button key="next" class="btn primary big" type="button" onClick={() => go(step + 1)}>{answered ? "Next" : "Skip"}</button>
        )}
        <div class="row">
          {step > 0 && <button class="btn quiet" type="button" onClick={() => go(step - 1)}>Back</button>}
          {p.initial && !lastStep && <button class="btn quiet" type="submit" data-save="1" disabled={p.saving}>Save now</button>}
          {p.onCancel && <button class="btn quiet" type="button" onClick={p.onCancel}>Cancel</button>}
        </div>
      </div>
    </form>
  );
}

// A half-done form lives in this tab's sessionStorage only: it's gone when the tab closes, and saving or cancelling clears it.
interface Draft { slots: Record<string, number[]> | null; budget: Budget | undefined; avoid: string[]; diet: Diet[]; walk: Walk | undefined; other: string; step: number }

export function hasDraft(key?: string): boolean {
  return !!readDraft(key);
}

function readDraft(key?: string): Draft | null {
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const x = JSON.parse(raw);
    return { ...x, budget: x.budget === "skip" ? undefined : x.budget, walk: x.walk === "skip" ? undefined : x.walk, step: Math.min(3, Math.max(0, Number(x.step) || 0)) };
  } catch {
    return null;
  }
}

export function writeDraft(key: string | undefined, d: Draft | null) {
  if (!key) return;
  try {
    if (!d) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ ...d, budget: d.budget === undefined ? "skip" : d.budget, walk: d.walk === undefined ? "skip" : d.walk }));
  } catch {
    /* storage blocked: no draft */
  }
}
