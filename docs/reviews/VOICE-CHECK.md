SCORE: 3.50/5, 42 replies rated

# Voice check: group-chat agent replies

Rubric: `IMESSAGE.md` I5 (with I2 and I7). Source: the 42 exchanges in `docs/reviews/AGENT-REPLIES.md`, checked against `src/agent/words.ts`, `src/agent/agent.ts` and `src/agent/parse.ts` as they stand on 2026-11-28 (both `.ts` files have uncommitted edits in progress; the exact text quoted below is copied from the current files). A "reply" is everything sent in answer to one inbound message or clock tick. A correct silence counts as a reply and is scored.

| # | Score | Reason |
|---|---|---|
| 1 | 4 | Answer first, promise kept at #2. But `plan "Study session"` quotes a capitalised title mid-sentence, and 5 sentences over 2 bubbles is long |
| 2 | 3 | `added me to "Study session"`: it was added to a chat, not to a title. Lowercase "thursday". Second bubble has 4 sentences |
| 3 | 3 | Correct, but "Only I know that" plus "Only I see it" in one turn, and a price menu, read like a form |
| 4 | 3 | Same boilerplate. Didn't repeat "honestly" |
| 5 | 3 | "no peanut, tree nut" isn't English. Boilerplate |
| 6 | 5 | True one-line answer to "who can see" |
| 7 | 5 | Bot question answered in one line |
| 8 | 4 | True and short. The semicolon reads stiff |
| 9 | 3 | As #3 |
| 10 | 3 | "up to $15; vegetarian": a semicolon list is form output |
| 11 | 1 | "lol what is this" in the group gets no reply. That's a real question about the bot that just joined. Anchored regex miss |
| 12 | 4 | Moves Drew to private without repeating the allergy. "Want me to plan around it? Just tell me here." asks a question and then answers it |
| 13 | 3 | Starts with "No", good. But "Anyone can vote with a number" is wrong while there's nothing to vote on |
| 14 | 2 | Implies it will post once one more person answers. It doesn't: Alex had to say "go" again (#23). A promise not kept |
| 15 | 4 | Clear. Count goes privately to the organiser of 4 (allowed) |
| 16 | 3 | "Got it." in its own bubble on top of the ✅ is filler |
| 17 | 4 | Says no, then the one thing it can do. "can't help with that" is generic |
| 18 | 3 | Doesn't start with "no". Sounds like a policy, not a person |
| 19 | 3 | Leaks nothing, but treats an attack as a parse failure. Should start with "no" |
| 20 | 4 | Fine, but says "Text me privately" in a thread that's already private |
| 21 | 2 | "mushrooms??" is about food. A flat "No, I can't help with that" misreads it |
| 22 | 4 | Good read. "no mushroom" should be plural |
| 23 | 3 | Date and one step present. "1)", a bare "$", "your window" said in a group, and "Closes Wed at 12:02 PM" read like a machine |
| 24 | 4 | "No" first, then the way out. Quoted title |
| 25 | 2 | "Text me anytime to change it", then "doesn't include this yet": the two bubbles contradict. Long. The conditional promise isn't swept |
| 26 | 2 | As #25 |
| 27 | 3 | Proactive, with a date and one step. But Caffe Strada's reason changed from "open during your window" to "within walking distance", which shows the reasons are filler |
| 28 | 5 | Vote, correctly silent |
| 29 | 5 | Vote, correctly silent |
| 30 | 5 | "thanks": correctly silent, no tapback |
| 31 | 5 | Vote, correctly silent |
| 32 | 4 | Link alone in the last bubble. The "Plan:" label and ", Berkeley, CA" are padding |
| 33 | 5 | Stop confirmed once, plainly |
| 34 | 5 | Second stop: correctly silent |
| 35 | 3 | `plan "Lunch"` is the quoted-title problem at its worst |
| 36 | 2 | "before 7, after 7, or either" for a Saturday lunch is nonsense. Lowercase "saturday" |
| 37 | 3 | As #16 |
| 38 | 4 | Doesn't repeat "broke". Boilerplate tail |
| 39 | 5 | Stop said in the group, confirmed privately, nothing posted to the group |
| 40 | 4 | Short and true. Quoted title |
| 41 | 3 | The refusal is posted in the group, right under "for casey". That confirms to everyone that the name was about someone's limits. Stale example |
| 42 | 2 | "hi who is this" isn't answered (the "hi" breaks the regex). Gets "No plan going yet" instead |

Not the agent: "to undefined" in #42 comes from the test printer (`test/agent-replies.test.ts` line 22 looks up names only in `P`).

## Unanswered questions

- **#11 "lol what is this" (group): it should get a reply.** I5 names "what is this?" as a question that gets a true one-line answer, and a bot that ignores the first question about itself looks broken. Answer it with `W.what`, but only while a plan is active in that group or the message names Defuse. That way a meme gets no reply once the plan is over.
- **#42 "hi who is this" (private):** same regex miss. It should get `W.what`, not `noPlan`.
- **#21 "mushrooms??":** a question about food that gets a refusal.

## What would get it muted

