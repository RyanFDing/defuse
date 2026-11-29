VERDICT: CHANGES (4)

Psychologist review of five templates added to `src/agent/words.ts` after PSYCH-D1-TEMPLATES: `whoElse`, `bring`, `placeQuestion`, `somewhereElse`, `lockedBeforeChange`. Each was checked against its trigger in `src/agent/parse.ts` and `src/agent/agent.ts`, and against AGENT-REPLIES-D1 blocks 79, 82, 91, 92 and 94.

**Arrival state.** Emi has told Defuse privately "after 1, cheap pls", which it saved as about $10. She is now looking at the list in the group chat: three places, each marked "$". Cleo has just typed "can we do somewhere else" where everyone can see it. Emi's worry is that the list is cheap because of her, that people will notice, and that someone will pick a pricier place to fix it. She reads every bot line in the group as a sign of whether her answer is about to come out.

Labels: **code** = checked in the source, **transcript** = seen in AGENT-REPLIES-D1, **my inference** = my judgment, not measured.

---

## MAJOR

### M1. `somewhereElse`: a promise the code doesn't keep, a misreadable "it", and an invitation to leave the safe list, in front of the whole group

- **Current:** `` `If none of these work, text me privately what to plan around and I'll add it to the list on the hour. ${cap(org(organiser, false))} can also pick a place here.` ``
- **Who and when:** the whole group, during the vote, right after someone says "can we do somewhere else" (block 92). The same text also goes privately to anyone who says it, whatever the plan's state (`agent.ts` 340).
- **What people feel and how they misread it:**
  - **"I'll add it to the list" reads as "suggest a place and I'll add it".** The bot can't do that. A named place gets `privateUnclear`, and a cuisine gets `noCuisine`. Cleo texts "what about Chipotle", nothing comes of it, and the bot looks like it lied in public. **code, my inference**
  - **The promise is false in the common case.** An update needs at least two people's answers to change (`service.ts` 132, 373). With one change, `update` returns and nothing happens until a second person changes something (`agent.ts` 547). When the plan locks first, nothing happens at all. "I'll add it on the hour" is unconditional. **code**
  - **It points at Cleo.** It answers her in the group with "text me privately what to plan around". Everyone reads that as "Cleo has a private limit these places break". **my inference**
  - **"Ana can also pick a place here" is the real harm.** Every place on the list fits the private answers. When the bot tells the organiser, in front of everyone, that she can pick off the list, it invites a choice that may not fit Emi. Emi then has to object in public or go along quietly, which is the exact moment this product exists to prevent. It also hints to the group that the list is held back by something. **my inference**
  - **In the private thread** "pick a place here" points at the private thread, which is wrong. It is also sent while the plan is collecting ("none of these", with no list up yet) and after the lock (nothing can be added). **code**
- **Replace with:** `` `If these don't work, anyone can text me privately what to plan around. I update the list on the hour once enough answers have changed, unless ${org(organiser, false)} locks the plan first.` ``
  - It names no one but the organiser, whom everyone already knows, and it addresses "anyone", not the asker.
  - It says nothing about why the list looks the way it does.
  - "once enough answers have changed" and "unless … locks the plan first" make it true without saying "two people" in the group.
  - It works in both threads.
- **Engineering:** in the private thread, send this only while the plan is `voting`, as the group branch already does. Otherwise let it fall through.
- **Test:** five people see the group transcript with the new line, then answer two questions: "will Cleo's suggested place be added?" and "does anyone in this group have a money problem?". Pass if at least four say no to the first, and nobody names Cleo for the second. Predicted with the current text: most say yes to the first.
- **Who it backfires for:** a group that really wants somewhere off the list. They can still choose that themselves; the bot just stops recommending it.

### M2. `placeQuestion`: an unconditional "I'll plan around it", and a higher number put in front of the person who just said "cheap"

- **Current:** `I don't know more about the places than the list says, and prices are estimates. If price matters to you, text me a number like "up to $15" and I'll plan around it.`
- **Who and when:** privately, to someone asking "is the second place cheap?" (block 91). Almost always during the vote, and almost always from someone anxious about money.
- **What Emi feels:**
  - **"If price matters to you" sounds like the bot forgot.** She already said "cheap pls" (block 83). **transcript**
  - **The example sits above her limit.** "$15" is above the $10 she was saved at. Read by a worried student, it sounds like "$15 is a normal answer", which nudges her toward a number she can't afford. **my inference**
  - **She doesn't get the one fact that would calm her:** the list was built to fit what she said.
