import { useEffect, useState } from "preact/hooks";
import { resetSample, sampleBackendOnce, sampleStoreOnce, type Backend } from "./backend";
import * as svc from "../../src/core/service";
import { hashKey } from "../../src/core/keys";
import { PlanPage } from "./Plan";
import { CASEY_CHANGED, FOURTH_ENTRY, SAMPLE, isoDay } from "./sample";
import { Notice, Spinner } from "./ui";

type Tab = "group" | "alex" | "blake" | "casey" | "organiser";

export function SamplePage() {
  const [be, setBe] = useState<Backend | null>(null);
  const [tab, setTab] = useState<Tab>("group");
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  // On a wide screen a private view sits beside the group's view, so both are visible at once (PRO-BAR Part 2 gap 10).
  const [wide, setWide] = useState(() => typeof matchMedia === "function" && matchMedia("(min-width: 960px)").matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia("(min-width: 960px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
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
    await be.showOptions({ organiserKey: SAMPLE.organiserKey, confirmFew: true }); // waits for the next full hour
    // The sample skips the wait: it moves the waiting update to now and publishes it, as the hour would.
    const s = await sampleStoreOnce();
    const plan = await s.planByGroup(await hashKey(SAMPLE.groupKey));
    const st = plan ? await s.stateOf(plan._id) : null;
    if (plan && st?.updateAt) { await s.patchState(st._id, { updateAt: s.now() }); await svc.publishScheduled(s, { planId: plan._id }); }
    setJoined(true);
    setTab("group");
    setBusy(false);
  };

  // Two levels (PRO-BAR gap 10): whose screen, then which person.
  const people: [Tab, string, string][] = [["alex", "Alex", "Alex, privately"], ["blake", "Blake", "Blake, privately"], ["casey", "Casey", "Casey, privately"], ["organiser", "Alex as organiser", "Alex as organiser"]];
  return (
    <div class="sample">
      <div class="banner strong" role="note">
        Sample run with a fictional group. Alex, Blake, Casey and Drew are made up, and so are their answers. Prices and walk times are estimates.
      </div>
      <div class="segmented" role="group" aria-label="Whose screen">
        <button aria-pressed={tab === "group"} class={tab === "group" ? "on" : ""} onClick={() => setTab("group")}>What the group sees</button>
        <button aria-pressed={tab !== "group"} class={tab !== "group" ? "on" : ""} onClick={() => tab === "group" && setTab("alex")}>A private view</button>
      </div>
      {tab !== "group" && (
        <div class="tabs fade" role="group" aria-label="Which person">
          {people.map(([t, label, aria]) => (
            <button key={t} aria-pressed={tab === t} aria-label={aria} class={`tab${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>{label}</button>
          ))}
        </div>
      )}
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
              <p class="eyebrow">Later that day</p>
              <p>Later, more answers come in privately and Alex taps Update. The list changes at the next full hour.</p>
              <button class="btn primary" disabled={busy} onClick={drewJoins}>{busy ? "Working…" : "Skip ahead to the hour"}</button>
            </div>
          ) : (
            <Notice tone="ok">The list changed on the hour. The page doesn't say why a place came or went. In a group this small, people can sometimes still guess.</Notice>
          )}
        </>
      )}
      {wide && tab !== "group" ? (
        <div class="side-by-side">
          <div>
            <p class="eyebrow">What the group sees</p>
            <PlanPage key={"group-side" + joined} be={be} groupKey={SAMPLE.groupKey} as={{ viewer: "group" }} />
          </div>
          <div>
            <p class="eyebrow">{person ? `${person.name}'s phone` : "Alex's phone, as organiser"}</p>
            <PlanPage key={tab + joined} be={be} groupKey={SAMPLE.groupKey} as={as} />
          </div>
        </div>
      ) : (
        <PlanPage key={tab + joined} be={be} groupKey={SAMPLE.groupKey} as={as} />
      )}
      <button class="btn quiet" onClick={() => { resetSample(); location.reload(); }}>Reset the sample</button>
    </div>
  );
}
