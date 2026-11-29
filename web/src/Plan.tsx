import { useCallback, useEffect, useId, useRef, useState } from "preact/hooks";
import { MAX_CUSTOM_VENUES } from "../../src/core/engine";
import { makeIcs } from "../../src/core/ics";
import { newKey } from "../../src/core/keys";
import type { Entry } from "../../src/core/pool";
import type { GroupView, MyEntry, OrganiserView } from "../../src/core/service";
import type { PublicOption } from "../../src/core/venues";
import { errorText, type Backend } from "./backend";
import { clearVoteMarks, forget, keysFor, rememberAnswers, saveKeys } from "./device";
import { hasDraft, MemberForm, writeDraft } from "./MemberForm";
import { CopyButton, Notice, Spinner } from "./ui";
import { download, finalMessage, link, shareLink, shareMessage } from "./util";
import { planIsOver, timeLabel } from "../../src/core/time";
import { dayRange } from "../../src/core/preview";

export interface PlanProps {
  be: Backend;
  groupKey: string;
  /** Sample run: fixed keys instead of this phone's, and which part of the page to show. */
  as?: { viewer: "group" | "member" | "organiser"; memberKey?: string; organiserKey?: string };
  onAfterDelete?: () => void;
}

export function PlanPage({ be, groupKey, as, onAfterDelete }: PlanProps) {
  const [view, setView] = useState<GroupView | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  const [tick, bump] = useState(0);
  const device = as ? { memberKey: as.memberKey, organiserKey: as.organiserKey } : keysFor(groupKey);

  useEffect(() => {
    setView(undefined);
    return be.watchGroup(groupKey, (v) => { setView(v); setLoadError(""); }, (e) => setLoadError(errorText(e)));
  }, [be, groupKey]);

  if (loadError && view === undefined) return <Notice tone="warn">{loadError}</Notice>;
  if (view === undefined) return <Spinner label="Opening the plan…" />;
  if (view === null)
    return (
      <section class="card empty-state">
        <h1>{be.mode === "sample" && !as ? "We can't find this plan from here" : "This plan has ended"}</h1>
        {be.mode === "sample" && !as ? (
          <p>This copy of Defuse has no server, so plans made on someone else's phone can't be opened here. If a friend sent you this, ask them for a link from a copy with a server.</p>
        ) : (
          <p>Plans delete themselves 7 days after they're made, or when the organiser deletes them. The link may also be incomplete: check you copied all of it.</p>
        )}
        <a class="btn primary" href="#/new">Start a new plan</a>
      </section>
    );

  const over = !as && planIsOver(view.days, Date.now()); // the sample reseeds itself once its day has passed (sample.ts)
  const showMember = !as || as.viewer !== "group";
  const isOrganiser = !!device.organiserKey && (!as || as.viewer === "organiser");
  const RESULTS = (
    <Results be={be} groupKey={groupKey} view={view} canVote={showMember} memberKey={showMember ? device.memberKey : undefined} organiserKey={isOrganiser ? device.organiserKey : undefined}
        onKey={(k) => { if (!as) saveKeys(groupKey, { memberKey: k }); bump((n) => n + 1); }} />
  );
  return (
    <div class="plan">
      <header class="planhead">
        <p class="eyebrow">{view.organiser_name} started a plan</p>
        <h1>{view.title}</h1>
        <p class="sub">{dayRange(view.days)} · near campus</p>
      </header>
      {loadError && <Notice tone="warn">{loadError} Showing what we had.</Notice>}
      {over && view.status !== "final" && (
        <section class="card">
          <h2>This plan's days have passed</h2>
          <p>No place was locked in. You can start a new plan with new days. Answers to this one delete themselves 7 days after it was made.</p>
          <a class="btn primary" href={`#/new?title=${encodeURIComponent(view.title)}&size=${view.size}`}>Start a new plan</a>
        </section>
      )}
      {isOrganiser && <OrganiserPanel over={over && view.status !== "final"} tick={tick} be={be} groupKey={groupKey} organiserKey={device.organiserKey!} memberKey={device.memberKey} view={view} sample={!!as} onDeleted={() => { if (!as) forget(groupKey); onAfterDelete?.(); }} />}
      {view.status === "final" && RESULTS}
      {showMember && <MemberPanel over={over} be={be} groupKey={groupKey} view={view} memberKey={device.memberKey} isOrganiser={isOrganiser} sample={!!as} onChanged={() => bump((n) => n + 1)} onKey={(k) => { if (!as) saveKeys(groupKey, { memberKey: k }); }} />}
      {view.status !== "final" && !over && RESULTS}
      <p class="footnote">Before anything goes to the group, we check it doesn't include anyone's private answers. <a href="#/about">How Defuse keeps answers private</a></p>
    </div>
  );
}