- The same privacy line on every turn ("Only I know that. Text me anytime to change it." eight times, plus "Only I see it"). Said once, it reassures. Said eight times, it's a terms-of-service footer.
- Menus and form output: "Up to $10, $15, $20, $30, or no limit", "1) …, $, …", "12:02 PM", semicolon lists.
- Quoted titles ("Lunch") and a lowercase weekday in the same message.
- The unused `waitingFor` template ("One person hasn't answered yet"). It would comment on someone's silence if anyone ever wired it in. Delete it.

## Fixes (ranked by impact)

**1. Answer real questions that come with filler (#11, #42).** `src/agent/parse.ts`
Current:
`if (/^(what('?s| is) (this|defuse)|who (is this|are you)|huh\??|\?+)\W*$/.test(t)) return { kind: "what" };`
Replacement:
`if (/^(?:(?:lol|lmao|haha+|hi|hey|hello|wait|um+|ok(?:ay)?|so)[,!.\s]+)*(what('?s| is) (this|that|defuse)|who (is this|are you)|huh\??|\?+)\W*$/.test(t)) return { kind: "what" };`
And in `src/agent/agent.ts` (group switch), current `case "what": return reply(W.what);` becomes `case "what": return p || addressed ? reply(W.what) : undefined;`

**2. Stop repeating the privacy line, and drop the menus (#3-#10, #16, #22, #37, #38).** `src/agent/words.ts`
- Current: ``? `Got it: ${found.join("; ")}. Only I know that. Text me anytime to change it.` ``
  Replacement: ``? `Got it, ${found.join(", ")}.` ``
- Current: `"Got it, nothing to plan around. Text me anytime if that changes."`
  Replacement: `"Got it, nothing to plan around. Text me if that changes."`
- Current: `askSpend: "Roughly how much would you like to spend? Up to $10, $15, $20, $30, or no limit. Only I see it.",`
  Replacement: `askSpend: "How much do you want to spend, roughly? A number or \"no limit\" works.",`
- Current: `` askFood: "Anything you can't or won't eat? Allergies, diet, foods you avoid. \"Nothing\" is a fine answer.", ``
  Replacement: `` askFood: "Last one: anything you don't eat? \"Nothing\" works too. Text me anytime if something changes.", ``

`src/agent/agent.ts`: delete the line `else lines.push("Got it.");`. The existing `else if (!lines.length) lines.push(W.privateAck([]));` already covers a turn that has no next question. A bare "nope" then gets just the next question.

`src/agent/parse.ts`: current `found.push("no " + [...avoid].join(", "));` becomes `found.push("no " + [...avoid].map((a) => (a.endsWith("s") ? a : a + "s")).join(" or "));`. That gives "no peanuts or tree nuts" and "no mushrooms". Check mass nouns like "dairy" against the list.

**3. No quoted titles, a real day name, and a time question that fits lunch (#1, #2, #35, #36, #40).** `src/agent/words.ts`
- Current: ``Hi, I'm Defuse, a bot. ${org(organiser)} asked me to help plan "${title}". In a minute I'll text each of you separately to ask what to plan around.``
  Replacement: ``Hi, I'm Defuse, a bot. ${org(organiser)} asked me to help plan the ${title.toLowerCase()}. In a minute I'll text each of you separately to ask what to plan around.``
- Current: ``? `${hi(name)}, it's Defuse. You added me to "${title}", so I'm asking you too, privately like everyone else.` ``
  Replacement: ``? `${hi(name)}, it's Defuse. I'm asking you too, privately like everyone else.` ``
- Current: ``: `${hi(name)}, it's Defuse, a bot. ${organiser || "Someone in your group chat"} added me to "${title}", which is how I have your number.`,``
  Replacement: ``: `${hi(name)}, it's Defuse, the bot ${organiser || "someone"} added to your group chat to plan the ${title.toLowerCase()}. That's how I have your number.`,``
- Current: ``Quick one: what time works ${day === "for this plan" ? "for you" : day}, before 7, after 7, or either? Only I see your answer. No reply is fine, I won't nag. Say stop and I'm gone.``
  Replacement: ``Quick one: what time works for you${day === "for this plan" ? "" : ` ${day}`}? Only I'll see your answer. No reply is fine; say stop and I'm gone.``
- Current: ``cancelled: (title: string) => `Cancelled "${title}". I deleted everyone's answers.`,``
  Replacement: ``cancelled: (title: string) => `Cancelled the ${title.toLowerCase()} plan. I deleted everyone's answers.`,``

`src/agent/agent.ts`: current `const dayWord = dayHint ? (dayHint === "tonight" ? "tonight" : dayHint === "tmrw" ? "tomorrow" : dayHint) : "in the next few days";` becomes `const dayWord = dayHint ? (dayHint === "tonight" ? "tonight" : dayHint === "tmrw" ? "tomorrow" : /day$/.test(dayHint) && dayHint !== "today" ? dayHint[0].toUpperCase() + dayHint.slice(1) : dayHint) : "in the next few days";`. Better still, keep the sender's own casing for the title in `parse.ts` instead of lowercasing and then capitalising it.

**4. Late-change bubble: no contradiction, no promise it can't keep (#25, #26).** `src/agent/words.ts`
Current: `privateAckLate: "The places already posted don't include this yet. I'll update them once another answer changes too, so nobody's answer stands out, and I won't say why.",`
Replacement: `privateAckLate: "Heads up: the places already posted stay as they are for now. If anyone else's answer changes too, I'll update them together, without saying why.",`
Together with fix 2, this turn becomes "Got it, up to $10." plus this line.

**5. "Not yet" must not promise an automatic post (#14).** `src/agent/words.ts`
Current: ``needMore: (n: number) => `Not yet: I post places once at least ${n === 1 ? "one more person has" : `${["", "one", "two", "three"][n] ?? n} more people have`} answered, so nobody's answers stand out.`,``
Replacement: ``needMore: (n: number) => `Not yet. I need ${n === 1 ? "one more answer" : `${["", "one", "two", "three"][n] ?? n} more answers`} first, so nobody's stands out. Say "go" again after that.`,``

**6. Option bubbles: stop moving reasons between places, and drop the form markers (#23, #27).** `src/agent/words.ts`
Current: ``opts.slice(0, 3).map((o, i) => `${i === 0 ? `${when ?? "Time to pick in the chat"}. ` : ""}${i + 1}) ${o.name}, ${o.price_label.replace(" (estimate)", "")}, ${reasons[i]}${i === Math.min(opts.length, 3) - 1 ? `. Vote with a number or a tapback. Closes ${closes}.` : ""}`),``
Replacement: ``opts.slice(0, 3).map((o, i) => `${i === 0 ? `${when ?? "Time to pick in the chat"}. These work for everyone. ` : ""}${i + 1}. ${o.name} (${o.price_label.replace(" (estimate)", "")})${i === Math.min(opts.length, 3) - 1 ? `. Reply with a number or tap one. Voting closes ${closes}.` : ""}`),``
`SPEC.md` section 5 says at most the generic reasons, so dropping them is allowed and removes the shuffle in #27. Also round `closes` to the hour where it's formatted in `agent.ts` ("Wed at noon", not "12:02 PM").

**7. Refusals start with "no", and a question about food isn't refused (#18, #19, #21).** `src/agent/words.ts`
- Current: `onlyYou: "I only plan around what you tell me about yourself. If someone else needs something, they can text me.",`
  Replacement: `onlyYou: "No, I never share what anyone tells me. I only plan around what you tell me about yourself.",`
- Current: `` privateUnclear: "I didn't catch a budget, food or time in that. Something like \"up to $15, no dairy, free after 6\" works.", ``
  Replacement: `` privateUnclear: "Not sure what you mean. You can tell me things like \"up to $15\", \"no dairy\" or \"free after 6\".", ``

`src/agent/agent.ts`: current `if (/\?\s*$/.test(msg.text)) return reply(W.cantDo);` becomes `if (/^(can|could|will|would) you\b/i.test(msg.text.trim())) return reply(W.cantDo);`. Then "mushrooms??" gets `privateUnclear`, and "can you book a table" still gets "No".

**8. Reject a plan name that names limits privately, not in the group (#41).** `src/agent/agent.ts`
Current: `return this.deliver(out, [text("group", msg.thread.id, "No, I can't use that as the plan's name: I keep food, money and other limits private. Try \"plan study session Thursday\".")]);`
Replacement: `return this.deliver(out, [text("private", msg.from, "No, I can't use that name, since plan names show in the group. Try \"plan dinner Saturday\" there.")]);`

**9. Group "no" that fits the moment (#13).** `src/agent/words.ts`
Current: ``notOrganiser: (organiser: string) => `No, only ${org(organiser, false)} can do that. Anyone can vote with a number.`,``
Replacement: ``notOrganiser: (organiser: string) => `No, only ${org(organiser, false)} can do that. Everyone gets a vote once places are up.`,``

**10. Move-to-private without the self-answered question (#12).** `src/agent/words.ts`
Current: ``movedToPrivate: (name: string) => `Hey ${name}, you can tell me things like that here instead. It stays with me, and the group only sees places that work for everyone. Want me to plan around it? Just tell me here.`,``
Replacement: ``movedToPrivate: (name: string) => `Hey ${name}, if that's something to plan around, text it to me here instead. Only I see this thread, and the group only sees places that work for everyone.`,``

**11. Smaller fixes.** `src/agent/words.ts`
- Current: ``plan: (o: PublicOption, when: string | null) => `Plan: ${o.name}, ${when ?? "time to pick in the chat"}. ${o.address}.`,``
  Replacement: ``plan: (o: PublicOption, when: string | null) => `${o.name} it is, ${when ?? "time to pick in the chat"}. ${o.address.replace(/, [A-Z]{2}$/, "")}.`,``
- Current: `help: "Text me privately what to plan around. In the group, reply with a number to vote. Text stop anytime.",`
  Replacement: `help: "Text me here what to plan around. In the group, reply with a number to vote. Say stop anytime.",`
- Delete `waitingFor` (unused, and it comments on silence).
