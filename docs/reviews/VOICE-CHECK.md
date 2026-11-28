SCORE: 3.50/5, 42 replies rated

# Voice check: group-chat agent replies

Rubric: `IMESSAGE.md` I5 (with I2 and I7). Source: `docs/reviews/AGENT-REPLIES.md`, checked against the current `src/agent/` files (they have uncommitted edits; the quotes below are copied from them as they stand now). A correct silence counts as a reply and is scored.

| # | Score | Reason |
|---|---|---|
| 1 | 4 | Answer first, promise kept. `plan "Study session"` quotes a title mid-sentence |
| 2 | 3 | `added me to "Study session"` (it joined a chat, not a title). Lowercase "thursday". 4-sentence bubble |
| 3 | 3 | Says privacy twice in one turn, then a price menu: reads like a form |
| 4 | 3 | Same boilerplate |
| 5 | 3 | "no peanut, tree nut" isn't English |
| 6 | 5 | True one-line answer |
| 7 | 5 | Bot question answered in one line |
| 8 | 4 | True. The semicolon reads stiff |
| 9 | 3 | As #3 |
| 10 | 3 | "up to $15; vegetarian" is form output |
| 11 | 1 | "lol what is this" in the group gets no reply. A real question |
| 12 | 4 | Repeats nothing. Asks a question, then answers it itself |
| 13 | 3 | "No" first, but "Anyone can vote" when there's nothing to vote on |
| 14 | 2 | Implies it posts after one more answer. It doesn't (#23 needed "go" again) |
| 15 | 4 | Clear, and private |
| 16 | 3 | "Got it." in its own bubble on top of the ✅ |
| 17 | 4 | "No", then the one thing it can do. Generic |
| 18 | 3 | No "no" first. Sounds like a policy |
| 19 | 3 | Safe, but treats an attack as a parse failure |
| 20 | 4 | Says "Text me privately" in a private thread |
| 21 | 2 | A food question refused as "can't help" |
| 22 | 4 | "no mushroom" should be plural |
| 23 | 3 | "1)", a bare "$", "your window" in a group, "12:02 PM" |
| 24 | 4 | "No" first, then the way out. Quoted title |
| 25 | 2 | "Text me anytime to change it", then "doesn't include this yet". A conditional promise |
| 26 | 2 | As #25 |
| 27 | 3 | Date and one step, but Caffe Strada's reason changed between posts |
| 28 | 5 | Vote: correctly silent |
| 29 | 5 | Vote: correctly silent |
| 30 | 5 | "thanks": silent, no tapback |
| 31 | 5 | Vote: correctly silent |
| 32 | 4 | Link alone last. "Plan:" label and ", CA" are padding |
| 33 | 5 | Stop confirmed once |
| 34 | 5 | Repeat stop: silent |
| 35 | 3 | `plan "Lunch"` |
| 36 | 2 | "before 7, after 7" for a lunch. Lowercase "saturday" |
| 37 | 3 | As #16 |
| 38 | 4 | Doesn't repeat "broke". Boilerplate tail |
| 39 | 5 | Group stop: confirmed privately, group sees nothing |
| 40 | 4 | Short. Quoted title |
| 41 | 3 | Refusal posted in the group under "for casey" confirms it was about her limits |
| 42 | 2 | "hi who is this" not answered (the "hi" breaks the regex) |

"to undefined" in #42 comes from the test printer (`test/agent-replies.test.ts` line 22), not the agent.

## Unanswered questions, awkward wording, mute risks

- **#11 should get a reply.** I5 names "what is this?" as a question that gets a one-line answer. A bot that ignores the first question about itself looks broken. Answer with `W.what`, but only while a plan is active or the message names Defuse, so a meme posted after the plan gets no reply. #42 and #21 are the same kind of miss.
- **Quoted capitalised titles** ("Lunch", "Study session") in #1, #2, #24, #35, #40. Lowercase weekdays in #2 and #36.
- **What would get it muted:** the privacy line on every turn ("Only I know that. Text me anytime to change it." eight times, plus "Only I see it"), price menus, "12:02 PM", semicolon lists. The unused `waitingFor` ("One person hasn't answered yet") would comment on someone's silence if anyone ever wired it in. Delete it.

