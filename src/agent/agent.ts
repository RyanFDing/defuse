// The Defuse group-chat agent. Text in, bubbles and tapbacks out. It keeps no rules of its own:
// pooling, filtering, publishing and the leak check are src/core (the same code as the web product),
// and plans are the same backend records, so every iMessage plan also has a web page.

import { validateSettings } from "../core/engine";
import { deriveKey } from "../core/keys";
import { contextFromEntries, leakCheck } from "../core/leakcheck";
import { validateEntry, type Entry, type PlanShape } from "../core/pool";
import * as svc from "../core/service";
import type { Store } from "../core/service";
import { nextFullHour, pacific, pacificToUtc, timeLabel, WEEKDAY_SHORT } from "../core/time";
import { daysFor, intentOf, parseLimits } from "./parse";
import type { Action, Inbound, Person, ThreadKind } from "./types";
import { W } from "./words";

export interface AgentDeps {
  store: Store;
  now(): number;
  newKey(): string;
  /** If set, every key is derived from this secret (HMAC) and none is stored in the agent's state. Use it wherever the state is stored on a server. */
  keySecret?: string;
  /** Where the web product lives, e.g. "https://www.rding.dev/defuse/". */
  siteUrl: string;
  tapbacks: boolean;
  tz?: string;
  /** Optional model reader for free text. Its output is validated like any entry; it never sees anyone else's answers. */
  model?: (text: string, plan: PlanShape) => Promise<Partial<Entry> | null>;
  /** Caps on model calls (IMESSAGE.md I4). */
  modelCaps?: { perPlan: number; perDay: number };
}

export interface AgentPlan {
  id: string;
  group: string; // group thread id
  groupKey: string; // "" when keys are derived from keySecret
  organiserKey: string; // "" when keys are derived
  organiser: string; // handle
  title: string;
  settings: PlanShape & { size: number };
  members: Person[];
  memberKeys: Record<string, string>; // handle -> member key, or handle -> "" when keys are derived; agent-private
  contacted: Record<string, number>;
  answered: Record<string, boolean>;
  movedToPrivate: Record<string, boolean>;
  followedUp: Record<string, boolean>;
  asked: Record<string, ("spend" | "food")[]>;
  status: "collecting" | "voting" | "final" | "cancelled";
  round: number;
  optionRefs: Record<string, string>; // message ref -> option id
  optionOrder: string[];
  voteClosesAt: number | null;
  postDueAt?: number | null; // everyone answered: places go up a few minutes later
  membersComplete?: boolean; // the transport gave the whole group (Mac), not just people who spoke (relay)
  createdAt?: number;
  changers?: string[]; // people who changed answers after the places went up; told privately once an update includes them
  updateDueAt: number | null; // a private change waits here, so the group never sees options move the moment someone texts
  modelCalls: number;
  optionPrices?: string[]; // the price mark each posted option showed ("" when none was shown), to answer "is the second one cheap?"
  huhAnswered?: boolean; // "wait what" after the intro is answered once per plan
  finalLine?: string; // the locked plan's line as posted (already leak-checked), repeated on "what time is it again?"
}

export interface AgentState {
  /** Relay host only: the id of the tick queued a minute ahead (convex/agent.ts queueTick). */
  tickId?: string;
  plans: AgentPlan[];
  stopped: Record<string, number>; // handle -> when they said stop; never texted privately again
  lastInbound: Record<string, number>; // handle or group id -> last message time
  outbox: { notBefore: number; action: Action; plan?: string }[]; // plan: dropped if that plan is cancelled or closed (QA-PASS-3 B1)
  modelDay: { day: string; count: number };
  log: { at: number; event: string }[]; // categories only, never content
  firstTexts?: { hour: number; count: number };
  noPlanReplies?: Record<string, number>; // handle -> last time a stranger got the "no plan" reply (one a day)
}

export const newAgentState = (): AgentState => ({ plans: [], stopped: {}, lastInbound: {}, outbox: [], modelDay: { day: "", count: 0 }, log: [] });

/** Caps that limit the damage if someone can forge messages (SECURITY-REVIEW-2 M4): first private texts per hour, plans per group per day. */
export const FIRST_TEXTS_PER_HOUR = 40;
export const PLANS_PER_GROUP_PER_DAY = 4;

/** Questions that may arrive in the same message as a limit. */
const QUESTION_KINDS = new Set(["bring", "who-else", "place-question", "somewhere-else", "cuisine"]);
const WORD_NAMES = new Set(["will", "mark", "may", "june", "april", "bill", "pat", "rob", "sue", "grace", "hope", "joy", "faith", "art", "jack", "dawn", "rose", "summer", "max", "chase", "drew", "sky", "rich", "frank", "gene", "guy", "sandy", "penny", "ray", "reed", "skip", "sunny", "ivy", "jade", "holly", "lane"]);
const UPDATE_DELAY_MS = 10 * 60 * 1000; // a private change reaches the group at the first full hour at least 10 minutes later (PRO-BAR B2)
const POST_DELAY_MS = 4 * 60 * 1000;
const VOTE_WINDOW_MS = 24 * 60 * 60 * 1000;
const QUIET_FROM = 22, QUIET_TO = 8;

const thread = (kind: ThreadKind, id: string) => ({ kind, id });
const text = (kind: ThreadKind, id: string, t: string, ref?: string): Action => ({ type: "text", thread: thread(kind, id), text: t, ...(ref ? { ref } : {}) });

// Berkeley time without Intl (src/core/time.ts); the tz setting is kept for the day another campus needs it.
function localHour(ms: number, _tz: string): number {
  return pacific(ms).hour;
}
function localTime(ms: number, _tz: string): string {
  return timeLabel(ms);
}
const isQuiet = (ms: number, tz: string) => { const h = localHour(ms, tz); return h >= QUIET_FROM || h < QUIET_TO; };
function quietStart(ms: number, tz: string): number {
  let t = ms - (ms % 3600000);
  for (let i = 0; i < 24 && localHour(t, tz) !== QUIET_FROM; i++) t -= 3600000;
  return t;
}
function quietEnd(ms: number, tz: string): number {
  let t = ms - (ms % 3600000) + 3600000;
  for (let i = 0; i < 24 && localHour(t, tz) !== QUIET_TO; i++) t += 3600000;
  return t;
}

