import { useEffect, useState } from "preact/hooks";
import { resetSample, sampleBackendOnce, type Backend } from "./backend";
import { PlanPage } from "./Plan";
import { CASEY_CHANGED, FOURTH_ENTRY, SAMPLE, isoDay } from "./sample";
import { Notice, Spinner } from "./ui";

type Tab = "group" | "alex" | "blake" | "casey" | "organiser";

export function SamplePage() {
  const [be, setBe] = useState<Backend | null>(null);
  const [tab, setTab] = useState<Tab>("group");
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { sampleBackendOnce().then(setBe); }, []);
  if (!be) return <Spinner label="Setting up the sample…" />;

  const person = SAMPLE.people.find((p) => p.name.toLowerCase() === tab);
  const as =
    tab === "group" ? { viewer: "group" as const }
    : tab === "organiser" ? { viewer: "organiser" as const, organiserKey: SAMPLE.organiserKey, memberKey: SAMPLE.people[0].key }
    : { viewer: "member" as const, memberKey: person!.key };

  const drewJoins = async () => {
    setBusy(true);
    await be.saveEntry({ groupKey: SAMPLE.groupKey, memberKey: SAMPLE.fourth.key, entry: FOURTH_ENTRY });
    const day = isoDay(1);
    await be.saveEntry({ groupKey: SAMPLE.groupKey, memberKey: SAMPLE.people[2].key, entry: { ...CASEY_CHANGED, slots: { [day]: Array.from({ length: 5 }, (_, i) => 18 + i) } } });
    await be.showOptions({ organiserKey: SAMPLE.organiserKey, confirmFew: true });
    setJoined(true);
    setTab("group");
    setBusy(false);
  };

  const tabs: [Tab, string][] = [["group", "What the group sees"], ["alex", "Alex, privately"], ["blake", "Blake, privately"], ["casey", "Casey, privately"], ["organiser", "Alex as organiser"]];
  return (
    <div class="sample">
      <div class="banner strong" role="note">
        Sample run with a fictional group. Alex, Blake, Casey and Drew are made up, and so are their answers. Prices and walk times are estimates.
      </div>
      <div class="tabs" role="group" aria-label="Whose screen">
        {tabs.map(([t, label]) => (
          <button key={t} aria-pressed={tab === t} class={`tab${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      {person && (
        <div class="card private">
          <p class="eyebrow">Nobody else in the group sees this</p>
          <p>What {person.name} told Defuse: <em>{person.says}</em></p>
          <p class="small">Below is {person.name}'s phone. The rest of the group can't open these answers.</p>
        </div>
      )}
      {tab === "group" && (
        <>
          <div class="card private">
            <p class="eyebrow">Everyone in the group sees the page below</p>
            <p class="small">No names next to answers, no budgets, nothing about what was left out.</p>
          </div>
          {!joined ? (
            <div class="card">
              <p class="eyebrow">Fictional: only Drew and Casey see this</p>
              <p>Drew, the fourth person, answers late and privately: <em>"{SAMPLE.fourth.says}"</em> Casey privately changes an answer: <em>"{SAMPLE.caseyChange}"</em></p>
              <p class="small">Places only update once at least two people's answers have changed, so no single answer stands out.</p>
              <button class="btn primary" disabled={busy} onClick={drewJoins}>{busy ? "Working…" : "They answer, then Alex taps Update places"}</button>
            </div>
          ) : (
            <Notice tone="ok">Alex tapped Update places. One place was swapped for another. Nothing on the page says why, or whose answer did it. Two answers changed, so it's harder to pin on one person (in a group this small, people can still guess).</Notice>
          )}
        </>
      )}
      <PlanPage key={tab} be={be} groupKey={SAMPLE.groupKey} as={as} />
      <button class="btn quiet" onClick={() => { resetSample(); location.reload(); }}>Reset the sample</button>
    </div>
  );
}
