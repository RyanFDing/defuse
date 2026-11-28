// Every message a person can receive from the agent, in one place, so the psychologist can review them all.
// Rules (IMESSAGE.md I5): the answer first, short, at most 3 bubbles a turn, a link alone in the last bubble,
// sentence case, no sign-offs, no filler, nothing about anyone's silence or choices.

import type { PublicOption } from "../core/venues";

// A relay may not know names; then the words fall back to neutral ones.
const hi = (n: string) => (n ? `Hi ${n}` : "Hi");
const org = (o: string, start = true) => o || (start ? "Someone in this chat" : "the person who started the plan");

export const W = {
  groupIntro: (organiser: string, title: string) => [
    `Hi, I'm Defuse, a bot. ${org(organiser)} asked me to help plan "${title}". In a minute I'll text each of you separately to ask what to plan around.`,
    "What you tell me stays with me, and this chat only sees places that work for everyone. Skip it if you like and I'll plan with what I have. Say stop and I'll leave you out.",
  ],
  privateFirst: (name: string, organiser: string, title: string, day: string, isOrganiser = false) => [
    isOrganiser
      ? `${hi(name)}, it's Defuse. You added me to "${title}", so I'm asking you too, privately like everyone else.`
      : `${hi(name)}, it's Defuse, a bot. ${organiser || "Someone in your group chat"} added me to "${title}", which is how I have your number.`,
    `Quick one: what time works ${day === "for this plan" ? "for you" : day}, before 7, after 7, or either? Only I see your answer. No reply is fine, I won't nag. Say stop and I'm gone.`,
  ],
  askSpend: "Roughly how much would you like to spend? Up to $10, $15, $20, $30, or no limit. Only I see it.",
  askFood: "Anything you can't or won't eat? Allergies, diet, foods you avoid. \"Nothing\" is a fine answer.",
  privateAck: (found: string[]) =>
    found.length
      ? `Got it: ${found.join("; ")}. Only I know that. Text me anytime to change it.`
      : "Got it, nothing to plan around. Text me anytime if that changes.",
  privateAckLate: "The places already posted don't include this yet. I'll update them once another answer changes too, so nobody's answer stands out, and I won't say why.",
  needMore: (n: number) => `Not yet: I post places once at least ${n === 1 ? "one more person has" : `${["", "one", "two", "three"][n] ?? n} more people have`} answered, so nobody's answers stand out.`,
  alreadyUp: "The places are up. I'll update them when answers change.",
  privateAckLocked: (organiser: string) => `The plan is already locked. If something doesn't work for you, tell ${org(organiser, false)} or the group.`,
  onlyYou: "I only plan around what you tell me about yourself. If someone else needs something, they can text me.",
  privateUnclear: "I didn't catch a budget, food or time in that. Something like \"up to $15, no dairy, free after 6\" works.",
  stopDone: "Done. I won't text you again and I've deleted what you told me. The group won't hear anything about it.",
  movedToPrivate: (name: string) => `${name ? `Hey ${name}` : "Hey"}, you can tell me things like that here instead. It stays with me, and the group only sees places that work for everyone. Want me to plan around it? Just tell me here.`,
  bot: "Yes, I'm a bot. I plan meetups without anyone having to say their budget or food limits out loud.",
  what: "I'm Defuse, a bot that plans this meetup. Each person tells me privately what to plan around; the group only sees places that work for everyone.",
  whoSees: "Only me. The group never sees what you tell me privately, only places that work for everyone, with no names and no numbers.",
  whoSeesGroup: "Anything you text me privately stays with me. This chat only sees places that work for everyone.",
  help: "Text me privately what to plan around. In the group, reply with a number to vote. Text stop anytime.",
  cantDo: "No, I can't help with that. I can plan this meetup: text me what to plan around.",
  noPlan: "No plan going yet. Say \"plan dinner Thursday\" in the group and I'll set one up.",
  onePlanAtATime: (title: string) => `No, one plan at a time. "${title}" is still going; say "cancel plan" first to start another.`,
  cancelled: (title: string) => `Cancelled "${title}". I deleted everyone's answers.`,
  notOrganiser: (organiser: string) => `No, only ${org(organiser, false)} can do that. Anyone can vote with a number.`,
  waitingFor: (n: number, organiser: string) => `${n === 1 ? "One person hasn't" : "Some people haven't"} answered yet. ${organiser} can say "go" to post places now.`,
  options: (when: string | null, opts: PublicOption[], reasons: string[], closes: string): string[] =>
    opts.slice(0, 3).map((o, i) => `${i === 0 ? `${when ?? "Time to pick in the chat"}. ` : ""}${i + 1}) ${o.name}, ${o.price_label.replace(" (estimate)", "")}, ${reasons[i]}${i === Math.min(opts.length, 3) - 1 ? `. Vote with a number or a tapback. Closes ${closes}.` : ""}`),
  status: (n: number, size: number) => `${n} of ${size} answered so far. Say "go" in the group when you want the places posted.`,
  nothingFits: (organiser: string) => `No places on my list work for everyone yet. ${org(organiser)} can pick a place here in the chat.`,
  updated: "Options updated.",
  plan: (o: PublicOption, when: string | null) => `Plan: ${o.name}, ${when ?? "time to pick in the chat"}. ${o.address}.`,
  couldNot: "I couldn't post the places this time. Nothing was shared. Try \"go\" again in a minute.",
};

// The generic reasons allowed by SPEC.md section 5, given in a fixed order (never chosen per venue, so they say nothing about anyone).
export const REASONS = ["options for everyone", "within walking distance", "open during your window"];
