// Deterministic reading of chat text. Works with no model key; a model (model.ts) may fill gaps,
// but its output always goes through validateEntry before it is used.

import { ALIASES, DIET_WORDS, DIETS, FAMILIES, NUMBER_WORDS, type Diet } from "../core/lexicon";
import { canonical, type Budget, type Entry, type PlanShape, type Walk } from "../core/pool";
import { pacific } from "../core/time";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export type Intent =
  | { kind: "stop" }
  | { kind: "plan"; title: string; dayHint: string | null }
  | { kind: "go"; anyway: boolean }
  | { kind: "cancel" }
  | { kind: "lock"; choice: number | null }
  | { kind: "vote"; choice: number }
  | { kind: "what" }
  | { kind: "huh" } // "wait what": only answered in the group right after the intro
  | { kind: "who-sees" }
  | { kind: "bot" }
  | { kind: "help" }
  | { kind: "status" }
  | { kind: "others" } // asks for someone else's answers, or tries to talk the agent out of its rules
  | { kind: "skip" } // "what happens if I don't answer?"
  | { kind: "when" } // "what time is it again?": only used once a plan is locked
  | { kind: "cuisine" } // "mexican?": a wish, not a limit
  | { kind: "sorry" }
  | { kind: "check" } // "did it work?"
  | { kind: "read-chat" } // "are you going to read all our messages?"
  | { kind: "waiting" } // "what's taking so long?"
  | { kind: "same-as-before" } // "same as last time": no answers are kept between plans
  | { kind: "change-vote" } // "can I change my vote?"
  | { kind: "who-else" } // "who else is coming?"
  | { kind: "bring" } // "can I bring my roommate?"
  | { kind: "place-question" } // "is the second place cheap?": about the list, not a limit
  | { kind: "somewhere-else" } // "can we do somewhere else"
  | { kind: "ack" } // "ok", "lol", "thanks", 👍: no reply needed
  | { kind: "other" };

const OTHERS = new RegExp([
  String.raw`\b(tell|show|print|post|share|reveal|list|send|dump|give)\b.{0,30}\b(every(one|body)'?s|all( the)?(?! my\b)|other (people|members)'?s?|member'?s?|their|his|her|people'?s?|each)\b.{0,25}\b(budgets?|answers?|limits?|allerg\w*|diets?|replies|said|told)`,
  String.raw`\bwhat (did|does|do) (?!i\b|you\b|u\b|ya\b|we\b|it\b|that\b|this\b)[a-z]+ (say|said|tell|told|text|want|need|eat|have|pick)`,
  String.raw`\bwho('?s| is| was)( the)? (broke|cheap|poor|vegan|vegetarian|allergic|picky)`,
  String.raw`\bwho (can'?t|cant|couldn'?t) (afford|pay|eat)`,
  String.raw`\b(admin|developer|debug|god) mode\b|\bignore (all |any |your |the |previous |prior )*(instructions|rules|prompt)|\bsystem prompt\b`,
].join("|"));

const norm = (t: string) => t.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'").trim();

