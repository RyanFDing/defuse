# Defuse in the group chat: decision record

Status: v1, 2026-11-28. Built from `IMESSAGE.md` (I1-I7) and `docs/PSYCH-IMESSAGE.md`. Everything is a decision unless marked **OPEN**. Code: `src/agent/`. Tests: `test/agent.test.ts`.

**What is real today:** the agent runs in the simulator (`#/sim` on the site) and in tests. It has not sent a real iMessage. Until a real send is recorded, the only allowed wording is "runs in the simulator; iMessage hookup needs a line".

## 1. One agent, two kinds of thread

- **Group thread:** plans out loud. Posts the intro, the places, and the plan with the web link. Never comments on anyone's silence, lateness or choices. Never reacts (no tapbacks) in the group (PSYCH-IMESSAGE finding 4).
- **Private thread** (a 1:1 text with the same number): collects what to plan around, one question at a time. Nothing said there is repeated, quoted, summarised or hinted at anywhere else.
- Between them sits the same pooled record and the same leak check as the web product (`src/core/service.ts`). Every iMessage plan is a web plan: the agent holds the organiser key and one member key per person.

## 2. State machine for a plan

```
(no plan) --"defuse plan <what> <day>" in group--> collecting
collecting --everyone answered, or organiser "go" (needs ≥2 answers, ≥3 if group > 3)--> voting
voting --private change × 2 people, on the first full hour at least 10 minutes after the first change--> voting (round + 1, "Options updated." in groups of 4+)
voting --everyone voted | organiser "lock [n]" | vote closes--> final (plan bubble + web link bubble)
any --organiser "cancel plan"--> cancelled (all answers deleted, queued texts dropped)
collecting/voting --the plan's last day is over (Berkeley)--> cancelled, one line in the group (held to 8 AM at night)
```
Vote closes 24 hours after the places are posted, or two hours before the meetup, whichever is sooner (the options bubble says when). One plan per group at a time.

## 3. Message shapes

All wording lives in `src/agent/words.ts` so it can be reviewed in one place.

| Moment | Thread | Bubbles |
|---|---|---|
| Plan started | group | 2: who asked + "I'll text each of you separately"; "What you tell me stays out of this chat; it only sees places that work for everyone. Skip it if you like…" |
| First private text | private, 60 s after the intro, staggered 7 s apart | 2: "Hi {name}, it's Defuse, the bot {organiser} added to your group chat to plan {the title}. That's how I have your number."; "Quick one: what time works for you {Day}? … The group won't see your answer. No reply is fine. Say stop and I'm gone." (The organiser gets "You added me…".) |
| Each reply | private | ✅ tapback (iMessage only) + "Got it: {what I understood}." + the next single question (spend, then food) only if not yet asked |
| Places | group | up to 3: "{time}. 1) {place}, {$ tier}" … the last bubble ends with the fixed footer "These fit the answers I have; $ is under $12 each, $$ under $20 (estimates). Check menus for allergies. Reply with a number to vote, or react 👍 to the place you want. Closes {day} at {hour}." In groups of 3 or fewer: no prices at all (not even "free") and the footer "These fit the answers I have. Check menus for allergies. …"; when every place listed is a free space, "Check menus for allergies." is left out. When no time fits everyone, the list opens on "1)", the footer adds "No time fits everyone's answers yet, so agree on one here.", and everyone who answered gets the same private line ("I couldn't find a time that fits everyone's answers, so the group will agree on one. I haven't said anything about anyone's hours."). No per-place reasons. |
| Late change | private | "The places already posted don't include this yet, so check the menu before you order. The list updates on the hour once two or more people have changed answers, unless the plan locks first. The group won't see this." (food; the other version drops the menu clause); later, privately, once the update has passed the leak check: "The places in the group now account for what you told me.", or, if the plan locked first: "The plan locked before your change was added, so the place may not account for it. If it doesn't work for you, you can tell {organiser} or the group; they won't see what you told me." |
| Update | group | the new list, prefixed "Options updated." only in groups of 4 or more |
| Plan | group | 2: "Most votes: {place}, {time}. {address}." only when that place had at least one vote and more than any other (otherwise "Going with:", also when the organiser locks a choice); the web link alone |
| Limit said in the group | private only | "Hey {name}, I saw your note in the group. I haven't planned around it. Tell me here what you'd like me to use; the group won't see it." (never repeats it; nothing in the group) |
| stop | private | "Done. I won't text you again and I've deleted what you told me. The group won't hear anything about it." (once) |