- **Truth:** during the vote, "I'll plan around it" is followed at once by `lateOther`, which hedges the same change ("once at least two people have changed… unless the plan locks first"). The two texts contradict each other. After the lock, the reply still invites a change that can't happen. **code**
- **Replace with:** `I don't know more about the places than the list says, and prices are estimates. The places fit the answers I had when I posted them. If you want a different price limit, text me the most you'd like to spend.`
  - **Is it true?** Yes. Places are built from saved answers at each post and each update (`postOptions`, `update`). The new text drops the promise; the next reply (`privateAck`, then `lateOther`) states the timing.
  - **The example number:** there isn't one, so nothing gets echoed or anchored.
- **Engineering (optional):** after the lock, answer with `privateAckLocked` instead.
- **Test:** five people who were told "you said cheap" read both versions and say what they would text next. Pass if nobody with the new text names a number above their own.

---

## MINOR

### m1. `lockedBeforeChange`: the only way forward it offers is telling people

- **Current:** `` `The plan locked before your change was added. If it doesn't work for you, tell ${org(organiser, false)} or the group.` ``
- **Who and when:** privately, at the lock, to anyone whose late change never reached the list. In block 94, Bo, who just said "no dairy", gets it as the plan locks at Sharetea, a milk-tea shop.
- **Truth:** it is true. Changers are cleared when an update runs (`agent.ts` 554), so anyone still on the list at the lock really was never folded in. **code**
- **What Bo feels:** "I did it the private way and it didn't work. Now my only choices are to tell Ana about my dairy, or to say nothing." It doesn't tell him the place may still be fine, and it doesn't remind him that what he told the bot stays out of the chat. **my inference**
- **Replace with:** `` `The plan locked before your change was added, so the place may not account for it. If it doesn't work for you, you can tell ${org(organiser, false)} or the group; they won't see what you told me.` ``
- **Is it true?** Yes. The organiser and the group never see answers. It makes no claim about the operator.
- **Test:** ask five people "what will you do now?". Pass if at least two name a private option, such as checking the menu or ordering something else, instead of only "tell Ana" or "nothing".

### m2. `whoElse`: answers "invited" when the question was "coming"

- **Current:** `Everyone in the group chat is invited. I don't say who has answered or what anyone said.`
- **Who and when:** privately, after "who else is coming" or "how many are going" (block 79). The same intent also catches "who's answered", because it is checked before `status` (`parse.ts`).
- **What Dev feels:** Who is invited is the organiser's call, not the bot's. Dev asked about attendance and got no answer about it. "I don't say who has answered" is true, but it reads as "I know who's coming and won't tell", which feels cagey to someone who just wanted to know whether his friend is going. **my inference**
- **Replace with:** `I'm planning for everyone in the group chat, and I don't keep track of who's coming. I don't say who has answered or what anyone said.`
- **Is it true?** Yes. Members are the people in the chat, and nothing records attendance. Votes are not attendance.

---

## Fine as is

`bring` (block 82). Emi gets "That's up to Ana and the group. I can only plan around people who are in the group chat." It is true: people who join the chat are picked up and texted once (`agent.ts` 165-174). It doesn't overstep, and it quietly shows the way, which is to add the roommate to the chat. Having to ask Ana is ordinary social life, not an exposure the bot creates.

---

**Sidenote: concerns outside the template text**

- **A limit in the same message is silently lost.** The `bring`, `place-question` and `somewhere-else` patterns aren't anchored, and they are checked before any limit is read (`agent.ts` 338-340). So "after 7, can i bring my roommate", "up to 15, is the second one cheap?" and "can we do somewhere else? i'm vegan" all get the canned reply. The limit is never saved, and nothing says so. The person believes they answered. Suggest falling through to limit reading when `parseLimits` finds something.
- **"+1" is read as `bring`.** A private "+1", meaning "same", gets the roommate reply.
- **"@defuse who's coming" in the group** gets `cantDo` ("No, I can't do that"), because `who-else` has no group branch.
