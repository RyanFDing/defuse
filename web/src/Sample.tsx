import { useEffect, useState } from "preact/hooks";
import { resetSample, sampleBackendOnce, type Backend } from "./backend";
import { PlanPage } from "./Plan";
import { FOURTH_ENTRY, SAMPLE } from "./sample";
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
    await be.showOptions({ organiserKey: SAMPLE.organiserKey, confirmFew: true });
    setJoined(true);
    setTab("group");
    setBusy(false);
  };

  const tabs: [Tab, string][] = [["group", "What the group sees"], ["alex", "Alex, privately"], ["blake", "Blake, privately"], ["casey", "Casey, privately"], ["organiser", "Alex as organiser"]];
  return (
    <div class="sample">
      <div class="banner strong" role="note">
        Sample run with a fictional group. Alex, Blake and Casey are made up, and so are their answers. Prices and walk times are estimates.
      </div>
      <div class="tabs" role="tablist" aria-label="Whose screen">
        {tabs.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} class={`tab${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      {person && (
        <div class="card private">
          <p class="eyebrow">Only {person.name} sees this</p>
          <p>What {person.name} told Defuse: <em>{person.says}</em></p>
          <p class="small">Below is {person.name}'s phone. Nobody else can open these answers.</p>
        </div>
      )}
      {tab === "group" && (
        <div class="card private">
          <p class="eyebrow">Everyone in the group sees this</p>
          <p class="small">No names next to answers, no budgets, nothing about what was left out.</p>
          {!joined ? (
            <>
              <p>Try it: a fourth person, Drew, joins late and privately answers <em>"{SAMPLE.fourth.says}"</em></p>
              <button class="btn primary" disabled={busy} onClick={drewJoins}>{busy ? "Drew is answering…" : "Drew joins and answers privately"}</button>
            </>
          ) : (
            <Notice tone="ok">The places changed. Nothing on the page says why, or whose answer did it. (In a group this small, people can still guess that the newest person changed something. Defuse says so before anyone answers.)</Notice>
          )}
        </div>
      )}
      <PlanPage key={tab} be={be} groupKey={SAMPLE.groupKey} as={as} />
      <button class="btn quiet" onClick={() => { resetSample(); location.reload(); }}>Reset the sample</button>
    </div>
  );
}