export class Agent {
  constructor(private deps: AgentDeps, public state: AgentState = newAgentState()) {
    // A short secret would make every derived key guessable (QA-PASS-3 m7).
    if (deps.keySecret !== undefined && deps.keySecret.length < 32) throw new Error("keySecret must be at least 32 characters");
  }

  private get tz() { return this.deps.tz ?? "America/Los_Angeles"; }
  private async gk(p: AgentPlan) { return this.deps.keySecret ? deriveKey(this.deps.keySecret, `${p.id}|group`) : p.groupKey; }
  private async ok(p: AgentPlan) { return this.deps.keySecret ? deriveKey(this.deps.keySecret, `${p.id}|organiser`) : p.organiserKey; }
  /** The member key for a handle in a plan, creating the record of it if needed. */
  private async mk(p: AgentPlan, who: string): Promise<string> {
    if (this.deps.keySecret) { p.memberKeys[who] = ""; return deriveKey(this.deps.keySecret, `${p.id}|member|${who}`); }
    return (p.memberKeys[who] ||= this.deps.newKey());
  }
  private hasKey(p: AgentPlan, who: string) { return who in p.memberKeys; }

  private log(event: string) { this.state.log.push({ at: this.deps.now(), event }); if (this.state.log.length > 500) this.state.log.shift(); }

  /** Sends now, or holds until 8 AM if it is quiet hours and the recipient hasn't texted in this quiet window. */
  private deliver(out: Action[], actions: Action[]) {
    const now = this.deps.now();
    for (const a of actions) {
      if (a.type === "tapback" && !this.deps.tapbacks) continue; // no filler line instead
      const who = a.thread.id;
      if (a.thread.kind === "private" && this.state.stopped[who]) continue;
      const texted = (this.state.lastInbound[who] ?? 0) >= quietStart(now, this.tz);
      if (isQuiet(now, this.tz) && !texted) this.state.outbox.push({ notBefore: quietEnd(now, this.tz), action: a });
      else out.push(a);
    }
  }

  private activePlan(group: string) { return this.state.plans.find((p) => p.group === group && (p.status === "collecting" || p.status === "voting")); }
  private plansOf(handle: string) {
    // Newest first. Ids hold the start time in base 36 (QA-PASS-3 M1: a Number() parse made every id NaN, so the oldest plan won).
    const started = (p: AgentPlan) => p.createdAt ?? parseInt(p.id.split("-")[1], 36);
    return this.state.plans.filter((p) => p.status !== "cancelled" && p.members.some((m) => m.handle === handle)).sort((a, b) => started(b) - started(a));
  }
  private nameOf(p: AgentPlan, handle: string) { return p.members.find((m) => m.handle === handle)?.name ?? ""; }
  private activeMembers(p: AgentPlan) { return p.members.filter((m) => !this.state.stopped[m.handle]); }

  async handle(msg: Inbound): Promise<Action[]> {
    const out: Action[] = [];
    this.state.lastInbound[msg.from] = msg.at;
    if (msg.thread.kind === "group") this.state.lastInbound[msg.thread.id] = msg.at;
    try {
      if (msg.thread.kind === "group") await this.onGroup(msg, out);
      else await this.onPrivate(msg, out);
    } catch (e) {
      this.log("error:" + (e instanceof Error ? e.message.slice(0, 60) : "unknown"));
    }
    return out;
  }

  // ---------------- group thread ----------------