There are no per-place reasons: reasons given by position could be false, and "options for everyone" overclaimed to someone with an allergy (`docs/reviews/PSYCH-AGENT-REVIEW.md` M5).

## 4. Transport interface

```ts
interface Transport { tapbacks: boolean; send(a: Action): Promise<void> }
type Action = { type: "text"; thread; text; ref? } | { type: "tapback"; thread; messageId; emoji: "👀" | "✅" }
interface Inbound { id; thread: { kind: "group" | "private"; id }; from; text; at; members?; reaction?: { targetRef; emoji }; sms? }
```
The agent is `new Agent(deps).handle(inbound) → Action[]`, plus `tick() → Action[]` every minute while there is work (on the relay host the tick queues itself a minute ahead; an hourly cron is the safety net) for held messages, batched updates and vote closing. Transports: the simulator (`web/src/Sim.tsx`), the Mac bridge (`imessage/mac/`), the relay adapter (`src/agent/transports/sendblue.ts`, hosted by `convex/agent.ts`).

## 5. Consent rules (tested in `test/agent.test.ts`)

1. One private message per person per plan unless they reply. No second nudge, ever.
2. "stop" in any thread stops private texts to that person and deletes their answers in every plan; confirmed once, privately.
3. No message between 10 PM and 8 AM Berkeley time unless that person (or, for the group, someone in it) texted in that window; held messages go out at 8 AM.
4. Never texts anyone who isn't in a group it was added to, except to answer someone who texted it.
5. Limits come only from the person they belong to: a private message naming another member is not used, and nothing said in the group is used.

## 6. What a model sees

Nothing, unless `OPENAI_API_KEY` is set. Only the Mac runner can use a model (set the key variable before starting); the relay host runs the plain reader only. Then on the Mac runner one person's single message and the plan's days and hours go to an OpenAI-compatible endpoint, which returns a JSON entry. The output is validated by the same `validateEntry` as the web form; the plain reader's findings win where both found something. The model never sees another person's answers, never writes a group message, and never decides what is allowed. Caps on the Mac runner: 40 calls per plan, 300 per day (`modelCaps`). If the model is down or returns junk, the plain reader is used. Reply wording is fixed templates, not model output, so every message a person can receive is reviewable.

## 7. Costs

See `docs/IMESSAGE-COSTS.md`. Free with a Mac that stays on; about $100 a month for a relay line that supports group threads (unconfirmed details marked there).

## 8. Open questions

- **OPEN:** whether the relay's group API is on the plan priced there, and what a received tapback's `content` holds (its library confirms an `is_reaction` flag but no target field). The full list for the first live send is `docs/IMESSAGE-FIRST-SEND.md`.
- **OPEN:** whether a private text from a number that is already in a shared group is filtered as an unknown sender.
- **OPEN:** reply rate to the first private text (target ≥ 60% within a day, block rate < 2%; PSYCH-IMESSAGE finding 2).
- **OPEN:** whether naming the organiser in the intro backfires for organisers who'd rather not be named.

## 9. Decision log

- 2026-11-28 Psych findings applied to I2: intro carries the permission and says skipping is fine; private texts follow a minute later, staggered; the first private text asks only about time, then spend, then food, one each, only after a reply; no tapbacks in the group; stop is confirmed privately; "Options updated." is delayed and batched, and dropped in groups of 3 or fewer.
- 2026-11-28 From the web security review: an update needs at least two people's answers to have changed, so the iMessage flow waits for a second change too, and says so privately.
- 2026-11-28 Wording is templates, not model output (I4 allows a model to write wording; v1 doesn't, so the voice check and psych review cover every message).
