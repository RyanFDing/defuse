VERDICT: CHANGES (6)

# Psychologist review: last D1 line changes

Scope: `W.cantDo`, `W.lateFood`, `W.lateOther`, `W.privateFirst` (the "after 11" example), `W.options` / `W.plan` with no shared time, the time echo in `parseLimits` -> `W.privateAck` (src/agent/parse.ts:186), and `case "huh"` -> `W.whatGroup` (src/agent/agent.ts:193). Examples: docs/reviews/AGENT-REPLIES-D1.md blocks 2, 27-28, 66, 83, 86, 94. Earlier reviews (PSYCH-D1-TEMPLATES, PSYCH-D1-NEW-LINES) are not reopened.

**Arrival state.** Bo, a second-year in Ana's six-person lunch chat, gets a text from a bot he didn't add. He has class until 12 and a shift at 2, which he would rather not explain to the group. He gives the bot about ten seconds between other things, copies whatever example it shows, and wants to be done without anyone asking him why his hours are so tight.

## BLOCKER

### B1. `privateFirst`: the example the bot gives for lunch is one it can't read
- **What the person experiences:** for brunch, lunch or coffee plans, the bot suggests `Something like "after 11"`. If the person copies that, `hourOf` uses the evening default and reads it as 11pm. That is outside the plan's 10am–10pm window, so `found` is empty and they get `W.privateUnclear`: "Not sure what you mean. You can tell me things like ... "free after 6"." The bot didn't understand its own example, then suggests an evening time for a lunch. The person most likely to copy an example is the one giving the least attention, and that person now thinks the bot is broken and stops replying. They become a "no reply" by accident.
- **Evidence:** **measured**. I ran `parseLimits` on a lunch plan (from 10, to 22): `"after 11"` returns `[]`, `"after 11am"` returns `["free after 11am"]`. `"after 10"` and `"11-1"` also return `[]`. The model reader doesn't help: `read()` never adds a time to `found`, so the reply is still `privateUnclear`.
- **Current:** `Something like "after 11" or "anytime" is fine.` (morning-title branch)
- **Replacement:** `Something like "after 11am" or "anytime" is fine.`
- **Backfires for:** nobody. "11am" is how people text a morning time anyway.
- **Test:** reply "after 11" and "after 11am" to a lunch plan. Both must get `Got it: ... after 11am.` One number to watch: `privateUnclear` rate on first replies for morning-title plans.

## MAJOR

### M1. `options` / `plan` with no shared time: the words point at no one, but the fact does in small groups
- **What the group experiences:** `Pick a time in the chat. 1) Sweetheart Café, $` (block 86), then `Most votes: Sharetea; pick a time in the chat.` (block 94). The sentence itself is neutral. It names no one, gives no reason and claims nothing false, so the honesty rule holds. But if nobody gives a time, `sharedWindow` still returns the first free hours, so a missing time almost always means that **the hours people gave don't fit together** (or one person gave a window shorter than the session, or the leak check removed the label).
  - In a group of 3, places post only once everyone has answered. Anyone who said "anytime" now knows the other two clash, or that one of them has tight hours. The person with the tight hours (Bo) knows it is probably them.
  - In a group of 2, it says outright that the other person's hours don't fit yours.
  - "Pick a time in the chat" then hands the problem back to the group in public. Someone types "who can't do what?", and Bo has to say his hours, and often why, out loud. That is the conversation Defuse exists to prevent.
  - In block 86, Bo (12–2) and Emi (after 1) do share 1pm–2pm, which is one hour short of the 2-hour session. The group gets nothing and has to rebuild that overlap by asking each other.
  - It also comes first, before the places, so the gap is the first thing everyone reads.
- **Evidence:** **measured** from the code (`sharedWindow` in src/core/pool.ts treats `slots === null` as free, so "no answers" never gives a null time). The social effect in groups of 2–3 is **my inference**.
- **Fix, words (words.ts only):**
  - Current `options` first line: `${when ?? "Pick a time in the chat"}. 1) ...`. Replacement: with no time, drop the prefix so the list opens on `1) Sweetheart Café, $`, and add to the footer before "Reply with a number": `No time fits everyone's answers yet, so agree on one here.` This also replaces "in the chat", which is odd when the message is already in the chat. The line says the gap is about the combined answers, says nothing about any one person, and comes after the places, not before them.
  - Current `plan`: `; pick a time in the chat`. Replacement: `; agree on a time here`.
- **Fix, for the planner (not words):**
  1. Before giving up, fall back to the longest overlap of at least 1 hour (block 86 would post "1pm–2pm").
  2. When the time is null, send every active member the same private text, so it points at no one: `I couldn't find a time that fits everyone's answers, so the group will agree on one. I haven't said anything about anyone's hours.` This is honest: the group sees only that a time is missing, never whose.
- **Backfires for:** the 1-hour fallback gives groups a shorter meal than the organiser picked, so say it's a short slot or let the organiser turn it off. The private text adds one message for everyone. Send it once per plan.
- **Test:** five people in a 3-person mock chat where two have clashing hours. Ask "who do you think couldn't make it?" and "would you say your hours here?". Count how many name someone, before and after the change.

