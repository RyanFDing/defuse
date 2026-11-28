import { useState } from "preact/hooks";
import { dayLabel, hourLabel, MAX_SIZE, MIN_SIZE } from "../../src/core/engine";
import { newKey } from "../../src/core/keys";
import { errorText, type Backend } from "./backend";
import { saveKeys } from "./device";
import { isoDay } from "./sample";
import { Chip, Notice } from "./ui";

export function Create({ be, params }: { be: Backend; params: URLSearchParams }) {
  const [title, setTitle] = useState(params.get("title") ?? "");
  const [name, setName] = useState("");
  const [size, setSize] = useState(Math.min(MAX_SIZE, Math.max(MIN_SIZE, Number(params.get("size")) || 4)));
  const nextWeek = Array.from({ length: 7 }, (_, i) => isoDay(i));
  const [days, setDays] = useState<string[]>(nextWeek.slice(0, 3));
  const [from, setFrom] = useState(10);
  const [to, setTo] = useState(22);
  const [len, setLen] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggleDay = (d: string) =>
    setDays(days.includes(d) ? days.filter((x) => x !== d) : days.length >= 3 ? days : [...days, d].sort());

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const groupKey = newKey(), organiserKey = newKey(), memberKey = newKey();
    try {
      await be.createPlan({ groupKey, organiserKey, settings: { title, organiser_name: name, size, days, from_hour: from, to_hour: to, session_hours: len } });
      saveKeys(groupKey, { organiserKey, memberKey });
      location.hash = `#/g/${groupKey}`;
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const hours = Array.from({ length: 19 }, (_, i) => i + 6);
  return (
    <section class="card">
      <h1>Start a plan</h1>
      <form class="form" onSubmit={submit}>
        <label class="field">
          <span>What's it for?</span>
          <input required maxLength={80} value={title} placeholder="CS 61B study session" onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span>Your first name</span>
          <input required maxLength={30} autoComplete="given-name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <span class="hint">The group sees this so they know the link is from you.</span>
        </label>
        <div class="field">
          <span id="size-l">How many people, including you?</span>
          <div class="stepper" role="group" aria-labelledby="size-l">
            <button type="button" class="btn" aria-label="Fewer" onClick={() => setSize(Math.max(MIN_SIZE, size - 1))}>−</button>
            <output aria-live="polite">{size}</output>
            <button type="button" class="btn" aria-label="More" onClick={() => setSize(Math.min(MAX_SIZE, size + 1))}>+</button>
          </div>
          {size === 2 && <span class="hint">With two people, each of you may be able to guess the other's answers from which places show up. Defuse tells you both before you answer.</span>}
        </div>
        <details class="more">
          <summary>Change days and times ({days.map(dayLabel).join(", ")}, {hourLabel(from)}–{hourLabel(to)}, {len} h)</summary>
          <p class="hint">Pick up to three days.</p>
          <div class="chips">
            {nextWeek.map((d) => <Chip key={d} on={days.includes(d)} onClick={() => toggleDay(d)}>{dayLabel(d)}</Chip>)}
          </div>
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
          <div class="field"><span>How long</span>
            <div class="chips">{[1, 2, 3].map((n) => <Chip key={n} on={len === n} onClick={() => setLen(n)}>{n} hour{n > 1 ? "s" : ""}</Chip>)}</div>
          </div>
        </details>
        {error && <Notice tone="warn">{error}</Notice>}
        <button class="btn primary big" disabled={busy || days.length === 0}>{busy ? "Making the link…" : "Make the link"}</button>
        <p class="small">No account. The plan and everyone's answers delete themselves after 7 days.</p>
      </form>
    </section>
  );
}