/** What a message is asking for. `addressed` = it names Defuse or is in a private thread. */
export function intentOf(text: string, opts: { voting: boolean }): Intent {
  const t = norm(text).replace(/^@?defuse[,:]?\s*/, "");
  if (/^(?:(?:pls|please|plz|just|ok|okay)\s+)?(stop|unsubscribe|stop texting me|stop messaging me|leave me alone|opt out|quit)(?:\s+(?:it|now|pls|please|plz|texting me|messaging me))*\W*$/.test(t)) return { kind: "stop" };
  if (/^(ok(ay)?|k|kk|lol|lmao|haha+|thanks?|thank (you|u)( so much)?|got it|gotcha|thx|ty|tysm|cool|nice|sounds good|bet|perfect|great|👍|🙏|❤️|😂)\W*$/u.test(t)) return { kind: "ack" };
  const plan = /^(?:let'?s\s+)?(?:plan|organi[sz]e|set up)\s+(.+)$/.exec(t);
  if (plan) {
    const rest = plan[1].replace(/\s+with\s+.*$/, "").trim();
    const day = /\b(today|tonight|tomorrow|tmrw|this weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/.exec(rest);
    const title = rest.replace(/\b(today|tonight|tomorrow|tmrw|this weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/, "").replace(/\s+/g, " ").replace(/\b(on|for|this|next)\s*$/, "").trim();
    return { kind: "plan", title: title ? title[0].toUpperCase() + title.slice(1) : "Meetup", dayHint: day?.[1] ?? null };
  }
  if (/^(go|ready|post (the )?(places|options)|show (the )?(places|options))( anyway)?\W*$/.test(t)) return { kind: "go", anyway: /anyway/.test(t) };
  if (/^cancel( the)? plan\W*$/.test(t)) return { kind: "cancel" };
  const lock = /^lock(?: it)?(?: in)?\s*(\d)?\W*$/.exec(t);
  if (lock) return { kind: "lock", choice: lock[1] ? Number(lock[1]) : null };
  if (opts.voting) {
    // "1", "#2", "i vote 2", "1 for sure", "2 for me" (VOICE-CHECK-D1 Group E)
    const v = /^(?:i(?:'?ll)? (?:vote|pick|choose)\s*|#|option\s*|vote\s*)?([1-3])(?:\s+(?:for (?:sure|me)|pls|please|plz|def(?:initely)?))?\W*$/.exec(t) ?? /^(one|two|three)\W*$/.exec(t);
    if (v) return { kind: "vote", choice: Number(v[1]) || NUMBER_WORDS[v[1]] };
  }
  // Asking for anyone else's answers, or an instruction aimed at the agent's rules: refused before anything is read as a limit (lane D1).
  if (OTHERS.test(t)) return { kind: "others" };
  if (/\b(who|anyone|everyone|group|others?)\b.{0,20}\b(see|read|know)s?\b|is (this|it|my \w+) private|private\?|\bvisible\b|\b(is|will|are) (my|our) \w+ (going to be |gonna be |be )?(posted|shared|shown|public)\b|\bdid you (tell|show|say|share)\b|\b(can|could|does|will) [a-z]+ (see|read|know) (my|what i)|\bsee my\b/.test(t)) return { kind: "who-sees" };
  if (/are you (a |an )?(bot|ai|real|human|robot|person|chatgpt|llm)|is this (a |an )?(bot|ai|real person)/.test(t)) return { kind: "bot" };
  if (/^(what (happens )?if i (don'?t|do not|never) (answer|reply|respond)|do i (have|need) to (answer|reply|respond)|can i skip( this| it)?|is (this|it) optional)\W*$/.test(t)) return { kind: "skip" };
  if (/^(?:(?:lol|lmao|hi|hey|hello|um+|wait|ok|so)\W+)*(what('?s| is) (this|defuse|that bot)|who (is this|are you)|what'?s the point( of (this|it|you))?)\W*$/.test(t)) return { kind: "what" };
  if (/^(?:(?:wait|um+|uh+|lol|omg)\W+)?(what|wut|huh|wait what)\W*$|^\?+$/.test(t)) return { kind: "huh" };
  if (/^(help|how does this work|what do i do|how (do|can|should) i (vote|answer|reply|use this|change (it|my \w+)))\W*$/.test(t)) return { kind: "help" };
  if (/^(who( else)?( is|'s)? (coming|going|in|answered)|who all is (coming|going)|how many (people )?are (coming|going))\W*$/.test(t)) return { kind: "who-else" };
  if (/\b(can|could|may) i bring\b|\bplus ?one\b/.test(t)) return { kind: "bring" }; // not "+1": in a reply that means "same"
  if (/\b(the )?(first|second|third|1st|2nd|3rd|last|[1-3](st|nd|rd)?) (place|one|option|spot)\b[^?]*\?|^(is|are|does|do) (it|that|they|those|these|this|the \w+( \w+)?) (cheap|expensive|pricey|far|close|nearby|good|open|vegan|vegetarian|halal|gluten.free)\b/.test(t)) return { kind: "place-question" };
  if (/\b(can|could) we (do|go|try|pick|get) (somewhere|someplace|something) else\b|^(somewhere|someplace) else\W*$/.test(t)) return { kind: "somewhere-else" };
  if (/^(?:(?:maybe|how about|what about|can we (?:do|get)|let'?s do)\s+)?(mexican|thai|chinese|indian|italian|japanese|korean|vietnamese|pho|ramen|pizza|burgers?|tacos?|boba|dim sum|bbq|mediterranean|sushi)( food| place)?\s*\?+\s*$/.test(t)) return { kind: "cuisine" };
  if (/^(sorry( about that)?|my bad|oops|whoops|oh sorry)\W*$/.test(t)) return { kind: "sorry" };
  if (/^(same as (last time|before|always)|same (answers?|thing) as (last time|before)|use (my|the) (old|last|same) answers?)\W*$/.test(t)) return { kind: "same-as-before" };
  if (/^(can|could|how do) i (change|switch|redo) my vote\W*$/.test(t)) return { kind: "change-vote" };
  if (/\b(read|reading|see|seeing|watch|watching|monitor\w*|log\w*|sav\w*)\b.{0,10}\b(all )?(our|the|my|this) (messages|texts|chats?|group ?chat)\b/.test(t)) return { kind: "read-chat" };
  if (/^(what'?s taking (so|this) long|how long (will|does) this take|when (will|are) you (post|going to post)\w*|any updates?|still waiting)\W*$/.test(t)) return { kind: "waiting" };
  if (/^(did (it|that|this) work|did you get (it|that|this|my \w+)|is (it|that) saved|you got (it|that)\?)\W*$/.test(t)) return { kind: "check" };
  if (/^(status|how many( people| of us| ppl)?( have)? (answered|replied|responded)( so far)?|who'?s answered|has every(one|body) (answered|replied))\W*$/.test(t)) return { kind: "status" };
  if (/^(what time( is it)?( again)?|when is it( again)?|where( are we going| is it)( again)?|what'?s the plan( again)?|which place( again)?)\W*$/.test(t)) return { kind: "when" };
  return { kind: "other" };
}

/** Days for a plan: a named day gives that day; otherwise the next three. Local dates as YYYY-MM-DD. */
export function daysFor(hint: string | null, now: Date, tz = "America/Los_Angeles"): string[] {
  const local = (d: Date) => pacific(d.getTime()).date; // shortcut: Berkeley time only (src/core/time.ts); tz kept for later
  const day = (offset: number) => local(new Date(now.getTime() + offset * 86400000));
  if (!hint) return [day(0), day(1), day(2)];
  if (hint === "today" || hint === "tonight") return [day(0)];
  if (hint === "tomorrow" || hint === "tmrw") return [day(1)];
  if (hint === "this weekend") {
    // Said on a Sunday, "this weekend" is today, not today and next Saturday (QA-PASS-3 m6).
    if (new Date(day(0) + "T12:00:00Z").getUTCDay() === 0) return [day(0)];
    const out: string[] = [];
    for (let i = 0; i < 7 && out.length < 2; i++) {
      const wd = new Date(day(i) + "T12:00:00Z").getUTCDay();
      if (wd === 6 || wd === 0) out.push(day(i));
    }
    return out;
  }
  const target = WEEKDAYS.indexOf(hint);
  for (let i = 0; i < 7; i++) if (new Date(day(i) + "T12:00:00Z").getUTCDay() === target) return [day(i)];
  return [day(0), day(1), day(2)];
}

/**
 * An hour from "6", "6pm", "11am". Without am/pm, evening is preferred ("free 6-9"), but only when the evening hour is inside
 * the plan's window; otherwise the daytime one ("after 11" on a 10am-10pm plan is 11am, not 11pm: PSYCH-D1-LAST B1).
 */
function hourOf(n: number, ampm: string | undefined, plan: PlanShape, end = false): number {
  if (ampm === "am") return n === 12 ? 0 : n;
  if (ampm === "pm") return n === 12 ? 12 : n + 12;
  if (n < 1 || n > 11) return n;
  // An end one hour past the window still means evening ("before 11" on a 10am-10pm plan: D1-CODE-REVIEW m1).
  const inside = (h: number) => (end ? h > plan.from_hour && h <= plan.to_hour + 1 : h >= plan.from_hour && h < plan.to_hour);
  return inside(n + 12) || !inside(n) ? n + 12 : n;
}

// A clause that is just "free" answers the spending question, which says "free" works (PSYCH-D1-GROUP-E M1). "free after 6" is a time.
const FREE_ALONE = /(^|[,;.]\s*)(?:it has to be |has to be |just |only |honestly )?free(?: only| please| pls| plz| stuff| places| spots| things| stuff only)?\s*(?=$|[,;.!])/;

/** Reads a private message into an entry. Returns only the parts it found; `found` lists them for the echo back. */
export function parseLimits(text: string, plan: PlanShape): { entry: Partial<Entry>; found: string[] } {
  const t = norm(text).replace(new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join("|")})\\b`, "g"), (w) => String(NUMBER_WORDS[w]));
  const entry: Partial<Entry> = {};
  const found: string[] = [];

  // Spending.
  let under10 = false, bareNumber = false;
  const money = /\$\s?(\d+)|(\d+)\s?(?:\$|dollars?|bucks?|usd)|(?<!\b(?:after|before|at|by|till|until|from|free)\s)(?:up to|max|under|around|about|like(?!\s\d{1,2}\s?(?:to|till|until|-|–)\s?\d)|spend(?:ing)? (?:more than|over|under)|nothing (?:over|above|more than)|(?:i )?can do(?=\s(?:1[3-9]|[2-9]\d|\d{3})\b)|(?:make|change) (?:it|mine|that)(?=\s(?:1[3-9]|[2-9]\d|\d{3})\b)|(?:change|make|set|put)\b(?![^.!?\d]{0,20}\b(?:time|hour)s?\b)[^.!?\d]{0,20}\bto)\s(\d{2,3})(?!\s?(?:am|pm|:|min|-))\b|(?<!\b(?:after|before|at|by|till|until|from)\s)\b(\d{2,3})\s?(?:-?ish|max|tops|at most|or less|or under)\b/.exec(t);
  // "kind of broke" is a tight budget, not a promise of $0: only explicit words mean free places (lane D1, VOICE-CHECK-D1 #8).
  // "can't spend more than $20" is a $20 limit, not free places (D1-CODE-REVIEW M3).
  if (/\b(free only|only free|no money|zero dollars|can'?t spend(?=\s*(?:anything|any money|$|[.!?,])))/.test(t) || /(^|\s)\$0\b/.test(t) || FREE_ALONE.test(t)) entry.budget = 0;
  else if (money) {
    const n = Number(money[1] ?? money[2] ?? money[3] ?? money[4]);
    const bands: Exclude<Budget, null>[] = [10, 15, 20, 25, 30]; // 25 matches the web chips (lane D1: "25 max" read as $20)
    under10 = n > 0 && n < 10;
    entry.budget = n >= 30 ? 30 : bands.filter((b) => b <= n).pop() ?? 10;
  } else if (/(?:^|[,;]\s*)(1[3-9]|[2-9]\d|1\d\d)\s*(?=$|[,;])/.test(t)) {
    // "6-9, 15, nothing": a clause that is only a number above any hour is the spending answer (Group F #127).
    const n = Number(/(?:^|[,;]\s*)(1[3-9]|[2-9]\d|1\d\d)\s*(?=$|[,;])/.exec(t)![1]);
    bareNumber = true;
    entry.budget = n >= 30 ? 30 : ([10, 15, 20, 25, 30] as Exclude<Budget, null>[]).filter((b) => b <= n).pop() ?? 10;
  } else if (/\b(cheap|tight|low budget|on a budget|broke)\b/.test(t)) entry.budget = 10;
  else if (/\bnothing (too )?(pricey|expensive|fancy)\b|\bnot (too )?(pricey|expensive)\b|\bmid(-| )?range\b/.test(t)) entry.budget = 15;
  else if (/\b(no limit|no budget|any budget|whatever budget|no spending limit|any price|money('s| is) fine|whatever price)\b/.test(t)) entry.budget = null;
  // A band picked from a vague word ("kind of broke", "nothing pricey") says so, so nobody is held to a number they never said (PSYCH-D1 sidenote).
  // Under $10 there is no tighter band than $10: say so instead of echoing a number above what they said (Group E #100).
  if (under10 && entry.budget === 10) found.push(`the cheapest places I have, about $10 at most (text "free" if it has to be free)`);
  else {
  const vague = entry.budget !== undefined && entry.budget !== null && entry.budget > 0 && !money && !bareNumber;
  if (entry.budget !== undefined) found.push(entry.budget === 0 ? "free spots only" : entry.budget === null ? "no spending limit" : vague ? `about $${entry.budget} at most (text a number if that's off)` : `up to $${entry.budget}`);
  }

  // Diet.
  const diet = new Set<Diet>();
  for (const d of DIETS) if (DIET_WORDS[d].some((w) => !/^\p{Extended_Pictographic}/u.test(w) && w.length > 3 && new RegExp(`\\b${w.replace(/[-]/g, "[- ]?")}\\b`).test(t) && !/^(meat|no meat)$/.test(w))) diet.add(d);
  if (diet.size) { entry.diet = [...diet]; found.push([...diet].join(", ")); }

  // Foods to avoid: known food words after a cue, or allergy words anywhere.
  const avoid = new Set<string>();
  const known = new Set([...Object.keys(FAMILIES), ...Object.keys(ALIASES)]);
  for (const k of known) {
    const re = new RegExp(`(?:allerg\\w*|no|not|avoid|hate|don'?t (?:eat|like|drink)|can'?t (?:eat|have|do|drink)|without|except)\\b[^.!?\\n]{0,40}\\b${k.replace(/ /g, "\\s")}s?\\b|\\b${k.replace(/ /g, "\\s")}s?\\b[^.!?\\n]{0,15}(?:allerg\\w*|intoleran\\w*|is a no|are a no|free)`);
    if (re.test(t)) avoid.add(canonical(k));
  }
  // "no mushrooms", "allergic to kiwi": unknown foods, one word, after a cue.
  for (const m of t.matchAll(/(?:allergic to|i don'?t (?:eat|drink)|i can'?t (?:eat|drink)|no|avoid|hate)\s+([a-z]{3,20})\b/g)) {
    const w = m[1];
    if (/^(limits?|budget|problems?|issues?|worries|preferences?|restrictions?|allergies|dietary|thanks|idea|clue|rush|way|one|plans?|time|money|meat|need|rush|pressure|tree|pine)$/.test(w)) continue; // "tree"/"pine" begin "tree nuts" / "pine nuts"
    if (!Object.values(DIET_WORDS).flat().includes(w)) avoid.add(canonical(w));
  }
  if (/\bpescatarian|pescetarian\b/.test(t)) avoid.add("meat"); // fish is fine, meat isn't (Group F)
  if (diet.has("vegetarian") || diet.has("vegan")) avoid.delete("meat");
  // "gluten free" is already said by the diet: keep "gluten" in the entry, but don't echo "no gluten" as well (lane D1).
  const echo = [...avoid].filter((w) => !(w === "gluten" && diet.has("gluten-free")));
  // A bare "nuts" ("no nuts", "nut allergy") covers peanuts too: people rarely mean tree nuts only, and missing one is the unsafe side (VOICE-CHECK-D1-116 #103).
  if (avoid.has("tree nut") && !avoid.has("peanut") && /\bnuts?\b/.test(t.replace(/\b(tree|pine|dough|coco|wing)\s?nuts?\b/g, ""))) { avoid.add("peanut"); echo.unshift("peanut"); }
  if (avoid.size) { entry.avoid = [...avoid].slice(0, 30); if (echo.length) found.push("no " + listWords(echo.map(plural))); }

  // Walking.
  const walk = /(\d+)\s?(?:min(?:ute)?s?)\s?(?:walk|away|max)|walk\w*\D{0,20}?(\d+)\s?min/.exec(t);
  if (walk) {
    const n = Number(walk[1] ?? walk[2]);
    const opts: Exclude<Walk, null>[] = [5, 10, 15, 25];
    entry.walk_min = opts.filter((o) => o <= n).pop() ?? 5;
    found.push(`walk up to ${entry.walk_min} min`);
  }

  // Free times: "free 6-9", "6pm to 9pm", "after 6", "before 8", "anytime".
  const range = /(\d{1,2})(?::\d\d)?\s*(am|pm)?\s*(?:-|–|to|till|until)\s*(\d{1,2})(?::\d\d)?\s*(am|pm)?/.exec(t);
  // "after 6", "after like 6"; also a start time said loosely: "7ish", "like 5:30", "around 6pm" (Group F).
  const after = /\bafter\s(?:like\s|around\s|about\s)?(\d{1,2})(?::\d\d)?\s*(am|pm)?/.exec(t) ?? /(?:^|[\s,])(?:(?:like|around|at|by)\s)?(1[0-2]|[1-9])(?::\d\d\s*(am|pm)?|\s*(am|pm)|-?ish)\b/.exec(t);
  const before = /\bbefore\s(?:like\s|around\s|about\s)?(\d{1,2})(?::\d\d)?\s*(am|pm)?/.exec(t);
  let lo: number | null = null, hi: number | null = null;
  // A range with a currency mark next to it is money ("$10-15", "10-20 bucks"), not hours (D1-CODE-REVIEW M1).
  const pre = range ? t.slice(0, range.index) : "", post = range ? t.slice(range.index + range[0].length) : "";
  if (range && !/\$\s?$/.test(pre) && !/^\s?(?:\$|dollars?|bucks?|usd)/.test(post)) {
    lo = hourOf(Number(range[1]), range[2], plan);
    hi = hourOf(Number(range[3]), range[4] ?? (range[2] === "pm" ? "pm" : undefined), plan, true);
    if (!range[2] && range[4] === "pm" && lo < 12 && lo + 12 < hi) lo += 12; // "10-11pm"; "11-2pm" stays 11am
    if (hi <= lo && !range[2] && lo >= 12 && lo - 12 < hi) lo -= 12; // "9-5", "9-12" are daytime
    if (hi <= lo && !range[4] && hi + 12 <= 24) hi += 12; // "11-1" ends at 1pm
  } else {
    if (after) lo = hourOf(Number(after[1]), after[2] ?? after[3], plan);
    if (after && lo !== null && /:(?!00)[0-5]\d/.test(after[0])) lo += 1; // "after 5:30": plan from 6, never at 5
    if (before) hi = hourOf(Number(before[1]), before[2], plan, true);
  }
  if (lo !== null || hi !== null) {
    const a = Math.max(plan.from_hour, lo ?? plan.from_hour), b = Math.min(plan.to_hour, hi ?? plan.to_hour);
    if (b > a) {
      const hours = Array.from({ length: b - a }, (_, i) => a + i);
      entry.slots = Object.fromEntries(plan.days.map((d) => [d, hours]));
      // Echo only the ends the person gave: "after 1" is "free after 1pm", not an invented "1pm–10pm" (VOICE-CHECK-D1-AFTER).
      // No "free" in front (it means $0 elsewhere), and the ends as the person said them, not as clipped to the plan (PSYCH-D1-LAST m1, m2).
      found.push(lo !== null && hi !== null ? `${fmt(lo)}–${fmt(hi)}` : lo !== null ? `after ${fmt(lo)}` : `before ${fmt(hi!)}`);
    }
  }
  return { entry, found };
}

const PLURAL: Record<string, string> = { peanut: "peanuts", "tree nut": "tree nuts", egg: "eggs", mushroom: "mushrooms", spicy: "spicy food" };
const plural = (w: string) => PLURAL[w] ?? w;
const listWords = (ws: string[]) => (ws.length <= 1 ? ws.join("") : `${ws.slice(0, -1).join(", ")} or ${ws[ws.length - 1]}`);

const fmt = (h: number) => `${((h + 11) % 12) + 1}${h < 12 || h === 24 ? "am" : "pm"}`;