### M2. `cantDo` in the group invites people to answer in public
- **What the person experiences:** `cantDo` is also the group fallback for any message addressed to the bot that it doesn't recognise (agent.ts:268). In the group, "text me any of those" doesn't say *privately*. A quick reader replies right there with "@defuse 10 bucks max, no pork". `movedToPrivate` then catches it, but only after everyone has read it. `helpGroup` and `whoSeesGroup` both say "privately", and this line is the odd one out.
- **Evidence:** **my inference**, backed by block 11 of the same file, where Sam puts "i can only do like 10 bucks lol" in the group without being asked.
- **Current:** `No, I can't do that. I plan around times, spending and food: text me any of those.`
- **Replacement:** `No, I can't do that. I plan around times, spending and food; text me those privately.` One string works in both threads. In a private thread, "privately" is redundant but harmless.
- **Backfires for:** nobody I can see.
- **Test:** in a mock group, send "@defuse book us a table" to five people and count how many answer with a limit in the group, before and after.

## MINOR

### m1. `privateAck` time echo: "free" sits next to "free spots only" with a different meaning
- **What the person experiences:** `Got it: free spots only, free after 6pm.` or `Got it: vegan, free after 8pm.` (block 27). "Free" means $0 in one item and available in the next, and a quick reader can take "free after 6pm" as a price.
- **Evidence:** **my inference**.
- **Current:** `free after 1pm` / `free before 1pm` / `free 6pm–9pm`
- **Replacement:** `after 1pm` / `before 1pm` / `6pm–9pm`. The person's own words come back to them ("after 1", block 83), and `Got it:` already marks it as their answer.
- **Backfires for:** a reply that is only a time ("Got it: 6pm–9pm.") is still clear in context, right after the time question.

### m2. `privateAck` time echo: the end time can differ from what the person said
- **What the person experiences:** "free 6-11" comes back as `free 6pm–10pm`, because the echo shows the plan window, not the answer. The person sees the bot change their answer and wonders whether it misheard them. This is the same problem VOICE-CHECK-D1-AFTER fixed for missing ends.
- **Evidence:** **measured** (`"free 6-11"` -> `["free 6pm–10pm"]`).
- **Fix:** echo the ends the person gave (`fmt(lo)`, `fmt(hi)`) and keep the trimmed hours only in `entry.slots`. Text: `6pm–11pm`.
- **Backfires for:** nobody. Planning still stops at 10pm, and the places shown will fit.

### m3. `case "huh"` -> `whatGroup`: fine to answer, but it repeats, and "Say stop" puts the opt-out in public
- **What the group experiences:** block 2 is right: "wait what" straight after the intro is about the bot. But every "huh" in the next 15 minutes gets the same paragraph, including friends saying "huh" to each other. And `Say stop to be left out` tells the person who wants out quietly (the one who can't afford it) to say so where everyone can read it. The stop confirmation is private, but the word "stop" in the group is not.
- **Evidence:** **my inference**.
- **Current:** `I'm Defuse, a bot ${organiser} asked to plan this. I'm texting each person separately. Say stop to be left out.`
- **Replacement:** `I'm Defuse, a bot ${organiser} asked to plan this. I'm texting each person separately. To be left out, text me stop.` For the planner: answer `huh` at most once per plan.
- **Backfires for:** someone who doesn't know they can text the bot directly. They will get its private text within a minute anyway.

## Fine as is

- **`lateFood`, `lateOther`** (blocks 27–28): honest. `MIN_CHANGES_TO_UPDATE = 2`, the agent holds updates until the next full hour, and the lock case is covered by `lockedBeforeChange`. "Check the menu before you order" is the right safety prompt for someone with an allergy. They are short enough and say nothing about anyone else.
- **`privateFirst`** evening branch ("after 6") and both opening bubbles.
- **`cantDo`** in the private thread (block 66): a direct no, then what the bot can do. It makes no privacy claim.
- **`privateAck`** structure (`Got it: ...`) and "free before 1pm" or "free after 1pm" when the person gave only one end, apart from m1.
- **`whatGroup`** content in block 2 (who, how and the opt-out), apart from m3.
- **`plan`** with a time.

## Sidenote (concerns)

- The real cause of B1 is `hourOf` in src/agent/parse.ts: with no am/pm it always assumes the evening, so "after 10", "after 11" and "11-1" fail on any daytime plan. Changing the example fixes the bot's own prompt, not people who type "after 11" unprompted. `privateUnclear` and `noWorries` also suggest "after 6" for lunch plans. Both are out of scope here, but they fail the same people.
- Honesty: `smallGroup` says someone could guess an answer "from which places show up". A time that is shown, or missing, gives the same kind of hint in groups of 2–3. "From which places or times show up" would make it accurate.
- To get the measured results I ran `parseLimits` once through `npx tsx`, which downloaded tsx into the npm cache. I ran no tests and changed nothing in the repo.