  private async onGroup(msg: Inbound, out: Action[]) {
    const g = msg.thread.id;
    let p = this.activePlan(g);
    if (p && msg.members) {
      // Someone new in the group (or newly seen, on a relay that only reports people who speak): one private text, like everyone else.
      for (const m of msg.members.slice(0, 12)) {
        if (p.members.some((x) => x.handle === m.handle) || p.members.length >= 12) continue;
        p.members.push(m);
        if (this.state.stopped[m.handle] || p.contacted[m.handle] || !this.takeFirstText()) continue;
        p.contacted[m.handle] = this.deps.now();
        const at = this.deps.now() + 60_000;
        for (const t of W.privateFirst(m.name, this.nameOf(p, p.organiser), p.title, "")) this.state.outbox.push({ notBefore: this.later(at, m.handle), action: text("private", m.handle, t), plan: p.id });
      }
    }

    if (msg.reaction) {
      // A 👎 or "?" on a place is not a vote for it, whatever the transport passes on (PSYCH-D1-CLOSING M1; the Mac transport also filters).
      const negative = /👎|❓|❔|\?|😕|🙁|☹|🤔|dislike|question/iu.test(msg.reaction.emoji);
      if (!negative && p?.status === "voting" && p.optionRefs[msg.reaction.targetRef]) await this.vote(p, msg.from, p.optionRefs[msg.reaction.targetRef], msg, out, false);
      return;
    }
    const intent = intentOf(msg.text, { voting: p?.status === "voting" });
    const addressed = /^@?defuse\b/i.test(msg.text.trim());
    const reply = (t: string) => this.deliver(out, [text("group", g, t)]);

    switch (intent.kind) {
      case "stop": return this.stop(msg.from, "group", g, out);
      case "ack": return;
      case "bot": return reply(W.bot);
      case "what": return p ? reply(W.whatGroup(this.nameOf(p, p.organiser))) : addressed ? reply(W.what) : undefined;
      case "huh": {
        // "wait what" / "huh?" in the first minutes after the intro is about the bot; later it is friends talking (VOICE-CHECK-D1-AFTER #2).
        const fresh = p && p.status === "collecting" && !p.huhAnswered && this.deps.now() - (p.createdAt ?? 0) < 15 * 60_000;
        if (!fresh) return;
        p!.huhAnswered = true;
        return reply(W.huhGroup(this.nameOf(p!, p!.organiser)));
      }
      case "who-sees": return reply(W.whoSeesGroup);
      // Friends ask each other "what did Sam say?" all the time: only answer when it is aimed at the agent (lane D1).
      case "others": return addressed || (p && /\b(bot|defuse|you|it)\b/i.test(msg.text)) ? reply(W.noShare) : undefined;
      case "skip": return p ? reply(W.skip) : undefined;
      case "somewhere-else": return p?.status === "voting" ? reply(W.somewhereElse(this.nameOf(p, p.organiser))) : undefined;
      case "who-else": return p && addressed ? reply(W.whoElse) : undefined;
      case "read-chat": return addressed || p ? reply(W.readChat) : undefined;
      case "waiting": return p && addressed && p.status === "collecting" ? reply(W.waiting(this.nameOf(p, p.organiser))) : undefined; // "@defuse who's coming" (PSYCH-D1-NEW-LINES sidenote)
      case "when": {
        if (p) return;
        const done = this.state.plans.filter((x) => x.group === g && x.status === "final" && x.finalLine && !this.daysOver(x, this.deps.now())).at(-1);
        return done ? reply(done.finalLine!) : undefined;
      }
      case "help": return addressed || p ? reply(W.helpGroup) : undefined;
      case "plan": {
        if (p) return reply(W.onePlanAtATime(p.title, this.nameOf(p, p.organiser)));
        const today = this.state.plans.filter((x) => x.group === g && (x.createdAt ?? 0) > this.deps.now() - 86400000).length;
        if (today >= PLANS_PER_GROUP_PER_DAY) { this.log("plan-cap"); return reply(W.planCap); }
        // Check the hourly first-text cap before the intro promises private texts, not after (QA-PASS-3 m1).
        const hour = Math.floor(this.deps.now() / 3600000);
        const used = this.state.firstTexts?.hour === hour ? this.state.firstTexts.count : 0;
        const needed = (msg.members ?? []).filter((m) => !this.state.stopped[m.handle]).length;
        if (used + needed > FIRST_TEXTS_PER_HOUR) { this.log("first-text-cap"); return reply(W.busy); }
        try {
          return await this.startPlan(msg, intent.title, intent.dayHint, out);
        } catch (e) {
          // Never leave the organiser wondering whether it worked (lane D1): say so privately.
          this.log("error:" + (e instanceof Error ? e.message.slice(0, 60) : "unknown"));
          return this.deliver(out, [text("private", msg.from, W.couldNotStart)]);
        }
      }
    }
    if (!p) {
      if (addressed) reply(W.noPlan);
      return;
    }
    const isOrg = msg.from === p.organiser;
    switch (intent.kind) {
      case "status": {
        if (!isOrg) return;
        const n = Object.values(p.answered).filter(Boolean).length;
        // The count goes to the organiser privately, never to groups of three or fewer (PSYCH-IMESSAGE finding 3).
        if (p.members.length > 3) this.deliver(out, [text("private", p.organiser, W.status(n, p.members.length))]);
        return;
      }
      case "go":
        if (!isOrg) return this.deliver(out, [text("private", msg.from, W.notOrganiser(this.nameOf(p, p.organiser)))]);
        if (p.status === "voting") return this.deliver(out, [text("private", p.organiser, W.alreadyUp)]);
        return this.postOptions(p, out, intent.anyway);
      case "cancel":
        if (!isOrg) return this.deliver(out, [text("private", msg.from, W.notOrganiser(this.nameOf(p, p.organiser)))]);
        await this.close(p);
        return reply(W.cancelled(p.title));
      case "lock": {
        if (!isOrg) return this.deliver(out, [text("private", msg.from, W.notOrganiser(this.nameOf(p, p.organiser)))]);
        if (p.status !== "voting") return this.deliver(out, [text("private", p.organiser, W.nothingToLock)]);
        const id = intent.choice ? p.optionOrder[intent.choice - 1] : await this.leader(p);
        if (id) return this.finish(p, id, out, !intent.choice);
        return;
      }
      case "vote": {
        const id = p.optionOrder[intent.choice - 1];
        if (id) await this.vote(p, msg.from, id, msg, out, true);
        return;
      }
    }
    // Someone said something about a limit in the group: never echo it; offer the private thread, once.
    if (this.active(p) && !p.movedToPrivate[msg.from] && !this.state.stopped[msg.from] && !leakCheck(msg.text, { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] }).pass) {
      p.movedToPrivate[msg.from] = true;
      this.log("moved-to-private");
      return this.deliver(out, [text("private", msg.from, W.movedToPrivate(this.nameOf(p, msg.from)))]);
    }
    if (addressed) reply(W.cantDo);
  }

  /** `at`, or 8 AM if `at` falls in quiet hours and the person hasn't texted in that window. */
  private later(at: number, who: string): number {
    const texted = (this.state.lastInbound[who] ?? 0) >= quietStart(at, this.tz);
    return isQuiet(at, this.tz) && !texted ? quietEnd(at, this.tz) : at;
  }

  /** Counts one first private text against the hourly cap; false when the cap is reached. */
  private takeFirstText(): boolean {
    const hour = Math.floor(this.deps.now() / 3600000);
    if (this.state.firstTexts?.hour !== hour) this.state.firstTexts = { hour, count: 0 };
    if (this.state.firstTexts.count >= FIRST_TEXTS_PER_HOUR) { this.log("first-text-cap"); return false; }
    this.state.firstTexts.count++;
    return true;
  }

  private active(p: AgentPlan) { return p.status === "collecting" || p.status === "voting"; }

  private async startPlan(msg: Inbound, title: string, dayHint: string | null, out: Action[]) {
    const members = (msg.members ?? []).slice(0, 12);
    const organiser = members.find((m) => m.handle === msg.from) ?? { handle: msg.from, name: "" };
    if (!members.some((m) => m.handle === organiser.handle)) members.unshift(organiser);
    // On a relay the member list is only who has spoken so far, so the size is a floor, never fewer than 4 (SECURITY-REVIEW-2 M1).
    const size = msg.membersComplete ? Math.max(2, Math.min(12, members.length)) : Math.max(4, Math.min(12, members.length));
    const settings = { title, organiser_name: organiser.name || "Someone", size, days: daysFor(dayHint, new Date(this.deps.now()), this.tz), from_hour: 10, to_hour: 22, session_hours: 2 };
    try {
      validateSettings(settings);
    } catch {
      return this.deliver(out, [text("private", msg.from, W.badTitle)]); // privately: nothing in the group points at anyone
    }
    const p: AgentPlan = {
      id: `plan-${this.deps.now().toString(36)}-${this.state.plans.length + 1}`, group: msg.thread.id,
      groupKey: this.deps.keySecret ? "" : this.deps.newKey(), organiserKey: this.deps.keySecret ? "" : this.deps.newKey(),
      organiser: organiser.handle, title, settings, members, memberKeys: {}, contacted: {}, answered: {}, movedToPrivate: {}, followedUp: {}, asked: {},
      status: "collecting", round: 0, membersComplete: !!msg.membersComplete, createdAt: this.deps.now(), optionRefs: {}, optionOrder: [], voteClosesAt: null, updateDueAt: null, modelCalls: 0,
    };
    await svc.createPlan(this.deps.store, { groupKey: await this.gk(p), organiserKey: await this.ok(p), settings });
    this.state.plans.push(p);
    this.log("plan-started");
    const intro = W.groupIntro(organiser.name, title);
    if (msg.membersComplete && members.length <= 3) intro[1] += " " + W.smallGroup;
    this.deliver(out, intro.map((t) => text("group", p.group, t)));
    // The private texts follow a minute after the intro, staggered, so they read as the thing the group was just told about (PSYCH-IMESSAGE finding 1).
    const dayWord = dayHint ? (dayHint === "tmrw" ? "tomorrow" : /day$/.test(dayHint) && !/^(today|yesterday)$/.test(dayHint) ? dayHint[0].toUpperCase() + dayHint.slice(1) : dayHint) : "in the next few days";
    members.forEach((m, i) => {
      if (this.state.stopped[m.handle] || !this.takeFirstText()) return;
      p.contacted[m.handle] = this.deps.now(); // one private message per person per plan, never a second nudge
      const at = this.deps.now() + 60_000 + i * 7_000;
      for (const t of W.privateFirst(m.name, organiser.name, title, dayWord, m.handle === organiser.handle)) this.state.outbox.push({ notBefore: this.later(at, m.handle), action: text("private", m.handle, t), plan: p.id });
    });
  }

  // ---------------- private thread ----------------

  private async onPrivate(msg: Inbound, out: Action[]) {
    const who = msg.from;
    const reply = (t: string) => this.deliver(out, [text("private", who, t)]);
    // A live plan wins over a newer locked one, so its answers aren't refused as "locked" (D1-CODE-REVIEW M5).
    let p = this.plansOf(who).find((x) => this.active(x)) ?? this.plansOf(who)[0];
    let intent = intentOf(msg.text, { voting: false });
    // "after 7, can i bring my roommate": answer the question AND read the limit, never drop it (PSYCH-D1-NEW-LINES sidenote).
    let alsoSay: string | null = null;
    if (p && QUESTION_KINDS.has(intent.kind)) {
      const clauses = msg.text.split(/(?<=[?.!])\s+|[,;]\s*/).map((c) => c.trim()).filter(Boolean);
      const limitText = clauses.filter((c) => !QUESTION_KINDS.has(intentOf(c, { voting: false }).kind)).join(", ");
      if (limitText && parseLimits(limitText, p.settings).found.length) {
        alsoSay = this.questionReply(p, intent.kind, msg.text);
        msg = { ...msg, text: limitText };
        intent = { kind: "other" };
      }
    }
    // Texting again after stop is consent to a reply, including to a question (lane D1: "are you a bot?" got silence).
    if (intent.kind !== "stop" && intent.kind !== "ack" && !/\bstop\b/i.test(msg.text) && this.state.stopped[who]) delete this.state.stopped[who];
    switch (intent.kind) {
      case "stop": return this.stop(who, "private", who, out);
      case "ack": return;
      case "bot": return reply(W.bot);
      case "what": return reply(p ? W.what : W.noPlan); // someone with no plan gets who Defuse is and how to start one
      case "who-sees": return reply(W.whoSees);
      case "help": return reply(/\bvote\b/i.test(msg.text) ? W.howVote : W.help); // "how do i vote": the answer first (VOICE-CHECK-D1-116 #87)
      case "others": return reply(W.noShare); // before any reading, so "who's the broke one" never saves a limit (lane D1)
      case "skip": return reply(W.skip);
      // In a one-to-one thread "here" would mean this thread (VOICE-CHECK-D1-FINAL #95).
      case "when": if (p?.status === "final" && p.finalLine) return reply(p.finalLine.replace("agree on a time here", "agree on a time in the group")); break;
      // Without a plan these fall through to the "no plan" reply below.
      case "cuisine": if (p) return reply(W.noCuisine); break;
      case "sorry": if (p && this.active(p)) return reply(W.noWorries); break; // PSYCH-D1 m5: not after a lock
      case "check": if (p) return reply(p.answered[who] ? W.saved : W.privateUnclear); break;
      case "who-else": if (p) return reply(W.whoElse); break;
      case "read-chat": return reply(W.readChat);
      case "waiting": if (p?.status === "collecting") return reply(W.waiting(this.nameOf(p, p.organiser))); break;
      case "same-as-before": if (p) return reply(W.noMemory); break;
      case "change-vote": if (p) return reply(p.status === "voting" ? W.changeVote : W.privateUnclear); break;
      case "bring": if (p) return reply(W.bring(this.nameOf(p, p.organiser))); break;
      // Never read as a limit ("is the second place cheap?"); before any list is up there is nothing to ask about.
      case "place-question": if (p) return reply(this.questionReply(p, "place-question", msg.text)); break;
      case "somewhere-else": if (p) return reply(this.questionReply(p, "somewhere-else")); break;
    }
    // In two live plans at once, never guess which one an answer is for: it could land in a group of two (SECURITY-REVIEW-5 M1).
    const live = this.plansOf(who).filter((x) => x.status === "collecting" || x.status === "voting");
    if (live.length > 1) {
      const m = /^\s*([^:\n]{2,40}):\s*([\s\S]*)$/.exec(msg.text);
      const key = m?.[1].trim().toLowerCase() ?? "";
      const hits = key ? live.filter((x) => x.title.toLowerCase().includes(key)) : [];
      const pick = hits.length === 1 ? hits[0] : undefined; // two matches ("dinner" for Dinner Fri and Dinner Sat) ask again (PSYCH-WHICH-PLAN 2)
      if (!pick) return reply(W.whichPlan(live.map((x) => x.title)));
      p = pick;
      msg = { ...msg, text: m![2] };
    }
    if (!p) {
      // Someone whose plan just ended hears that, not the stranger's "I don't have a plan going with you" (VOICE-CHECK-D1 #69).
      const ended = this.state.plans.filter((x) => x.status === "cancelled" && x.members.some((m) => m.handle === who)).at(-1);
      if (ended) return reply(W.planEnded(ended.title));
      const last = (this.state.noPlanReplies ??= {})[who] ?? 0;
      if (this.deps.now() - last < 86400000) return; // a stranger gets the "no plan" reply once a day, not every time
      this.state.noPlanReplies[who] = this.deps.now();
      return reply(W.noPlan);
    }
    if (p.status === "final") return reply(W.privateAckLocked(this.nameOf(p, p.organiser)));
    if (intent.kind === "plan" || intent.kind === "go" || intent.kind === "cancel" || intent.kind === "lock") return reply(W.sayInGroup);

    if (intent.kind === "status") {
      if (who !== p.organiser) return reply(W.notOrganiser(this.nameOf(p, p.organiser)));
      if (p.members.length <= 3) return reply(W.fewForStatus);
      return reply(W.status(Object.values(p.answered).filter(Boolean).length, p.members.length));
    }
    // Limits come only from the person they belong to; a message about someone else is not used.
    const others = p.members.filter((m) => m.handle !== who && m.name.length >= 2);
    // Names that are also everyday words ("I will", "drew a blank") only count when capitalised (QA-PASS-3 m3).
    const named = (n: string) => {
      const e = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!WORD_NAMES.has(n.toLowerCase())) return new RegExp(`\\b${e}\\b`, "i").test(msg.text);
      // Lower-case word-names still count next to a cue that makes them a person (SECURITY-REVIEW-5 m1).
      return new RegExp(`\\b${e}\\b`).test(msg.text) || new RegExp(`\\b(for|about|with|and) ${e}\\b|\\b${e}('s| is| can't| cant| doesn't| does not| hates| needs| wants| only| eats| is allergic)\\b`, "i").test(msg.text);
    };
    if (others.some((m) => named(m.name))) return reply(W.onlyYou);
    // Without names (a relay may not know them), a statement about someone else is still not used (SECURITY-REVIEW-2 m1).
    if (/^\s*(he|she|they|my (friend|roommate|partner|gf|bf))\b|\b(he|she|they)('s| is| are| can't| cant| doesn't| don't| hates?| is allergic)\b|^\s*[A-Z][a-z]+ (is|can't|doesn't|hates|is allergic|needs)\b/i.test(msg.text) && !/^\s*i\b/i.test(msg.text)) return reply(W.onlyYou);
    // "anytime, no budget, nothing": drop the parts that mean "nothing", read the rest (VOICE-CHECK-D1 held-out #85).
    const NOTHING = /^(nothing( really)?|none|no|nope|nah|nah,? (i'?m|im) (good|fine)|(i'?m|im) (good|fine)|all good|either|any ?time|whenever|n\/a|skip|not really|no (restrictions?|allergies|preferences?|dietary restrictions)|i eat (everything|anything)|(free )?all day|whatever works( for (everyone|everybody|y'?all|the group))?|whatever|i'?m easy|down for anything|any(thing|where) (works|is fine))\W*$/i; // not "no limit": that is a budget
    const parts = msg.text.split(/\s*(?:[,;]|\band\b)\s*/).map((x) => x.trim()).filter(Boolean);
    const rest = parts.filter((x) => !NOTHING.test(x));
    const nothing = rest.length === 0;
    if (parts.some((x) => NOTHING.test(x) && /^(nothing|none|no (restr|aller|diet)|i eat)/i.test(x))) (p.asked[who] ??= []).push("food");
    // Right after the spending question, a bare number is the answer ("15", "15ish?") (held-out #75).
    const lastAsked = p.asked[who]?.at(-1);
    const readText = lastAsked === "spend" && /^\s*\$?\d{1,3}\s*(ish)?\s*\??\s*$/i.test(rest.join(" ")) ? "$" + rest.join(" ").replace(/[^\d]/g, "") : rest.join(", ");
    const parsed = nothing ? { entry: {}, found: [] as string[] } : await this.read(p, readText);
    if (!parsed.found.length && !nothing) {
      if (/\b(can|could|will|would) you\b|\b(book|reserve|order|pay|call)\b/i.test(msg.text)) return reply(W.cantDoPrivate);
      // One or two bare words ("mushrooms??", "bell peppers") may be a food; a sentence ("did it work?", "sorry about that") is not (lane D1).
      const bare = /^\s*([a-z]{3,20}(?: [a-z]{3,20})?)\s*[?!.]*\s*$/i.exec(msg.text);
      if (bare && !/\b(hi|hey|hello|yo|sup|what|why|how|who|when|where|ok|okay|yes|yeah|yep|sure|thanks?|sorry|you|your|this|that|it|its|did|does|work|about|are|the|and|but|wait|huh|hmm+|please|again|done|maybe|idk|dunno|lol|bot)\b/i.test(bare[1])) return reply(W.confirmFood(bare[1].toLowerCase()));
      return reply(W.privateUnclear);
    }
    const key = await this.mk(p, who);
    const before = (await svc.myEntry(this.deps.store, { memberKey: key })) ?? {};
    const entry = validateEntry({ ...before, ...parsed.entry }, p.settings);
    await svc.saveEntry(this.deps.store, { groupKey: await this.gk(p), memberKey: key, entry });
    p.answered[who] = true;
    this.log("private-answer");
    this.deliver(out, [{ type: "tapback", thread: thread("private", who), messageId: msg.id, emoji: "✅" }]);
    // One question at a time, and only because they replied (PSYCH-IMESSAGE finding 2): time first, then spending, then food.
    const asked = (p.asked[who] ??= []);
    const lines: string[] = [];
    if (parsed.found.length) lines.push(W.privateAck(parsed.found));
    const optional = !parsed.found.length; // after "nothing", the next question is clearly optional
    if (p.status !== "voting" && !asked.includes("spend") && entry.budget === null && parsed.entry.budget === undefined) { asked.push("spend"); lines.push(W.askSpend(optional)); }
    else if (p.status !== "voting" && !asked.includes("food") && !entry.avoid.length && !entry.diet.length) { asked.push("food", "spend"); lines.push(W.askFood(optional)); }
    else if (!lines.length) lines.push(W.privateAck([], entry.budget !== null || entry.avoid.length > 0 || entry.diet.length > 0 || entry.walk_min !== null || Object.keys(entry.slots ?? {}).length > 0));
    p.followedUp[who] = true;
    for (const l of lines.slice(0, 2)) reply(l);
    if (alsoSay) reply(alsoSay); // at most 3 bubbles: ack, next question or late notice, this answer
    if (p.status === "voting") {
      p.updateDueAt ??= nextFullHour(this.deps.now() + UPDATE_DELAY_MS);
      p.changers = [...new Set([...(p.changers ?? []), who])];
      if (!alsoSay || lines.length < 2) reply(parsed.entry.avoid?.length || parsed.entry.diet?.length ? W.lateFood : W.lateOther);
    } else if (this.activeMembers(p).every((m) => p.answered[m.handle])) {
      // Everyone has answered: post a few minutes later, so the post doesn't point at whoever answered last.
      p.postDueAt ??= this.deps.now() + POST_DELAY_MS;
    }
  }

  /** The answer to a question that came with a limit in the same message (or alone, for "somewhere-else"). */
  private questionReply(p: AgentPlan, kind: string, said = ""): string {
    const org = this.nameOf(p, p.organiser);
    if (kind === "bring") return W.bring(org);
    if (kind === "who-else") return W.whoElse;
    if (kind === "cuisine") return W.noCuisine;
    if (kind === "place-question") {
      if (p.status === "collecting") return W.privateUnclear;
      // "is the second one cheap?": answer from the mark the list already showed; nothing the group didn't see (VOICE-CHECK-D1-FINAL #91).
      const ord = /\b(first|1st|second|2nd|third|3rd|last)\b|\b([1-3])(?:st|nd|rd)? (?:place|one|option|spot)\b/i.exec(said);
      const i = ord ? ({ first: 0, "1st": 0, second: 1, "2nd": 1, third: 2, "3rd": 2, last: (p.optionPrices?.length ?? 1) - 1 } as Record<string, number>)[(ord[1] ?? "").toLowerCase()] ?? Number(ord[2]) - 1 : -1;
      const mark = p.status === "voting" && /\b(cheap|expensive|pricey|cost|price|how much)\b/i.test(said) ? p.optionPrices?.[i] : "";
      return mark ? W.placePrice(i + 1, mark) : W.placeQuestion;
    }
    // Outside the vote there is no list to change yet, or it is locked (PSYCH-D1-NEW-LINES M1).
    return p.status === "voting" ? W.somewhereElse(org) : W.privateUnclear;
  }

  private async read(p: AgentPlan, t: string) {
    const det = parseLimits(t, p.settings);
    const caps = this.deps.modelCaps ?? { perPlan: 40, perDay: 500 };
    const day = new Date(this.deps.now()).toISOString().slice(0, 10);
    if (this.state.modelDay.day !== day) this.state.modelDay = { day, count: 0 };
    if (!this.deps.model || p.modelCalls >= caps.perPlan || this.state.modelDay.count >= caps.perDay) return det;
    p.modelCalls++;
    this.state.modelDay.count++;
    try {
      const m = await this.deps.model(t, p.settings);
      if (!m) return det;
      const clean = validateEntry({ ...m, ...det.entry }, p.settings); // the rules decide; the model only reads
      const found = [...det.found];
      if (!det.entry.avoid && clean.avoid.length) found.push("no " + clean.avoid.join(", "));
      if (!det.entry.diet && clean.diet.length) found.push(clean.diet.join(", "));
      if (det.entry.budget === undefined && m.budget !== undefined) found.push(clean.budget === null ? "no spending limit" : clean.budget === 0 ? "free spots only" : `up to $${clean.budget}`);
      const entry: Partial<Entry> = { ...det.entry };
      if (m.avoid) entry.avoid = clean.avoid;
      if (m.diet) entry.diet = clean.diet;
      if (m.budget !== undefined) entry.budget = clean.budget;
      if (m.walk_min !== undefined) entry.walk_min = clean.walk_min;
      if (m.slots !== undefined && !det.entry.slots) entry.slots = clean.slots;
      return { entry, found };
    } catch {
      return det; // model down or bad output: the plain reader still works
    }
  }

  // ---------------- shared ----------------

  private async stop(who: string, kind: ThreadKind, threadId: string, out: Action[]) {
    const already = !!this.state.stopped[who];
    for (const p of this.plansOf(who)) {
      const had = this.hasKey(p, who);
      if (had) await svc.deleteEntry(this.deps.store, { memberKey: await this.mk(p, who) });
      delete p.memberKeys[who];
      p.answered[who] = false;
      if (p.status === "voting" && had) p.updateDueAt ??= nextFullHour(this.deps.now() + UPDATE_DELAY_MS);
    }
    this.log("stop");
    if (already) return; // confirmed once
    // Confirm in the thread they used, before marking them stopped so the confirmation itself goes out.
    this.deliver(out, [text("private", who, W.stopDone)]); // always private (PSYCH-IMESSAGE): the group hears nothing
    this.state.stopped[who] = this.deps.now();
    // Keep only what honouring "stop" needs: the number in `stopped`. Scrub it everywhere else (SECURITY-REVIEW-2 M3).
    for (const p of this.state.plans) {
      for (const rec of [p.contacted, p.answered, p.movedToPrivate, p.followedUp, p.asked] as Record<string, unknown>[]) delete rec[who];
      p.changers = (p.changers ?? []).filter((h) => h !== who);
    }
    delete this.state.lastInbound[who];
    this.state.outbox = this.state.outbox.filter((o) => o.action.thread.id !== who);
  }

  /** Ends a plan: deletes it and its answers, and drops anything still queued for it (QA-PASS-3 B1). */
  private async close(p: AgentPlan) {
    await svc.deletePlan(this.deps.store, { organiserKey: await this.ok(p) });
    p.status = "cancelled";
    p.memberKeys = {};
    this.state.outbox = this.state.outbox.filter((o) => o.plan !== p.id && !(o.action.thread.kind === "group" && o.action.thread.id === p.group));
  }

  /** The plan's last day is over in Berkeley (QA-PASS-3 M2). */
  private daysOver(p: AgentPlan, now: number): boolean {
    const days = p.settings.days;
    return days.length > 0 && pacific(now).date > [...days].sort()[days.length - 1];
  }

  private async vote(p: AgentPlan, who: string, optionId: string, msg: Inbound, out: Action[], receipt: boolean) {
    if (!p.members.some((m) => m.handle === who)) return; // never act for someone outside the group
    if (this.state.stopped[who]) return; // someone who said stop doesn't vote either (QA-PASS-3 M3)
    const fresh = !this.hasKey(p, who);
    const key = await this.mk(p, who);
    if (fresh) await svc.saveEntry(this.deps.store, { groupKey: await this.gk(p), memberKey: key, entry: {} }); // changes nothing
    await svc.vote(this.deps.store, { groupKey: await this.gk(p), memberKey: key, optionId });
    const view = await svc.organiserView(this.deps.store, { organiserKey: await this.ok(p) });
    if ((view?.voted ?? 0) >= this.activeMembers(p).length) await this.finish(p, await this.leader(p), out);
  }

  private async leader(p: AgentPlan): Promise<string> {
    const view = await svc.organiserView(this.deps.store, { organiserKey: await this.ok(p) });
    let best = p.optionOrder[0];
    for (const id of p.optionOrder) if ((view?.votes[id] ?? 0) > (view?.votes[best] ?? 0)) best = id;
    return best;
  }

  /** Builds the group bubbles from the published plan and leak-checks every one; on any failure nothing is sent. */
  private async groupBubbles(p: AgentPlan, prefix = ""): Promise<{ bubbles: Action[]; ok: boolean }> {
    const view = await svc.groupView(this.deps.store, { groupKey: await this.gk(p) });
    if (!view) return { bubbles: [], ok: false };
    const org = this.nameOf(p, p.organiser);
    if (view.empty || !view.options.length) return { bubbles: [text("group", p.group, prefix + W.nothingFits(org))], ok: true };
    const opts = view.options.filter((o) => o.kind !== "free").length >= 2 ? view.options.filter((o) => o.kind !== "free") : view.options;
    const closes = this.closeLabel(p);
    const lines = W.options(view.window_label, opts, closes);
    lines[0] = prefix + lines[0];
    const entries = await this.entries(p);
    const ctx = contextFromEntries(entries, [], opts.map((o) => o.name));
    ctx.names = p.members.map((m) => m.name);
    if (!lines.every((l) => leakCheck(l, ctx).pass)) return { bubbles: [], ok: false };
    p.round = view.round;
    p.optionOrder = opts.slice(0, 3).map((o) => o.id);
    const priced = opts.some((o) => o.kind !== "free" && o.price_label !== null); // same rule as W.options: small groups show none
    p.optionPrices = opts.slice(0, 3).map((o) => (priced && o.kind !== "free" && o.price_label?.startsWith("$") ? o.price_label : ""));
    p.optionRefs = {};
    const bubbles = lines.map((l, i) => {
      const ref = `${p.id}:r${view.round}:${i + 1}`;
      p.optionRefs[ref] = p.optionOrder[i];
      return text("group", p.group, l, ref);
    });
    return { bubbles, ok: true };
  }

  private async entries(p: AgentPlan): Promise<Entry[]> {
    const out: Entry[] = [];
    for (const who of Object.keys(p.memberKeys)) {
      const e = await svc.myEntry(this.deps.store, { memberKey: await this.mk(p, who) });
      if (e) out.push(e);
    }
    return out;
  }

  /**
   * Posts the places. With 3 or fewer answers the organiser must say "go anyway" first (SECURITY-REVIEW-2 M1), except when a
   * complete, small group has all answered (everyone was told the group is small).
   */
  private async postOptions(p: AgentPlan, out: Action[], confirmed = false, auto = false) {
    const answered = Object.values(p.answered).filter(Boolean).length;
    const everyone = p.membersComplete && this.activeMembers(p).every((m) => p.answered[m.handle]);
    const r = await svc.showOptions(this.deps.store, { organiserKey: await this.ok(p), confirmFew: confirmed || !!everyone });
    if (!r.ok && "needsConfirm" in r) return this.deliver(out, [text("private", p.organiser, W.confirmFew(answered, p.settings.size))]);
    p.voteClosesAt = await this.closeTime(p);
    if (!r.ok && "needMore" in r) {
      if (auto) { p.voteClosesAt = null; this.log("auto-post-waiting"); return; } // nobody asked: no unrequested "Not yet" (QA-PASS-3 m2)
      return this.deliver(out, [text("private", p.organiser, W.needMore(answered, p.settings.size, answered + r.needMore, confirmed))]);
    }
    if (!r.ok) return this.deliver(out, [text("private", p.organiser, W.couldNot)]);
    const { bubbles, ok } = await this.groupBubbles(p);
    if (!ok) { this.log("leak-check-blocked"); return this.deliver(out, [text("private", p.organiser, W.couldNot)]); }
    p.status = "voting";
    p.updateDueAt = null;
    this.log("options-posted");
    this.deliver(out, bubbles);
    // No shared time: everyone who answered hears privately, with the same words, so nobody's hours are singled out (PSYCH-D1-LAST M1).
    const view = await svc.groupView(this.deps.store, { groupKey: await this.gk(p) });
    if (view && !view.window_label && view.options.length) this.deliver(out, this.activeMembers(p).filter((m) => p.answered[m.handle]).map((m) => text("private", m.handle, W.noTimeFound)));
  }

  /** Folds late private changes into the group's options. Says "Options updated." and nothing else. */
  private async update(p: AgentPlan, out: Action[], force = false) {
    p.updateDueAt = null;
    const before = p.round;
    const r = await svc.showOptions(this.deps.store, { organiserKey: await this.ok(p), confirmFew: true, immediate: true }); // already on the hour
    if (!r.ok) return;
    // The update ran: everyone whose late answer it now includes hears so privately, whether or not the list changed,
    // but only once the group's bubbles have passed the leak check, so "now account for" is never false (PSYCH-D1 sidenote).
    const tell = () => {
      const told = (p.changers ?? []).filter((h) => !this.state.stopped[h]);
      p.changers = [];
      this.deliver(out, told.map((h) => text("private", h, W.nowIncluded)));
    };
    const view = await svc.groupView(this.deps.store, { groupKey: await this.gk(p) });
    if (!view) return;
    if (view.round === before) return tell(); // the list didn't change: say nothing in the group
    const { bubbles, ok } = await this.groupBubbles(p, p.members.length > 3 ? W.updated + " " : "");
    if (!ok) { this.log("leak-check-blocked"); return; }
    tell();
    this.log("options-updated");
    this.deliver(out, bubbles);
  }

  private async finish(p: AgentPlan, optionId: string, out: Action[], byVotes = true) {
    if (p.status !== "voting") return;
    try {
      await svc.lockPlan(this.deps.store, { organiserKey: await this.ok(p), optionId });
    } catch (e) {
      this.log(`plan-not-locked: ${e instanceof Error ? e.message : "error"}`);
      // Never pretend it locked (SECURITY-REVIEW-5 m2). Days over: close it and say so. Otherwise try again in an hour.
      if (this.daysOver(p, this.deps.now()) || /days have passed|ended/i.test(e instanceof Error ? e.message : "")) {
        await this.close(p).catch(() => {});
        this.deliver(out, [text("group", p.group, W.daysOver(p.title))]);
      } else p.voteClosesAt = this.deps.now() + 3600000;
      return;
    }
    const view = await svc.groupView(this.deps.store, { groupKey: await this.gk(p) });
    const o = view?.final?.option;
    if (!o) return;
    // "Most votes" only when one place really has the most (at least one vote, no tie); otherwise "Going with" (PSYCH-D1 m8).
    if (byVotes) {
      const v = (await svc.organiserView(this.deps.store, { organiserKey: await this.ok(p) }))?.votes ?? {};
      const top = v[optionId] ?? 0;
      byVotes = top > 0 && p.optionOrder.every((id) => id === optionId || (v[id] ?? 0) < top);
    }
    const line = W.plan(o, view!.final!.window_label, byVotes);
    const ctx = contextFromEntries(await this.entries(p), [], [o.name]);
    ctx.names = p.members.map((m) => m.name);
    if (!leakCheck(line, ctx).pass) { this.log("leak-check-blocked"); return; }
    p.status = "final";
    p.finalLine = line;
    this.log("plan-locked");
    // A late change that never made it into the list: say so instead of going quiet (I5 promises, PSYCH-D1 M2).
    const pending = (p.changers ?? []).filter((h) => !this.state.stopped[h]);
    p.changers = [];
    this.deliver(out, pending.map((h) => text("private", h, W.lockedBeforeChange(this.nameOf(p, p.organiser)))));
    this.deliver(out, [text("group", p.group, line), text("group", p.group, `${this.deps.siteUrl}#/g/${await this.gk(p)}`)]);
  }

  /** Voting closes 24 hours after the places are posted, or two hours before the meetup, whichever is sooner. */
  private async closeTime(p: AgentPlan): Promise<number> {
    const view = await svc.groupView(this.deps.store, { groupKey: await this.gk(p) });
    let close = this.deps.now() + VOTE_WINDOW_MS;
    const w = view?.window;
    if (w) close = Math.min(close, pacificToUtc(w.day, w.start) - 2 * 3600000);
    close = Math.max(close, this.deps.now() + 30 * 60000);
    return close - (close % 3600000) + (close % 3600000 ? 3600000 : 0); // on the hour, never earlier than computed
  }

  private closeLabel(p: AgentPlan): string {
    if (!p.voteClosesAt) return "tomorrow";
    const day = (ms: number) => WEEKDAY_SHORT[pacific(ms).weekday];
    const same = day(p.voteClosesAt) === day(this.deps.now());
    return `${same ? "at" : day(p.voteClosesAt) + " at"} ${localTime(p.voteClosesAt, this.tz)}`;
  }

  /**
   * Forgets what the agent no longer needs (SECURITY-REVIEW-2 M3): plans a day past their 7-day expiry (their answers are
   * already deleted by the backend), cancelled plans after a day, old "last texted" times and stranger reply times.
   * `stopped` is kept: it is the only way to honour "stop".
   */
  private prune(now: number) {
    const ttl = 8 * 86400000;
    this.state.plans = this.state.plans.filter((p) => {
      const created = p.createdAt ?? now;
      if (p.status === "cancelled") return now - created < 86400000;
      return now - created < ttl;
    });
    for (const [h, t] of Object.entries(this.state.lastInbound)) if (now - t > 2 * 86400000) delete this.state.lastInbound[h];
    for (const [h, t] of Object.entries(this.state.noPlanReplies ?? {})) if (now - t > 86400000) delete this.state.noPlanReplies![h];
  }

  /** Call every minute or so: sends held messages after quiet hours, posts batched updates, closes votes. */
  async tick(): Promise<Action[]> {
    const out: Action[] = [];
    const now = this.deps.now();
    const due = this.state.outbox.filter((o) => o.notBefore <= now);
    this.state.outbox = this.state.outbox.filter((o) => o.notBefore > now);
    const live = (id?: string) => !id || this.state.plans.some((p) => p.id === id && (p.status === "collecting" || p.status === "voting"));
    for (const d of due) if (live(d.plan) && !(d.action.thread.kind === "private" && this.state.stopped[d.action.thread.id])) out.push(d.action);
    this.prune(now);
    for (const p of this.state.plans) {
      try {
        // A plan whose days are over closes with one line in the group instead of posting or locking for a past day (QA-PASS-3 M2).
        if ((p.status === "collecting" || p.status === "voting") && this.daysOver(p, now)) {
          await this.close(p);
          this.log("plan-days-over");
          this.deliver(out, [text("group", p.group, W.daysOver(p.title))]); // held to 8 AM if it is night
          continue;
        }
        if (p.status === "collecting" && p.postDueAt && p.postDueAt <= now) { p.postDueAt = null; await this.postOptions(p, out, false, true); }
        // When the vote closes this same tick, skip the update: the group would get a new list it can't vote on, and 4 bubbles (D1-CODE-REVIEW m8).
        const closing = p.voteClosesAt !== null && p.voteClosesAt <= now;
        if (p.status === "voting" && p.updateDueAt !== null && p.updateDueAt <= now && !closing) await this.update(p, out);
        if (p.status === "voting" && p.voteClosesAt !== null && p.voteClosesAt <= now) await this.finish(p, await this.leader(p), out);
      } catch (e) {
        this.log("error:" + (e instanceof Error ? e.message.slice(0, 60) : "unknown"));
      }
    }
    return out;
  }

  /** A quick view for the simulator and tests: what this handle has told the agent (only ever shown to that person). */
  async privateEntryOf(handle: string): Promise<Entry | null> {
    const p = this.plansOf(handle)[0];
    return p && this.hasKey(p, handle) ? svc.myEntry(this.deps.store, { memberKey: await this.mk(p, handle) }) : null;
  }

  /** "Vote closes at …" is not sent: a proactive message only goes out with a date and one step, and the close itself posts the plan. */
  voteCloseLabel(p: AgentPlan) { return p.voteClosesAt ? localTime(p.voteClosesAt, this.tz) : null; }
}
