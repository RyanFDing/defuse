import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Agent, type AgentDeps } from "../../src/agent/agent";
import type { Action, Inbound, Person } from "../../src/agent/types";
import { newKey } from "../../src/core/keys";
import { sampleStoreOnce } from "./backend";
import { Spinner } from "./ui";
import { BASE } from "./util";

// A simulator for the group-chat agent: the real agent code (src/agent) runs in this browser.
// It is not connected to iMessage. The people are fictional.

const PEOPLE: Person[] = [
  { handle: "sim-alex", name: "Alex" },
  { handle: "sim-blake", name: "Blake" },
  { handle: "sim-casey", name: "Casey" },
  { handle: "sim-drew", name: "Drew" },
];
const GROUP = "sim-group";

interface Bubble { id: string; thread: string; from: string; text: string; ref?: string; reactions: string[]; at: number }

type Step = { as: string; to: "group" | "private"; text: string } | { skip: number; label: string } | { react: string; target: number };

// The sample conversation. Drew's and Casey's late private changes are the wordless moment:
// the group's options change, and nothing in the group says why.
const SCRIPT: Step[] = [
  { as: "sim-alex", to: "group", text: "defuse plan study session thursday" },
  { skip: 90_000, label: "A minute later" },
  { as: "sim-blake", to: "private", text: "after 6" },
  { as: "sim-blake", to: "private", text: "honestly like $10" },
  { as: "sim-blake", to: "private", text: "allergic to peanuts and tree nuts" },
  { as: "sim-casey", to: "private", text: "after 5 works" },
  { as: "sim-casey", to: "private", text: "up to $15" },
  { as: "sim-casey", to: "private", text: "vegetarian" },
  { as: "sim-alex", to: "private", text: "either" },
  { as: "sim-alex", to: "private", text: "no limit" },
  { as: "sim-alex", to: "private", text: "nothing" },
  { as: "sim-drew", to: "private", text: "after 6" },
  { as: "sim-drew", to: "private", text: "$20" },
  { as: "sim-drew", to: "private", text: "nothing" },
  { skip: 5 * 60_000, label: "A few minutes later" },
  { as: "sim-drew", to: "private", text: "wait, actually no dairy for me" },
  { as: "sim-casey", to: "private", text: "also I can't walk more than 5 min this week" },
  { skip: 70 * 60_000, label: "About an hour later: updates go out on the hour" },
  { as: "sim-blake", to: "group", text: "1" },
  { as: "sim-casey", to: "group", text: "1" },
  { as: "sim-drew", to: "group", text: "1" },
  { as: "sim-alex", to: "group", text: "1" },
];

const nameOf = (h: string) => (h === "defuse" ? "Defuse" : PEOPLE.find((p) => p.handle === h)?.name ?? h);

/** Noon today in Berkeley, whatever the viewer's time zone, so the simulator never runs into quiet hours. */
function noonToday(): number {
  const now = Date.now();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now));
  const h = Number(parts.find((p) => p.type === "hour")!.value), m = Number(parts.find((p) => p.type === "minute")!.value);
  return now + ((12 - h) * 60 - m) * 60_000;
}

