// Every message a person can receive from the agent, in one place, so the psychologist can review them all.
// Rules (IMESSAGE.md I5): the answer first, short, at most 3 bubbles a turn, a link alone in the last bubble,
// sentence case, no sign-offs, no filler, nothing about anyone's silence or choices.
// Reviewed: docs/reviews/PSYCH-AGENT-REVIEW.md and docs/reviews/VOICE-CHECK.md.

import type { PublicOption } from "../core/venues";

// A relay may not know names; then the words fall back to neutral ones.
const hi = (n: string) => (n ? `Hi ${n}` : "Hi");
const org = (o: string, start = true) => o || (start ? "Someone in this chat" : "the person who started the plan");
/** "Study session" -> "the study session"; "CS 61B review" stays as it is. */
export const planName = (title: string) => (/^[A-Z][a-z]+(\s|$)/.test(title) && !/\d/.test(title) ? "the " + title[0].toLowerCase() + title.slice(1) : title);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// The legend and caution under the places. Kept word for word in the leak check's allowed phrases (src/core/leakcheck.ts).
/** The shortest run of words from the first title that matches no other title, for the "which plan" example. */
function uniquePrefix(titles: string[]): string {
  const words = titles[0].toLowerCase().split(/\s+/).filter(Boolean);
  for (let k = 1; k <= words.length; k++) {
    const pre = words.slice(0, k).join(" ");
    if (!titles.slice(1).some((t) => t.toLowerCase().includes(pre))) return pre;
  }
  return words.join(" ") || "dinner";
}

export const OPTIONS_FOOTER = "These fit the answers I have; $ is under $12 each, $$ under $20 (estimates). Check menus for allergies.";
/** Groups of 3 or fewer: no prices at all (PRO-BAR M2). */
export const OPTIONS_FOOTER_SMALL = "These fit the answers I have. Check menus for allergies.";
/** Only free spaces listed (no menus): the first sentence of the small footer. */
export const OPTIONS_FOOTER_FREE = "These fit the answers I have.";
/** Added to the footer when no time fits everyone. */
export const NO_TIME_LINE = "No time fits everyone's answers yet, so agree on one here.";