// ---------------- member ----------------

function MemberPanel(p: { over?: boolean; be: Backend; groupKey: string; view: GroupView; memberKey?: string; isOrganiser: boolean; sample: boolean; onKey: (k: string) => void; onChanged: () => void }) {
  const { view, be } = p;
  const [entry, setEntry] = useState<MyEntry | null | undefined>(p.memberKey ? undefined : null);
  const draftKey = p.sample ? undefined : `defuse.draft.${p.groupKey}`;
  const draftOk = view.status !== "final" && !p.over; // a leftover draft never reopens the form on a locked or past plan (REGRESSION-REVIEW m2)
  const [mode, setMode] = useState<"intro" | "later" | "form" | "saved">(() => (draftOk && hasDraft(draftKey) ? "form" : "intro"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState<"" | "collecting" | "voting">("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);
  const org = view.organiser_name;

  useEffect(() => {
    if (!p.memberKey) return;
    // Someone who only voted keeps the intro card, so the page doesn't jump under a second tap (QA-PASS-2 m2); someone who
    // saved with every question skipped still sees their saved card after a reload (1500-review M2).
    be.myEntry(p.memberKey).then((e) => { setEntry(e); if (e && !e.vote_only && !(draftOk && hasDraft(draftKey))) setMode("saved"); }, (e) => setError(errorText(e)));
  }, [be, p.memberKey]);
  const [counted, setCounted] = useState<boolean | null>(null);
  useEffect(() => {
    if (!p.memberKey) return;
    be.myStatus(p.memberKey).then((r) => setCounted(r ? r.counted : null), () => setCounted(null));
  }, [be, p.memberKey, view.round, mode]);

  // Move focus to the new section's heading when the mode changes (start, save, edit, cancel, delete), not on first load.
  const firstMode = useRef(true);
  useEffect(() => {
    if (firstMode.current) { firstMode.current = false; return; }
    document.getElementById(mode === "saved" ? "mine-h" : mode === "form" ? "form-h" : "intro-h")?.focus();
  }, [mode]);

  if (entry === undefined) return <Spinner label="Opening your answers…" />;

  const save = async (e: Entry) => {
    setSaving(true);
    setError("");
    // Keep the key before sending, so a save that lands on a flaky connection is never orphaned or duplicated on retry.
    const key = p.memberKey ?? newKey();
    if (!p.memberKey) p.onKey(key);
    const slowTimer = setTimeout(() => setError("Still saving… check your connection. Your answers aren't saved until you see \"Saved\"."), 8000);
    try {
      const r = await be.saveEntry({ groupKey: p.groupKey, memberKey: key, entry: e });
      setError("");
      setEntry(e);
      setMode("saved");
      setJustSaved(r.status === "voting" ? "voting" : "collecting");
      p.onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      clearTimeout(slowTimer);
      setSaving(false);
    }
  };

  const del = async () => {
    if (!p.memberKey) return;
    setSaving(true);
    try {
      await be.deleteEntry(p.memberKey);
      rememberAnswers(null); // "Delete my answers" also clears what this phone kept for next time
      try { sessionStorage.removeItem(`defuse.draft.${p.groupKey}`); } catch { /* nothing kept */ } // and any half-done form (SECURITY-REVIEW-5 m6)
      if (!p.sample) clearVoteMarks(p.groupKey);
      setEntry(null);
      setMode("intro");
      setConfirmDelete(false);
      setJustSaved("");
      p.onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  // After the lock nobody is asked to answer, including people who only voted or skipped everything (1500-review M1).
  // Delete and forget stay reachable on every card where this phone has something stored (REGRESSION-REVIEW M2, M3).
  const manage = (kind: "answers" | "vote") => (
    <>
      {!confirmDelete && <button class="btn quiet" onClick={() => setConfirmDelete(true)}>{kind === "vote" ? "Delete my vote" : "Delete my answers"}</button>}
      {confirmDelete && (
        <div class="confirm">
          <p>{kind === "vote" ? "Delete your vote? This can't be undone." : `Delete your answers? This can't be undone.${view.status === "voting" ? ` The places stay as they are until ${org} updates them.` : ""}`}</p>
          <div class="row">
            <button class="btn danger" disabled={saving} onClick={del}>Delete</button>
            <button class="btn quiet" onClick={() => setConfirmDelete(false)}>Keep {kind === "vote" ? "it" : "them"}</button>
          </div>
        </div>
      )}
      {p.memberKey && !p.sample && !p.isOrganiser && kind === "answers" && (
        <details class="more">
          <summary>Your private link</summary>
          <p class="small">Anyone with it can read and change your answers. Don't send it to the group.</p>
          <CopyButton kind="quiet" text={link(`/me/${p.groupKey}.${p.memberKey}`)}>Copy my private link</CopyButton>
        </details>
      )}
      {!p.sample && (
        <details class="more">
          <summary>On a shared phone or computer?</summary>
          <p class="small">This phone remembers your private link{p.isOrganiser ? " and your organiser controls" : ""} so you can come back. Forgetting removes {p.isOrganiser ? "both" : "it"} from this phone only. Your answers stay saved until you delete them above or the plan ends. {p.isOrganiser ? "Copy your organiser link first (under More) if you want to come back." : "Copy your private link first if you want to come back."}</p>
          {!confirmForget ? (
            <button class="btn quiet" onClick={() => setConfirmForget(true)}>Forget this plan on this phone…</button>
          ) : (
            <div class="row">
              <button class="btn" onClick={() => { forget(p.groupKey); location.reload(); }}>Forget it</button>
              <button class="btn quiet" onClick={() => setConfirmForget(false)}>Keep it</button>
            </div>
          )}
        </details>
      )}
      {error && <Notice tone="warn">{error}</Notice>}
    </>
  );
  const kind = entry?.vote_only ? "vote" : "answers";

  if (view.status === "final" && (!entry || blank(entry))) {
    if (!entry && p.isOrganiser) return null; // the organiser locked it; the final card above says so
    return (
      <section class="card">
        <p>{p.isOrganiser ? "The plan is locked." : `${org} has locked the plan. If something doesn't work for you, tell the group.`}</p>
        {entry && manage(kind)}
      </section>
    );
  }

  // A past plan: nothing to answer any more, but what's stored can still be deleted (REGRESSION-REVIEW M3).
  if (p.over && view.status !== "final") {
    if (!entry) return null;
    return (
      <section class="card mine" aria-labelledby="mine-h">
        <h2 id="mine-h" tabIndex={-1}>{kind === "vote" ? "Your vote" : "Your answers"}</h2>
        <p class="small">Saved until the plan deletes itself, 7 days after it was made, unless you delete {kind === "vote" ? "it" : "them"} now.</p>
        {manage(kind)}
      </section>
    );
  }

  // Someone who only voted, or skipped every question: nothing of theirs is "saved", so don't say so (0700-review M1).
  if (mode === "saved" && entry && blank(entry)) {
    return (
      <section class="card mine" aria-labelledby="mine-h">
        <h2 id="mine-h" tabIndex={-1}>Any time and place works for you</h2>
        {justSaved && <Notice tone="ok">Saved. The group can't see your answers.</Notice>}
        <p class="small">You haven't added any times or limits, like a food you skip. {view.status === "voting" ? `If something should be planned around, add it. It counts the next time ${org} updates the places.` : "If something should be planned around, add it."}</p>
        {view.status !== "final" && (
          <div class="row">
            <button class="btn" onClick={() => { setMode("form"); setJustSaved(""); }}>Add mine</button>
          </div>
        )}
        {manage("answers")}
      </section>
    );
  }

  if (mode === "saved" && entry) {
    return (
      <section class="card mine" aria-labelledby="mine-h">
        <h2 id="mine-h" tabIndex={-1}>Your answers are saved</h2>
        {justSaved === "collecting" && <Notice tone="ok">Saved. The group can't see your answers. They only see places that work for everyone.</Notice>}
        {justSaved === "voting" && <Notice tone="warn">Saved. The list below may still show places that don't fit your answers. They count the next time {p.isOrganiser ? "you update" : `${org} updates`} the places. You never have to vote for a place that doesn't suit you, and for a serious allergy, check the menu.</Notice>}
        <p class="small">{view.status === "final" ? "The group can't see your answers. The plan is locked, so they can't be changed. They're deleted with the plan, 7 days after it was made. For an allergy, tell the group directly." : "The group can't see them. You can see or change them from this phone or your private link."}</p>
        {view.status === "voting" && !justSaved && counted !== null && (
          <p class="small">{counted ? "The places on the page include your answers." : "The places on the page don't include your latest answers yet."}</p>
        )}
        {view.status !== "final" && (
          <div class="row">
            <button class="btn" onClick={() => { setMode("form"); setJustSaved(""); }}>Edit</button>
          </div>
        )}
        {manage("answers")}
      </section>
    );
  }

  const two = view.size === 2;
  const three = view.size === 3;
  if (mode === "intro" || mode === "later") {
    return (
      <section class="card intro" aria-labelledby="intro-h">
        <h2 id="intro-h" tabIndex={-1}>{p.isOrganiser ? "Now add your own" : mode === "later" ? "You haven't added yours. You still can." : "Add your times and anything to plan around"}</h2>
        {two ? (
          <p class="lead">
            {p.isOrganiser
              ? "With just two of you, the places on the page may hint at the other person's answers, and yours. You can answer anyway, skip anything, or just tell each other."
              : `With just two of you, ${org} may be able to guess your answers from which places show up. You can answer anyway, skip anything, or just tell each other.`}
          </p>
        ) : (
          <p class="lead">{p.isOrganiser ? "Your answers stay private from the group." : `The group only sees places that fit everyone. Your answers stay private from the group, including ${org}.`}</p>
        )}
        {view.status === "voting" && (
          <Notice tone="warn">{p.isOrganiser ? "The places on the page don't include your answers yet. They're added the next time you update the places." : `These places are already up. Yours count the next time ${org} updates them.`} For an allergy, say so in the chat now.</Notice>
        )}
        {three && <p>With only three of you, someone could sometimes guess an answer from which places show up.</p>}
        <div class="row">
          <button class="btn primary big" onClick={() => setMode("form")}>Add mine (about a minute)</button>
          {mode === "intro" && !p.isOrganiser && <button class="btn quiet" onClick={() => setMode("later")}>Not now</button>}
        </div>
        {mode === "later" && <p class="small">No problem. This link keeps working until the plan ends.</p>}
        <p class="small">No account. This plan deletes itself after 7 days. You can delete your answers any time. The site's operator can read answers. <a href="#/about">See About.</a></p>
        {entry && manage(kind)}
      </section>
    );
  }

  return (
    <section class="card" aria-labelledby="form-h">
      <h2 id="form-h" tabIndex={-1} class="sr-only">Your answers</h2>
      <p class="small">The group doesn't see this. Every part is optional.</p>
      {error && <Notice tone="warn">{error}</Notice>}
      <MemberForm view={view} initial={entry && !blank(entry) ? entry : null} saving={saving} smallGroup={view.size <= 3} onSave={save} draftKey={draftKey} onCancel={() => { writeDraft(draftKey, null); setMode(entry ? "saved" : "intro"); }} />
    </section>
  );
}

const blank = (e: Entry) => e.slots === null && e.budget === null && e.avoid.length === 0 && e.diet.length === 0 && e.walk_min === null;

// ---------------- organiser ----------------

function OrganiserPanel(p: { over?: boolean; tick: number; be: Backend; groupKey: string; organiserKey: string; memberKey?: string; view: GroupView; sample: boolean; onDeleted: () => void }) {
  const { be, view } = p;
  const [ov, setOv] = useState<OrganiserView | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "warn" | "ok"; text: string } | null>(null);
  const [confirmFew, setConfirmFew] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const groupLink = shareLink(p.groupKey, p.sample);

  // Read on page load and after each action, not live (AUDIT M4).
  const refresh = useCallback(() => be.organiserView(p.organiserKey).then(setOv, (e) => setMsg({ tone: "warn", text: errorText(e) })), [be, p.organiserKey]);
  useEffect(() => { refresh(); }, [refresh, view.round, view.status, p.tick]);

  if (ov === undefined) return <Spinner label="Opening your organiser view…" />;
  if (ov === null) return null;

  const show = async (force = false) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await be.showOptions({ organiserKey: p.organiserKey, confirmFew: force });
      if (r.ok && r.updateAt) { await refresh(); return; }
      if (r.ok) { setConfirmFew(null); await refresh(); }
      else if ("needsConfirm" in r) setConfirmFew(r.needsConfirm);
      else if ("needMore" in r)
        setMsg({ tone: "info", text: view.status === "voting"
          ? "Places update once at least two people's answers have changed, so no one person's answers stand out. Waiting for one more."
          : `Waiting for ${r.needMore === 1 ? "one more answer" : `${r.needMore} more answers`} before places can be shown, so nobody's answers stand out.` });
      else setMsg({ tone: "warn", text: r.error });
    } catch (e) {
      setMsg({ tone: "warn", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    setBusy(true);
    try {
      await be.deletePlan(p.organiserKey);
      p.onDeleted();
    } catch (e) {
      setMsg({ tone: "warn", text: errorText(e) });
      setBusy(false);
    }
  };

  const nudge = `Still need a few answers for ${view.title}. Takes about a minute: ${groupLink}`;
  if (p.over) {
    // Past plan: nothing to show, vote on or lock; deleting stays (PSYCH-RELAY-1100-2 M1).
    return (
      <section class="card organiser" aria-labelledby="org-h">
        <h2 id="org-h">You're the organiser</h2>
        {!confirmDelete ? (
          <button class="btn quiet danger-text" onClick={() => setConfirmDelete(true)}>Delete this plan now</button>
        ) : (
          <div class="confirm">
            <p>Delete the plan and everyone's answers now? This can't be undone.</p>
            <div class="row">
              <button class="btn danger" disabled={busy} onClick={del}>Delete everything</button>
              <button class="btn quiet" onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
          </div>
        )}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </section>
    );
  }
  return (
    <section class="card organiser" aria-labelledby="org-h">
      <h2 id="org-h">You're the organiser</h2>
      {view.status === "collecting" && <p>Paste this message in your group chat. Everyone answers privately on their own phone.</p>}
      {view.status === "final" ? (
        <>
          {view.final?.option && view.final.window_label ? (
            <>
              <p>The plan is locked. Tell the group where and when.</p>
              <CopyButton text={finalMessage(view.title, view.final.option.name, view.final.window_label, groupLink)} done="Copied. Paste it in the group chat.">Copy the plan for the group chat</CopyButton>
              <p class="small preview-line">“{finalMessage(view.title, view.final.option.name, view.final.window_label, "link")}”</p>
            </>
          ) : (
            <p>The place or time isn't set yet. Tell the group in the chat.</p>
          )}
        </>
      ) : (
        <>
          <CopyButton text={shareMessage(view.title, groupLink)} done="Copied. Paste it in the group chat.">Copy message for the group chat</CopyButton>
          <p class="small preview-line">“made a quick plan for {view.title}, add your times + anything to plan around (the group doesn't see your answers), takes a min → link”</p>
        </>
      )}
      <CopyButton kind="quiet" text={groupLink} done="Copied.">Copy just the link</CopyButton>
      {p.sample && <p class="small">Sample mode: this link only works in this browser.</p>}

      <div class="count">
        <strong>{ov.answered} of {view.size} answered</strong>
        <button class="btn quiet small" onClick={() => refresh()} disabled={busy}>Refresh</button>
      </div>
      {ov.full && <Notice tone="warn">This plan is full: it can't take more answers, far more than any group needs. If you didn't expect that, the link may have spread beyond your group. Start a new plan and send its link only to your group; people will need to answer again.</Notice>}

      {view.status === "collecting" && (
        <>
          <button class={`btn${ov.answered >= Math.min(3, view.size) ? " primary" : ""}`} disabled={busy} onClick={() => show(false)}>{busy ? "Working…" : "Show places to the group"}</button>
          {ov.answered < Math.min(3, view.size) && <p class="small">With fewer than {Math.min(3, view.size)} answers, the places can hint at what someone said, so it's worth waiting.</p>}
        </>
      )}
      {view.status === "voting" && ov.update_at && (
        <p class="small">Update set for {timeLabel(ov.update_at)}. The list changes then.</p>
      )}
      {view.status === "voting" && ov.new_answers && !ov.update_at && (
        ov.can_update ? (
          <>
            <p class="small">There are new answers since you showed the places.</p>
            <button class="btn primary" disabled={busy} onClick={() => show(false)}>{busy ? "Working…" : "Update places"}</button>
          </>
        ) : (
          <p class="small">There's a new answer. Places update once at least two people's answers have changed, so no one person's answers stand out.</p>
        )
      )}
      {view.status === "voting" && !ov.new_answers && <p class="small">When the group has voted, tap "Lock this place" on the winner.</p>}

      {confirmFew !== null && (
        <div class="confirm" role="alertdialog" aria-label="Few answers">
          {confirmFew >= view.size ? (
            <p>Everyone has answered. In a group of {confirmFew}, the places on the page could let you guess what a friend left out, like a food limit or a tight budget. Show the places?</p>
          ) : (
            <p>Only {confirmFew} answered. With this few, the places on the page can hint at what people said. Wait for more, or show anyway.{view.size > 3 && " The people who answered were told the group has " + view.size + " people, so they weren't warned it would be this small."}</p>
          )}
          <div class="row">
            <button class="btn" disabled={busy} onClick={() => show(true)}>{confirmFew >= view.size ? "Show the places" : "Show anyway"}</button>
            <button class="btn quiet" onClick={() => setConfirmFew(null)}>{confirmFew >= view.size ? "Not yet" : "Wait"}</button>
          </div>
        </div>
      )}
      {view.status === "voting" && view.empty && <Notice>Nothing on our list fits everyone. You can add a place you know, or pick a place in the chat.</Notice>}
      {view.status === "voting" && !view.empty && !view.window_label && <p class="small">No time works for the whole group, so the page will ask people to pick one in the chat.</p>}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {view.status !== "final" && <AddPlace be={be} organiserKey={p.organiserKey} left={ov.custom_places_left} />}


      <details class="more">
        <summary>More</summary>
        {view.status === "collecting" && <CopyButton kind="quiet" text={nudge}>Copy a nudge for the chat</CopyButton>}
        {!p.sample && (
          <>
            <p class="small">Keep this to yourself. Anyone with it can change or delete your plan and read your own answers.</p>
            <CopyButton kind="quiet" text={link(`/o/${p.groupKey}.${p.organiserKey}${p.memberKey ? "." + p.memberKey : ""}`)}>Copy my private link</CopyButton>
          </>
        )}
        {!confirmDelete ? (
          <button class="btn quiet danger-text" onClick={() => setConfirmDelete(true)}>Delete this plan</button>
        ) : (
          <div class="confirm">
            <p>Delete the plan and everyone's answers now? This can't be undone.</p>
            <div class="row">
              <button class="btn danger" disabled={busy} onClick={del}>Delete everything</button>
              <button class="btn quiet" onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
          </div>
        )}
      </details>
    </section>
  );
}

function AddPlace(p: { be: Backend; organiserKey: string; left: number }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("");
  const [serves, setServes] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (p.left <= 0) return <p class="small">You've added {MAX_CUSTOM_VENUES} places, the most a plan can have.</p>;
  const add = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await p.be.addPlace({ organiserKey: p.organiserKey, place: { name, address, typical_usd: price === "" ? null : Number(price), serves: serves.split(",").map((s) => s.trim()).filter(Boolean) } });
      setMsg(r.message);
      setName(""); setAddress(""); setPrice(""); setServes("");
    } catch (err) {
      setMsg(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <details class="more">
      <summary>Add a place you know</summary>
      <form class="form compact" onSubmit={add}>
        <label class="field"><span>Name</span><input required maxLength={60} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Address</span><input maxLength={100} value={address} onInput={(e) => setAddress((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Typical price per person in $ (leave empty if you don't know)</span><input inputMode="decimal" value={price} onInput={(e) => setPrice((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>What they serve (comma-separated)</span><input maxLength={200} value={serves} placeholder="e.g. coffee, sandwiches" onInput={(e) => setServes((e.target as HTMLInputElement).value)} /></label>
        <p class="small">Add a typical price if you know it, so Defuse can check the place against everyone's answers. Places are checked when you show options. {p.left} left.</p>
        <button class="btn" disabled={busy || !name.trim()}>{busy ? "Adding…" : "Add place"}</button>
        {msg && <p class="small" role="status">{msg}</p>}
      </form>
    </details>
  );
}

// ---------------- results (everyone) ----------------

const KIND: Record<string, string> = { cafe: "Café", restaurant: "Restaurant", free: "Free spot on campus" };

/** The place's meta line, with its last word kept next to "· Map" so the link never wraps onto a line by itself. */
const metaParts = (o: PublicOption) => [KIND[o.kind], o.kind === "free" ? null : o.price_label, o.walk_label, o.hours_label].filter(Boolean).join(" · ");
const metaLine = (o: PublicOption) => { const t = metaParts(o); const i = t.lastIndexOf(" "); return i < 0 ? "" : t.slice(0, i + 1); };
const lastWord = (o: PublicOption) => { const t = metaParts(o); return t.slice(t.lastIndexOf(" ") + 1); };

function Results(p: { be: Backend; groupKey: string; view: GroupView; canVote: boolean; memberKey?: string; organiserKey?: string; onKey: (k: string) => void }) {
  const { view } = p;
  const org = view.organiser_name;
  const placesH = useId(); // unique, since the desktop sample shows two plan pages side by side
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [confirmLock, setConfirmLock] = useState<string | null>(null);
  // "The places changed" only for someone who saw the earlier list on this device, not for a first visit (PSYCH-PROBAR-1 #9).
  const seenKey = `defuse.seen.${p.groupKey}`;
  const [seenRound] = useState<number | null>(() => { try { const v = localStorage.getItem(seenKey); return v === null ? null : Number(v); } catch { return null; } });
  useEffect(() => { if (view.round > 0) try { localStorage.setItem(seenKey, String(view.round)); } catch { /* fine */ } }, [seenKey, view.round]);
  // Vote counts are for the organiser only: a count points at whoever hasn't voted (PRO-BAR minor).
  // shortcut: a second organiserView read here, next to OrganiserPanel's; one shared read would be tidier.
  const [ov, setOv] = useState<OrganiserView | null>(null);
  const loadOv = useCallback(() => { if (p.organiserKey) p.be.organiserView(p.organiserKey).then(setOv, () => setOv(null)); }, [p.be, p.organiserKey]);
  useEffect(loadOv, [loadOv, view]);
  // A vote doesn't change the group's view, so on a live backend the organiser's counts are re-read every 20 seconds while voting (QA-PASS-4 M1).
  useEffect(() => {
    if (!p.organiserKey || view.status !== "voting") return;
    const t = setInterval(loadOv, 20000);
    return () => clearInterval(t);
  }, [loadOv, p.organiserKey, view.status]);
  // Keyboard focus moves into the lock check when it opens (QA-PASS-4 m2).
  useEffect(() => { if (confirmLock) requestAnimationFrame(() => (document.querySelector(".option .confirm .btn") as HTMLElement | null)?.focus()); }, [confirmLock]);
  const myVoteKey = `defuse.vote.${p.groupKey}.${view.round}`;
  const [myVote, setMyVote] = useState<string | null>(() => { try { return localStorage.getItem(myVoteKey); } catch { return null; } });
  useEffect(() => { try { setMyVote(localStorage.getItem(myVoteKey)); } catch { setMyVote(null); } }, [myVoteKey]);

  const vote = async (o: PublicOption) => {
    if (!p.canVote) { setErr("This view is read-only."); return; }
    setBusy(o.id); setErr("");
    try {
      let key = p.memberKey;
      if (!key) {
        // Voting without answering: save an empty answer (it changes nothing), then vote.
        key = newKey();
        await p.be.saveEntry({ groupKey: p.groupKey, memberKey: key, entry: {}, voteOnly: true });
        p.onKey(key);
      }
      await p.be.vote({ groupKey: p.groupKey, memberKey: key, optionId: o.id });
      setMyVote(o.id);
      try { localStorage.setItem(myVoteKey, o.id); } catch { /* fine */ }
      loadOv();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const lock = async (o: PublicOption) => {
    if (!p.organiserKey) return;
    setBusy(o.id); setErr("");
    try { await p.be.lockPlan({ organiserKey: p.organiserKey, optionId: o.id }); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };

  if (view.status === "final" && view.final) {
    const f = view.final;
    const o = f.option;
    const w = f.window;
    const ics = o && w ? makeIcs({ uid: `${p.groupKey.slice(0, 8)}-${view.round}`, title: view.title, location: `${o.name}, ${o.address}`, day: w.day, start: w.start, end: w.end }) : null;
    const gcal = o && w ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(view.title)}&dates=${w.day.replace(/-/g, "")}T${String(w.start).padStart(2, "0")}0000/${w.day.replace(/-/g, "")}T${String(w.end % 24).padStart(2, "0")}0000&ctz=America/Los_Angeles&location=${encodeURIComponent(`${o.name}, ${o.address}`)}` : null;
    return (
      <section class="card final" aria-labelledby="final-h">
        <p class="eyebrow">The plan</p>
        <h2 id="final-h">{o?.name ?? "Place to be decided"}</h2>
        <p class="when">{f.window_label ?? "Pick a time in the chat."}</p>
        {o && <p>{o.address} · <a href={o.map_url} target="_blank" rel="noopener noreferrer" aria-label={`Map of ${o.name}`}>Map</a></p>}
        {o?.hours_label && <p class="small">{o.hours_label}</p>}
        {o && <p class="small">{f.by_majority ? "Most votes in the group." : `Locked by ${org}.`}</p>}
        {ics && !planIsOver(view.days, Date.now()) && (
          <div class="row cal">
            <button class="btn primary" onClick={() => download("defuse-plan.ics", ics, "text/calendar")}>Add to calendar</button>
            <a class="btn" href={gcal!} target="_blank" rel="noopener noreferrer">Google Calendar</a>
          </div>
        )}
        <a class="btn outline next" href={`#/new?title=${encodeURIComponent(view.title)}&size=${view.size}${p.organiserKey ? `&name=${encodeURIComponent(org)}` : ""}`}>Plan the next one</a>
      </section>
    );
  }

  if (view.status === "collecting") {
    return (
      <section class="card muted" aria-labelledby={placesH}>
        <h2 id={placesH}>Places</h2>
        <p>Places show up here when {org} is ready.</p>
      </section>
    );
  }

  return (
    // The read-only group view only exists in the sample, beside a private view of the same list: name the two regions apart.
    <section class="card" aria-labelledby={p.canVote ? placesH : undefined} aria-label={p.canVote ? undefined : "Places that work for everyone, as the group sees them"}>
      <h2 id={placesH}>Places that work for everyone</h2>
      {view.change_notice && seenRound !== null && seenRound < view.round && <Notice>The places changed. Please vote on the new list.</Notice>}
      {ov && !view.empty && <p class="small"><strong>{ov.voted} of {view.size} voted</strong> · the group doesn't see this count</p>}
      <p class="when">{view.window_label ?? "Pick a time in the chat."}</p>
      {ov && !view.window_label && view.status === "voting" && (
        <p class="small">No hour block works for everyone on these days. You can pick a time in the chat, or start a new plan with other days.</p>
      )}
      {!view.empty && (
        <p class="caption">
          {view.options.some((o) => o.kind !== "free" && o.price_label)
            ? "Every place here fits the answers people have added so far. Prices, walk times and hours are estimates. Check before you go. $ is under $12 a person, $$ under $20."
            : "Every place here fits the answers people have added so far. Walk times and hours are estimates. Check before you go."}
        </p>
      )}
      {view.empty ? (
        <p>No places match yet. {org} is sorting it out.</p>
      ) : (
        <ol class="options">
          {view.options.map((o) => (
            <li key={o.id} class={`option${myVote === o.id ? " voted" : ""}`}>
              <h3 class="oname">{o.name}</h3>
              <p class="meta">
                {metaLine(o)}<span class="nowrap">{lastWord(o)} · <a href={o.map_url} target="_blank" rel="noopener noreferrer" aria-label={`Map of ${o.name}`}>Map</a></span>
              </p>
              <p class="addr">{o.address.replace(/, Berkeley, CA$/, "")}</p>
              <div class="row">
                <button class={`btn${myVote === o.id ? " primary" : ""}`} disabled={!!busy} aria-pressed={myVote === o.id} aria-label={myVote === o.id ? `Your vote: ${o.name}` : `Vote for ${o.name}`} onClick={() => vote(o)}>
                  {myVote === o.id ? "Your vote" : "Vote"}
                </button>
                {ov && <span class="votes">{ov.votes[o.id] ?? 0} {ov.votes[o.id] === 1 ? "vote" : "votes"}</span>}
                {p.organiserKey && confirmLock !== o.id && <button class="btn quiet" disabled={!!busy} aria-label={`Lock ${o.name} as the plan`} onClick={() => { loadOv(); setConfirmLock(o.id); }}>Lock this place…</button>}
              </div>
              {confirmLock === o.id && (
                <div class="confirm">
                  {ov && ov.voted < view.size ? (
                    <>
                      <p>{ov.voted} of {view.size} {ov.voted === 1 ? "has" : "have"} voted so far. Lock this place now? Nobody can vote after this.</p>
                      <div class="row">
                        <button class="btn primary" autoFocus onClick={() => setConfirmLock(null)}>Wait for votes</button>
                        <button class="btn" disabled={!!busy} onClick={() => lock(o)}>Lock it</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>Lock {o.name} for everyone? Nobody can vote after this.</p>
                      <div class="row">
                        <button class="btn primary" disabled={!!busy} onClick={() => lock(o)}>Lock it</button>
                        <button class="btn quiet" onClick={() => setConfirmLock(null)}>Not yet</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {err && <Notice tone="warn">{err}</Notice>}
    </section>
  );
}