export function SimPage() {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [privateOf, setPrivateOf] = useState("sim-blake");
  const [view, setView] = useState<"group" | "private">("group");
  const [as, setAs] = useState("sim-alex");
  const [draft, setDraft] = useState("");
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState("");
  const offset = useRef(noonToday() - Date.now());
  const nextId = useRef(0);
  const stop = useRef(false);

  useEffect(() => {
    sampleStoreOnce().then((store) => {
      const deps: AgentDeps = {
        store, now: () => Date.now() + offset.current, newKey, tapbacks: true,
        siteUrl: `${location.origin}${BASE}`,
      };
      setAgent(new Agent(deps));
    });
    return () => { stop.current = true; };
  }, []);

  const apply = (actions: Action[]) => {
    setBubbles((prev) => {
      let next = [...prev];
      for (const a of actions) {
        const thread = a.thread.kind === "group" ? GROUP : a.thread.id;
        if (a.type === "tapback") next = next.map((b) => (b.id === a.messageId ? { ...b, reactions: [...b.reactions, a.emoji] } : b));
        else next.push({ id: `d${++nextId.current}`, thread, from: "defuse", text: a.text, ref: a.ref, reactions: [], at: Date.now() + offset.current });
      }
      return next;
    });
  };

  const send = async (from: string, to: "group" | "private", text: string, reaction?: Inbound["reaction"]) => {
    if (!agent) return;
    const id = `u${++nextId.current}`;
    const thread = to === "group" ? GROUP : from;
    if (!reaction) setBubbles((b) => [...b, { id, thread, from, text, reactions: [], at: Date.now() + offset.current }]);
    const msg: Inbound = { id, thread: { kind: to, id: thread }, from, text, at: Date.now() + offset.current, ...(to === "group" ? { members: PEOPLE, membersComplete: true } : {}), ...(reaction ? { reaction } : {}) };
    apply(await agent.handle(msg));
  };

  const skip = async (ms: number, label: string) => {
    if (!agent) return;
    offset.current += ms;
    setNote(label);
    apply(await agent.tick());
  };

  const play = async () => {
    setPlaying(true);
    stop.current = false;
    for (const step of SCRIPT) {
      if (stop.current) break;
      await new Promise((r) => setTimeout(r, 900));
      if ("skip" in step) await skip(step.skip, step.label);
      else if ("react" in step) continue;
      else {
        if (step.to === "private") { setPrivateOf(step.as); setView("private"); } else setView("group");
        await send(step.as, step.to, step.text);
      }
    }
    setView("group");
    setPlaying(false);
  };

  const groupBubbles = useMemo(() => bubbles.filter((b) => b.thread === GROUP), [bubbles]);
  const privBubbles = useMemo(() => bubbles.filter((b) => b.thread === privateOf), [bubbles, privateOf]);

  if (!agent) return <Spinner label="Starting the simulator…" />;
  return (
    <div class="sim">
      <div class="banner strong" role="note">
        Simulator. This runs the real Defuse agent in your browser; it is not connected to iMessage. Alex, Blake, Casey and Drew are fictional. Places and prices are estimates.
      </div>
      <h1>Defuse in the group chat</h1>
      <p class="small">In this simulator, Defuse plans out loud in a group thread while it asks each fictional person privately what to plan around. It isn't connected to iMessage yet: that needs a line (see the setup guide in the repo).</p>
      <div class="row">
        {bubbles.length > 0 && !playing ? (
          <button class="btn primary" onClick={() => location.reload()}>Replay</button>
        ) : (
          <button class="btn primary" disabled={playing} onClick={play}>{playing ? "Playing…" : "Play the sample conversation"}</button>
        )}
        {playing && <button class="btn" onClick={() => { stop.current = true; }}>Stop</button>}
        <button class="btn quiet" disabled={playing} onClick={() => skip(10 * 60_000, "Ten minutes later")}>Skip 10 minutes</button>
        <button class="btn quiet" disabled={playing} onClick={() => location.reload()}>Start over</button>
      </div>
      <div class="tabs simtabs" role="group" aria-label="Which thread">
        <button aria-pressed={view === "group"} class={`tab${view === "group" ? " on" : ""}`} onClick={() => setView("group")}>Group chat</button>
        {PEOPLE.map((p) => (
          <button key={p.handle} aria-pressed={view === "private" && privateOf === p.handle} class={`tab${view === "private" && privateOf === p.handle ? " on" : ""}`} onClick={() => { setPrivateOf(p.handle); setView("private"); }}>
            {p.name} ↔ Defuse
          </button>
        ))}
      </div>
      {note && <p class="small sim-note" role="status">{note}</p>}
      <div class="phones">
        <Phone title="Study group (5)" sub="Alex, Blake, Casey, Drew, Defuse" bubbles={groupBubbles} me={as} active={view === "group"}
          onReact={(b) => b.ref && send(as, "group", "", { targetRef: b.ref, emoji: "👍" })} />
        <Phone title={`${nameOf(privateOf)} ↔ Defuse`} sub={`Private: the group doesn't see this thread`} bubbles={privBubbles} me={privateOf} active={view === "private"} />
      </div>
      <form class="composer" onSubmit={(e) => { e.preventDefault(); if (!draft.trim()) return; send(view === "private" ? privateOf : as, view, draft.trim()); setDraft(""); }}>
        <label class="field">
          <span>Type as</span>
          <select value={view === "private" ? privateOf : as} onChange={(e) => { const v = (e.target as HTMLSelectElement).value; setAs(v); if (view === "private") setPrivateOf(v); }}>
            {PEOPLE.map((p) => <option key={p.handle} value={p.handle}>{p.name}</option>)}
          </select>
        </label>
        <label class="field grow">
          <span>{view === "group" ? "To the group" : `Privately to Defuse (as ${nameOf(privateOf)})`}</span>
          <input value={draft} maxLength={300} placeholder={view === "group" ? "defuse plan dinner friday" : "up to $15, no dairy, free after 6"} onInput={(e) => setDraft((e.target as HTMLInputElement).value)} />
        </label>
        <button class="btn primary" disabled={playing}>Send</button>
      </form>
      <p class="small">Try: "are you a bot?", "who can see what I said?", "stop", saying a limit in the group by mistake, or tapping 👍 on one of Defuse's options in the group to vote.</p>
    </div>
  );
}

function Phone(p: { title: string; sub: string; bubbles: Bubble[]; me: string; active: boolean; onReact?: (b: Bubble) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [p.bubbles.length]);
  return (
    <section class={`phone${p.active ? " active" : ""}`} aria-label={p.title}>
      <header><strong>{p.title}</strong><span>{p.sub}</span></header>
      <div class="msgs" aria-live="polite" tabIndex={0}>
        {p.bubbles.length === 0 && <p class="small empty">No messages yet.</p>}
        {p.bubbles.map((b) => {
          const mine = b.from === p.me && b.from !== "defuse";
          const isLink = /^https?:\/\/\S+$/.test(b.text);
          return (
            <div key={b.id} class={`msg ${b.from === "defuse" ? "bot" : mine ? "mine" : "them"}`}>
              {!mine && <span class="who">{nameOf(b.from)}</span>}
              <div class="bubble">
                {isLink ? <a href={b.text} class="linkcard"><small>defuse.</small>Study session plan<small>Open the plan: place, time, calendar file</small></a> : b.text}
                {b.reactions.length > 0 && <span class="reactions" aria-label="Reactions">{b.reactions.join("")}</span>}
              </div>
              {b.ref && p.onReact && <button class="react" onClick={() => p.onReact!(b)} aria-label={`React 👍 to option`}>👍</button>}
            </div>
          );
        })}
        <div ref={end} />
      </div>
    </section>
  );
}