export const W = {
  groupIntro: (organiser: string, title: string) => [
    `Hi, I'm Defuse, a bot. ${org(organiser)} asked me to help plan ${planName(title)}. In a minute I'll text each of you separately to ask what to plan around.`,
    "What you tell me stays out of this chat; it only sees places that work for everyone. Skip it if you like and I'll plan with what I have. Say stop and I'll leave you out.",
  ],
  privateFirst: (name: string, organiser: string, title: string, day: string, isOrganiser = false) => [
    isOrganiser
      ? `${hi(name)}, it's Defuse. You added me to plan ${planName(title)}, so I'm asking you privately too.`
      : `${hi(name)}, it's Defuse, the bot ${organiser || "someone"} added to your group chat to plan ${planName(title)}. That's how I have your number.`,
    `Quick one: what time works for you${day ? " " + day : ""}? Something like "${/\b(brunch|breakfast|lunch|coffee|morning)\b/i.test(title) ? "after 11am" : "after 6"}" or "anytime" is fine. The group won't see your answer. No reply is fine. Say stop and I'm gone.`,
  ],
  askSpend: (_optional: boolean) => `Roughly how much would you like to spend each? A number, "free" or "no limit" all work, and skipping is fine.`,
  askFood: (_optional: boolean) => `Last one: anything you can't or won't eat? "Nothing" works too. You can change any of this by texting me.`,
  // "no" to the food question when a budget is already saved is "nothing else", not "nothing" (VOICE-CHECK-D1-FINAL #7).
  privateAck: (found: string[], hasOther = false) => (found.length ? `Got it: ${found.join(", ")}.` : hasOther ? "Got it, nothing else to plan around." : "Got it, nothing to plan around."),
  // Honest about the batching: an update needs a couple of changed answers and lands on the hour (PRO-BAR B2, SECURITY-REVIEW-3 M1).
  lateFood: "The places already posted don't include this yet, so check the menu before you order. The list updates on the hour once two or more people have changed answers, unless the plan locks first. The group won't see this.",
  lateOther: "The places already posted don't include this yet. The list updates on the hour once two or more people have changed answers, unless the plan locks first. The group won't see this.",
  /** To someone whose late change never made it into the list because the plan locked first (PSYCH-D1 M2). */
  lockedBeforeChange: (organiser: string) => `The plan locked before your change was added, so the place may not account for it. If it doesn't work for you, you can tell ${org(organiser, false)} or the group; they won't see what you told me.`,
  confirmFood: (w: string) => `Do you want me to plan around no ${w}? Text "no ${w}" and I will.`,
  nowIncluded: "The places in the group now account for what you told me.",
  privateAckLocked: (organiser: string) => `The plan is already locked. If something doesn't work for you, tell ${org(organiser, false)} or the group.`,
  privateUnclear: "Not sure what you mean. You can tell me things like \"up to $15\", \"no dairy\" or \"free after 6\".",
  onlyYou: "No, I only plan around what you tell me about yourself. If someone else needs something, they can text me.",
  stopDone: "Done. I won't text you again and I've deleted what you told me. The group won't hear anything about it.",
  movedToPrivate: (name: string) => `${name ? `Hey ${name}` : "Hey"}, I saw your note in the group. I haven't planned around it. Tell me here what you'd like me to use; the group won't see it.`,
  badTitle: "I can't use that as the plan's name, because the whole chat sees it. Try \"defuse plan study session Thursday\".",
  bot: "Yes, I'm a bot. I plan meetups without anyone having to say their budget or food limits out loud.",
  what: "I'm Defuse, a bot that plans this meetup. Each person tells me privately what to plan around; the group only sees places that work for everyone.",
  /** "wait what" right after the intro: once per plan; the opt-out goes private (PSYCH-D1-LAST m3). */
  huhGroup: (organiser: string) => `I'm Defuse, a bot ${organiser || "someone here"} asked to plan this. I'm texting each person separately. To be left out, text me stop.`,
  /** To each person who answered, when the places go up with no shared time (PSYCH-D1-LAST M1). */
  noTimeFound: "I couldn't find a time that fits everyone's answers, so the group will agree on one. I haven't said anything about anyone's hours.",
  whatGroup: (organiser: string) => `I'm Defuse, a bot ${organiser || "someone here"} asked to plan this. I'm texting each person separately. Say stop to be left out.`,
  // PSYCH-D1 B1: name every reader, not just who can't see (docs/PRIVACY.md rows 7, I5, I6).
  whoSees: "Not the group, and not the person who started the plan: they see places that fit everyone, never anyone's answers. Whoever runs Defuse can read what you send me, and so can the services that carry my texts and help me read them.",
  noShare: "No, I don't tell anyone in the group what someone else told me, not even whoever started the plan. The group only sees places that work for everyone.",
  skip: "Nothing happens, and I won't text you about it again. I plan with the answers I have; nobody in the chat is told who answered, and whoever started the plan sees at most how many.",
  nothingToLock: "Nothing to lock yet: the places aren't up. Say \"go\" in the group to post them.",
  couldNotStart: "I couldn't start the plan just now, and nothing was saved. Say \"defuse plan\" and the day in the group again in a few minutes.",
  whoSeesGroup: "Anything you text me privately stays out of this chat. It only sees places that work for everyone.",
  help: "Text me here what to plan around. In the group, reply with a number to vote. Text stop anytime.",
  helpGroup: "Text me privately what to plan around. Here, reply with a number to vote. Say stop anytime.",
  noCuisine: "No, I can't pick a kind of food. I plan around what you can't or won't eat, and the group votes on what fits.",
  noWorries: "No worries. Text me here what to plan around, like \"after 6\" or \"no dairy\".",
  saved: "Yes, I have what you told me. Until the plan is locked, you can text me to change it.",
  planEnded: (title: string) => `There's no plan going right now: ${planName(title)} has ended and I deleted everyone's answers. Anyone in the group can start a new one with "defuse plan" and a day.`,
  noMemory: "I don't carry answers over from earlier plans, so tell me again here. What time works for you?",
  changeVote: "Yes: reply in the group with a different number, and your newest vote is the one that counts.",
  readChat: "Yes, I see every message here so I can catch votes and commands. I don't use anything else said here. If someone shares something personal, I text them privately instead. The service that carries my texts can see this chat too.",
  waiting: (organiser: string) => `The places go up when everyone's in. ${cap(org(organiser, false))} can also say "go" to try sooner.`,
  whoElse: "I'm planning for everyone in the group chat, and I don't keep track of who's coming. I don't say who has answered or what anyone said.",
  bring: (organiser: string) => `That's up to ${org(organiser, false)} and the group. I can only plan around people who are in the group chat.`,
  placePrice: (n: number, mark: string) => `Option ${n} is marked ${mark}: ${mark === "$" ? "under about $12 each" : mark === "$$" ? "under about $20 each" : "about $20 or more each"}, an estimate. Check the menu before you order.`,
  placeQuestion: "I don't know more about the places than the list says, and prices are estimates. The places fit the answers I had when I posted them. If you want a different price limit, text me the most you'd like to spend.",
  // Sent in the group during the vote (PSYCH-D1-NEW-LINES M1): addressed to anyone, no promise the list will change.
  somewhereElse: (organiser: string) => `If these don't work, anyone can text me privately what to plan around. I update the list on the hour once enough answers have changed, unless ${org(organiser, false)} locks the plan first.`,
  howVote: "Once the places are up, reply in the group with the number of the one you want, or react 👍 to that place's message. Your newest vote counts.",
  cantDoPrivate: "No, I can't do that. I plan around times, spending and food; text me any of those.",
  cantDo: "No, I can't do that. I plan around times, spending and food; text me those privately.",
  noPlan: "I'm Defuse, a bot that helps a group plan a meetup. I don't have a plan going with you. To start one, add me to your group chat and say \"defuse plan dinner Thursday\".",
  onePlanAtATime: (title: string, organiser: string) => `${cap(planName(title))} is still going, so I can't start another yet. ${organiser || "Whoever started it"} can say "cancel plan" to end it; that deletes everyone's answers.`,
  daysOver: (title: string) => `The days for ${planName(title)} are over, so I've closed it and deleted everyone's answers. Say "defuse plan" and a new day to start again.`,
  cancelled: (title: string) => `Cancelled ${planName(title)}. I deleted everyone's answers.`,
  notOrganiser: (organiser: string) => `Only ${org(organiser, false)} can do that. You can still text me what to plan around.`,
  needMore: (answered: number, size: number, need: number, anyway = false) => size <= 3 && anyway ? "Not yet, even with \"go anyway\": with this few answers, the places could hint at what someone said. I'll post them once everyone has answered, or you can say \"go anyway\" again later." : size <= 3 ? "No, not yet. With this few answers, the places could hint at what someone said. I'll post them once everyone has answered, or you can say \"go\" again later." : `Not yet: ${answered} of ${size} have answered. I post once ${need} have, so no single answer stands out. Say "go" again then.`,
  whichPlan: (titles: string[]) => `You're in ${titles.length} plans with me: ${titles.map((t) => planName(t)).join(" and ")}. Which one is this for? Send it again with the plan's name and a colon first, like "${uniquePrefix(titles)}: your answer". I haven't saved that message, and nobody in either group can see it.`,
  busy: "I can't start a new plan right now. Say \"defuse plan\" again in about an hour and I'll start it.",
  planCap: "No, that's enough new plans for this chat today. Try again tomorrow.",
  // Groups of 3 or fewer get no count, even privately (PSYCH-IMESSAGE finding 3; PSYCH-D1-FINAL-LINES sidenote).
  confirmFew: (n: number, size = 99) => size <= 3 ? `Not everyone has answered yet. With this few, the places can hint at what people said. Say "go anyway" in the group to post them.` : `Only ${n} ${n === 1 ? "person has" : "people have"} answered. With this few, the places can hint at what people said. Say "go anyway" in the group to post them.`,
  smallGroup: "With only a few of you, someone could sometimes guess an answer from which places show up.",
  alreadyUp: "The places are up. I update them in batches when answers change.",
  status: (n: number, size: number) => `${n} of ${size} answered so far. Say "go" in the group when you want the places posted.`,
  options: (when: string | null, opts: PublicOption[], closes: string): string[] => {
    const priced = opts.some((o) => o.kind !== "free" && o.price_label !== null);
    // No prices at all in small groups, not even ", free": that alone hints at a $0 limit (QA-PASS-3 m5).
    const price = (o: PublicOption) => (!priced ? "" : o.kind === "free" ? ", free" : o.price_label === null ? "" : `, ${o.price_label.replace("Price not listed", "price not listed")}`);
    // No shared time: the list opens on "1)" and the footer asks the group to agree on one (PSYCH-D1-LAST M1).
    const lines = opts.slice(0, 3).map((o, i) => `${i === 0 && when ? `${when}. ` : ""}${i + 1}) ${o.name}${price(o)}`);
    // Free campus spaces have no menu: don't tell people to check one (VOICE-CHECK-D1 #21).
    const footer = priced ? OPTIONS_FOOTER : opts.slice(0, 3).every((o) => o.kind === "free") ? OPTIONS_FOOTER_FREE : OPTIONS_FOOTER_SMALL;
    lines[lines.length - 1] += `\n${footer}${when ? "" : " " + NO_TIME_LINE} Reply with a number to vote, or react 👍 to the place you want. Closes ${closes}.`;
    return lines;
  },
  nothingFits: (organiser: string) => `I couldn't find places to suggest this time. ${org(organiser)} can pick a place here in the chat.`,
  updated: "Options updated. Please vote on the new list.", // IMESSAGE.md I2 wording, plus what to do; one text whether or not anyone had voted (SECURITY-REVIEW-3 m2)
  plan: (o: PublicOption, when: string | null, byVotes: boolean) => `${byVotes ? "Most votes" : "Going with"}: ${o.name}${when ? `, ${when}` : "; agree on a time here"}. ${o.address.replace(/, CA$/, "")}.`,
  couldNot: "I couldn't post the places this time. Nothing was shared. Try \"go\" again in a minute.",
  sayInGroup: "Say that in the group chat and I'll do it there.",
  fewForStatus: "I'll post the places once everyone has answered. You can also say \"go\" in the group to try sooner.",
};
