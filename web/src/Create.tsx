import { Fragment } from "preact";
import { useState } from "preact/hooks";
import { dayLabel, hourLabel, MAX_SIZE, MIN_SIZE } from "../../src/core/engine";
import { newKey } from "../../src/core/keys";
import { errorText, type Backend } from "./backend";
import { saveKeys } from "./device";
import { isoDay } from "./sample";
import { pacific } from "../../src/core/time";
import { Chip, Notice } from "./ui";

export function Create({ be, params }: { be: Backend; params: URLSearchParams }) {
  const [title, setTitle] = useState(params.get("title") ?? "");
  const [name, setName] = useState(params.get("name") ?? "");
  const [size, setSize] = useState(Math.min(MAX_SIZE, Math.max(MIN_SIZE, Number(params.get("size")) || 4)));
  // Six days: plans delete themselves 7 days after they're made, so a later day could vanish before it happens (PRO-BAR M4).
  const nextDays = Array.from({ length: 6 }, (_, i) => isoDay(i));
  // Late in the day there's no 2-hour block left today, so don't pre-pick it (0700-review B1).
  const lateToday = pacific(Date.now()).hour + 1 + 2 > 22;
  const [days, setDays] = useState<string[]>(nextDays.slice(lateToday ? 1 : 0, lateToday ? 4 : 3));
  const [from, setFrom] = useState(10);
  const [to, setTo] = useState(22);
  const [len, setLen] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);

  // A fourth tap swaps out the earliest pick instead of doing nothing (PSYCH-PROBAR-2 #9).
  const toggleDay = (d: string) =>
    setDays(days.includes(d) ? days.filter((x) => x !== d) : [...(days.length >= 3 ? days.slice(1) : days), d].sort());

  // No block of this length left today: Today isn't offered, and a stale pick is refused (QA-PASS-4 m1).
  const todayOver = pacific(Date.now()).hour + 1 + len > to;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (todayOver && days.includes(nextDays[0])) { setError(`Not enough of today is left for ${len} hour${len > 1 ? "s" : ""}. Pick another day${len > 1 ? ", or a shorter length" : ""}.`); return; }
    setBusy(true);
    setError("");
    const groupKey = newKey(), organiserKey = newKey(), memberKey = newKey();
    const slowTimer = setTimeout(() => setSlow(true), 8000); // 0700-review M2
    try {
      await be.createPlan({ groupKey, organiserKey, settings: { title, organiser_name: name, size, days, from_hour: from, to_hour: to, session_hours: len } });
      saveKeys(groupKey, { organiserKey, memberKey });
      location.hash = `#/g/${groupKey}`;
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
    }
  };

  const hours = Array.from({ length: 19 }, (_, i) => i + 6);
  const chipDay = (d: string, i: number) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d));
  const summaryParts = [days.map((d) => { const i = nextDays.indexOf(d); return i < 2 ? chipDay(d, i) : dayLabel(d).split(",")[0]; }).join(", ") || "No days yet", `${len} h`, `${size} people`];
  return (
    <form class="create" onSubmit={submit}>
      <h1 class="sr-only">Start a plan</h1>
      <p class="eyebrow">What your group will see</p>
      <section class="card invite" aria-label="The plan">
        <label class="field">
          <span>What's it for?</span>
          <input class="title-input" onFocus={(e) => (e.target as HTMLInputElement).select()} required maxLength={80} value={title} placeholder="CS 61B study session" onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span>Your first name</span>
          <input required maxLength={30} autoComplete="given-name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <span class="hint">The group sees "{name.trim() || "Your name"} started a plan", so they know the link is from you.</span>
        </label>
      </section>

      <section class="card">
        <div class="field">
          <span id="days-l">Which days? Up to three.</span>
          <div class="chips" role="group" aria-labelledby="days-l">
            {nextDays.map((d, i) => (todayOver && i === 0 ? null : <Chip key={d} on={days.includes(d)} onClick={() => toggleDay(d)} label={dayLabel(d)}>{chipDay(d, i)}</Chip>))}
          </div>
          <span class="hint">Three days is the most; tapping a fourth swaps out the earliest. The next six days only: plans delete themselves 7 days after they're made.</span>
        </div>
        <div class="field">
          <span id="len-l">How long?</span>
          <div class="chips" role="group" aria-labelledby="len-l">{[1, 2, 3].map((n) => <Chip key={n} on={len === n} onClick={() => setLen(n)}>{n} hour{n > 1 ? "s" : ""}</Chip>)}</div>
        </div>
        <details class="more">
          <summary>Time of day: {hourLabel(from)}–{hourLabel(to)}</summary>
          <div class="grid2">
            <label class="field"><span>Earliest</span>
              <select value={from} onChange={(e) => setFrom(Number((e.target as HTMLSelectElement).value))}>
                {hours.filter((h) => h < to).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </label>
            <label class="field"><span>Latest</span>
              <select value={to} onChange={(e) => setTo(Number((e.target as HTMLSelectElement).value))}>
                {hours.filter((h) => h > from).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </label>
          </div>
          <p class="hint">Everyone marks the hours they're free inside this, and Defuse finds a time that works.</p>
        </details>
        <div class="field">
          <span id="size-l">How many people, including you?</span>
          <div class="stepper" role="group" aria-labelledby="size-l">
            <button type="button" class="btn" aria-label="Fewer" onClick={() => setSize(Math.max(MIN_SIZE, size - 1))}>−</button>
            <output aria-live="polite">{size}</output>
            <button type="button" class="btn" aria-label="More" onClick={() => setSize(Math.min(MAX_SIZE, size + 1))}>+</button>
          </div>
          {size === 2 && <span class="hint">With two people, each of you may be able to guess the other's answers from which places show up. Defuse tells you both before you answer.</span>}
        </div>
        {error && <Notice tone="warn">{error}</Notice>}
      </section>
      {slow && <Notice tone="warn">Still making the link. The connection may be slow. Keep this page open; it keeps trying.</Notice>}

      <div class="actionbar">
        <span class="summary" aria-live="polite">{days.length === 0 ? "Pick a day to make the link" : summaryParts.map((t, i) => <Fragment key={i}><span class="nowrap">{t}{i < summaryParts.length - 1 ? " ·" : ""}</span>{" "}</Fragment>)}</span>
        <button class="btn primary" disabled={busy || days.length === 0}>{busy ? "Making the link…" : "Make the link"}</button>
      </div>
    </form>
  );
}