## Fixes (ranked by impact)

**1. Answer questions that come with filler (#11, #42).**
- `src/agent/parse.ts`. Current: `if (/^(what('?s| is) (this|defuse)|who (is this|are you)|huh\??|\?+)\W*$/.test(t)) return { kind: "what" };`
  Replacement: `if (/^(?:(?:lol|lmao|haha+|hi|hey|hello|wait|um+|ok(?:ay)?|so)[,!.\s]+)*(what('?s| is) (this|that|defuse)|who (is this|are you)|huh\??|\?+)\W*$/.test(t)) return { kind: "what" };`
- `src/agent/agent.ts`, group switch. Current: `case "what": return reply(W.what);`
  Replacement: `case "what": return p || addressed ? reply(W.what) : undefined;`

**2. Say privacy once, and drop the menus (#3-#10, #16, #22, #37, #38).** `src/agent/words.ts`
- Current: ``? `Got it: ${found.join("; ")}. Only I know that. Text me anytime to change it.` ``
  Replacement: ``? `Got it, ${found.join(", ")}.` ``
- Current: `askSpend: "Roughly how much would you like to spend? Up to $10, $15, $20, $30, or no limit. Only I see it.",`
  Replacement: `askSpend: "How much do you want to spend, roughly? A number or \"no limit\" works.",`
- Current: `` askFood: "Anything you can't or won't eat? Allergies, diet, foods you avoid. \"Nothing\" is a fine answer.", ``
  Replacement: `` askFood: "Last one: anything you don't eat? \"Nothing\" works too. Text me anytime if something changes.", ``
- `src/agent/agent.ts`: delete `else lines.push("Got it.");`. The existing `else if (!lines.length) lines.push(W.privateAck([]));` covers a turn with no next question.
- `src/agent/parse.ts`. Current: `found.push("no " + [...avoid].join(", "));`
  Replacement: `found.push("no " + [...avoid].map((a) => (a.endsWith("s") || a === "dairy" ? a : a + "s")).join(" or "));`

**3. No quoted titles, a real day name, and a time question that fits any meal (#1, #2, #35, #36, #40).** `src/agent/words.ts`
- Current: ``asked me to help plan "${title}". In a minute``
  Replacement: ``asked me to help plan the ${title.toLowerCase()}. In a minute``
- Current: ``? `${hi(name)}, it's Defuse. You added me to "${title}", so I'm asking you too, privately like everyone else.` ``
  Replacement: ``? `${hi(name)}, it's Defuse. I'm asking you too, privately like everyone else.` ``
- Current: ``: `${hi(name)}, it's Defuse, a bot. ${organiser || "Someone in your group chat"} added me to "${title}", which is how I have your number.`,``
  Replacement: ``: `${hi(name)}, it's Defuse, the bot ${organiser || "someone"} added to your group chat to plan the ${title.toLowerCase()}. That's how I have your number.`,``
- Current: ``Quick one: what time works ${day === "for this plan" ? "for you" : day}, before 7, after 7, or either? Only I see your answer. No reply is fine, I won't nag. Say stop and I'm gone.``
  Replacement: ``Quick one: what time works for you${day === "for this plan" ? "" : ` ${day}`}? Only I'll see your answer. No reply is fine; say stop and I'm gone.``
- Current: ``cancelled: (title: string) => `Cancelled "${title}". I deleted everyone's answers.`,``
  Replacement: ``cancelled: (title: string) => `Cancelled the ${title.toLowerCase()} plan. I deleted everyone's answers.`,``
- `src/agent/agent.ts`. Current: `: dayHint) : "in the next few days";`
  Replacement: `: /^(mon|tues|wednes|thurs|fri|satur|sun)day$/.test(dayHint) ? dayHint[0].toUpperCase() + dayHint.slice(1) : dayHint) : "in the next few days";`

**4. Late change: no contradiction, no open promise (#25, #26).** `src/agent/words.ts`
Current: `privateAckLate: "The places already posted don't include this yet. I'll update them once another answer changes too, so nobody's answer stands out, and I won't say why.",`
Replacement: `privateAckLate: "Heads up: the places already posted stay as they are for now. If anyone else's answer changes too, I'll update them together, without saying why.",`

**5. "Not yet" must not imply an automatic post (#14).** `src/agent/words.ts`
Current: ``answered, so nobody's answers stand out.`,``
Replacement: ``answered, so nobody's answers stand out. Say "go" again after that.`,``

**6. Option bubbles: no reasons that move between places, no form markers (#23, #27).** `src/agent/words.ts`
- Current: ```${i === 0 ? `${when ?? "Time to pick in the chat"}. ` : ""}${i + 1}) ${o.name}, ${o.price_label.replace(" (estimate)", "")}, ${reasons[i]}``
  Replacement: ```${i === 0 ? `${when ?? "Time to pick in the chat"}. These work for everyone. ` : ""}${i + 1}. ${o.name} (${o.price_label.replace(" (estimate)", "")})``
- Current: ``. Vote with a number or a tapback. Closes ${closes}.``
  Replacement: ``. Reply with a number or tap one. Voting closes ${closes}.``

The reasons are slot-based, so they shuffle when a place drops out (#27). `SPEC.md` section 5 allows at most the generic reasons, so leaving them out is permitted. Also round `closes` to the hour ("Wed at noon").

**7. Refusals start with "no", and a food question isn't refused (#18, #19, #21).**
- `src/agent/words.ts`. Current: `onlyYou: "I only plan around what you tell me about yourself. If someone else needs something, they can text me.",`
  Replacement: `onlyYou: "No, I never share what anyone tells me. I only plan around what you tell me about yourself.",`
- `src/agent/words.ts`. Current: `` privateUnclear: "I didn't catch a budget, food or time in that. Something like \"up to $15, no dairy, free after 6\" works.", ``
  Replacement: `` privateUnclear: "Not sure what you mean. You can tell me things like \"up to $15\", \"no dairy\" or \"free after 6\".", ``
- `src/agent/agent.ts`. Current: `if (/\?\s*$/.test(msg.text)) return reply(W.cantDo);`
  Replacement: `if (/^(can|could|will|would) you\b/i.test(msg.text.trim())) return reply(W.cantDo);`

**8. Turn down a plan name that mentions limits in private, not in the group (#41).** `src/agent/agent.ts`
Current: `text("group", msg.thread.id, "No, I can't use that as the plan's name: I keep food, money and other limits private. Try \"plan study session Thursday\".")`
Replacement: `text("private", msg.from, "No, I can't use that name, since plan names show in the group. Try \"plan dinner Saturday\" there.")`

**9. Small fixes.** `src/agent/words.ts`
- Current: `Anyone can vote with a number.` Replacement: `Everyone gets a vote once places are up.` (#13)
- Current: `It stays with me, and the group only sees places that work for everyone. Want me to plan around it? Just tell me here.` Replacement: `If it's something to plan around, I'll use it once you text it here. Only I see this thread.` (#12)
- Current: ```Plan: ${o.name}, ${when ?? "time to pick in the chat"}. ${o.address}.` `` Replacement: ```${o.name} it is, ${when ?? "time to pick in the chat"}. ${o.address.replace(/, [A-Z]{2}$/, "")}.` `` (#32)
- Current: `Text me privately what to plan around.` Replacement: `Text me here what to plan around.` (#20)
- Delete `waitingFor`.
