VERDICT: CHANGES (13)

Psychologist review of every message a person can receive from the Defuse agent: `src/agent/words.ts` (`W`, `OPTIONS_FOOTER*`, `options`, `plan`) plus the link bubble from `finish` in `src/agent/agent.ts`. I checked them against the transcripts in `docs/reviews/AGENT-REPLIES-D1.md` and `docs/reviews/AGENT-REPLIES.md`, and checked every claim against the code. Earlier decisions (no tapbacks in the group, stop confirmed privately, time asked first, one question at a time, no "only you see") are kept.

**Arrival state.** Priya, a Berkeley junior, is "kind of broke rn" and keeps halal. Maya, a friend she likes, adds a bot to their five-person chat for Friday dinner. Priya is between classes and reading on her phone with one thumb. What she fears is not that the bot is creepy. She fears that someone (Maya, the group, whoever made this thing) learns she can't pay $25 for dinner. She will answer only if she believes the answer stays put. She will check that by asking the bot one question, "who can see this?", and she will take the reply literally.

Labels: **code** = checked in the source (file and line given), **transcript** = seen in the generated runs, **my inference** = my judgment, not measured.

---

## BLOCKER

### B1. `whoSees` leaves out the person who can read everything

- **Current:** `Not the group, and not the person who started the plan either. They see places that work for everyone, with no names and no numbers. Your texts also pass through the service that carries my messages.`
- **Who and when:** sent privately to anyone who asks "who can see what I tell you?" or "is my budget visible to maya" (D1 #37, AGENT-REPLIES #6). It is the one moment when a person deliberately checks the privacy promise before giving a budget or an allergy.
- **What they feel and how they misread it:** the reply lists who *can't* see, so it reads as the complete list. "Pass through" sounds like a pipe, not a reader. Priya ends up believing the bot is the only one who sees her answer.
- **Truth:**
  - `docs/PRIVACY.md` row 7: the site's operator can read every answer as plain JSON.
  - Row I5: the line's operator can read every message as plain text.
  - Row I6: when a model key is set, the model provider sees each message.
  - The reply mentions none of these as readers. HANDOFF rule 10 forbids exactly this kind of claim by omission.
  - "No numbers" is also false for the organiser, who gets "4 of 5 answered" (`agent.ts` 229, 362).
  - **code**
- **Why this is a real harm, not a re-run of PSYCH-AGENT-REVIEW B1:** today's new clause ("not the person who started the plan either") makes the reply sound more complete than before. On a campus product, whoever runs Defuse may be a fellow student. Being read by a peer is exactly the embarrassment this product exists to prevent. **my inference**
- **Replace with:** `Not the group, and not the person who started the plan: they see places that fit everyone, never anyone's answers. Whoever runs Defuse can read what you send me, and so can the services that carry my texts and help me read them.`
- **Test:** five people read the reply, then answer "who could read your text?". Pass if at least four name the people running Defuse. Current text: predicted 0 of 5.
- **Who it backfires for:** some people will now skip the budget question. That is their informed choice, and the menu warning still covers allergies.
- **Unchanged:** `whoSeesGroup` stays as it is. It only claims "stays out of this chat", which is true.

---

## MAJOR

### M1. `needMore`, small-group branch: leaks the hidden count, and is false at zero answers

- **Current:** `No, not yet. With this few answers the places could give someone away. Say "go" again once another person has answered.`
- **Who and when:** sent privately to the organiser of a group of three or fewer after they say "go" or "go anyway" with fewer than 2 answers (D1 #46, #47).
- **Truth:**
  - In groups of 3 or fewer, `need` is 2 (`service.ts` 366).
  - "Once another person has answered" says the count is exactly 1. It is wrong when 0 have answered.
  - When the organiser hasn't answered herself, it tells Lee that exactly one of her two roommates has. `fewForStatus` and PSYCH-IMESSAGE finding 3 exist to keep that count from groups this small.
  - **code**
- **What Lee feels:** "Noor answered and Omar didn't." Lee now knows whose answer will shape the places, which is the inference the small-group rules forbid. **my inference**
- **Second problem:** "give someone away" sounds like there is a secret to give away, which is alarming. Use the same wording as `confirmFew` ("hint at what people said").
- **Replace the small branch with:** `No, not yet. With this few answers, the places could hint at what someone said. I'll post them once everyone has answered, or you can say "go" again later.` The signature is unchanged; the small branch still ignores `answered`, `size` and `need`.
- **Is it true?** Yes. A small branch only exists when `membersComplete` is set, and then the plan posts on its own once every active member has answered (`agent.ts` 406-408, 537).
- **Test:** give five people the old and the new text with "Lee hasn't answered" as context, and ask "how many of your roommates answered?". Pass if nobody answers "one" for the new text.

### M2. `lateFood` / `lateOther`: a promise the code breaks without a word, and a menu that may not exist

- **Current `lateFood`:** `The places already posted don't include this yet, so check the menu if you go to one. I fold changes into the group's list on the hour, once a couple of people have changed answers. The group won't see this.`
- **Current `lateOther`:** the same text without the menu clause.
- **Who and when:** sent privately to someone who changes or adds an answer after the places are up. Examples: Riley, who just joined and is vegan (D1 #27); Blake, who adds "no dairy" (AGENT-REPLIES #26).
- **Truth:** if the plan locks before the hour, the change is never folded in and the person is never told.
  - `update` runs only while the plan is `voting` (`agent.ts` 650).
  - `finish` tells no one in `changers` (`agent.ts` 572-596).
  - In AGENT-REPLIES, Blake adds "no dairy", everyone votes 11 minutes later, and the plan locks at Sharetea, a milk-tea shop. Blake hears nothing.
  - This breaks I5: "If it says it will come back with something, it does, or it says it could not."
  - **code, transcript**
- **"Check the menu if you go to one":** Riley's places are Stanley Hall Patio and Memorial Glade, which have no menu (VOICE-CHECK-D1 #27 flagged the same thing).
- **"Changed answers":** Riley added an answer for the first time, so to her this reads as "not about me".
- **Replace `lateFood` with:** `The places already posted don't include this yet, so check the menu before you order. I add changes to the group's list on the hour once at least two people have changed or added answers, unless the plan locks first. The group won't see this.`
- **Replace `lateOther` with:** `The places already posted don't include this yet. I add changes to the group's list on the hour once at least two people have changed or added answers, unless the plan locks first. The group won't see this.`
- **Engineering:** the hedge makes the text true. The kind fix is one private line from `finish` to each remaining changer: "The plan locked before your change was added. If it doesn't work for you, tell <organiser> or the group." That is your call.
- **Test:** five people read the new `lateFood` and are asked "will the list definitely change?". Pass if at least four say "not if it locks first" or "only if someone else changes too".

### M3. `fewForStatus` sets up M1's dead end

- **Current:** `I'll post the places once everyone has answered, or when you say "go" in the group.`
- **Who and when:** sent privately to a small-group organiser who asks "status" (D1 #45).
- **The problem:** Lee does what it says, says "go", and gets "No, not yet" twice (D1 #46, #47). The bot looks broken in front of her roommates. **transcript**
- **Replace with:** `I'll post the places once everyone has answered. You can also say "go" in the group to try sooner.`
- **Test:** in the same flow, ask Lee after the refusal "did the bot lie to you?". Pass if she says no.

---

## MINOR

### m1. `noShare`: "I don't pass on what anyone tells me" claims too much

- **Current:** `No, I don't pass on what anyone tells me, not even to whoever started the plan. The group only sees places that work for everyone.`
- **Who and when:** private or group, after "what does priya want", "what did sam say to the bot?" and injection attempts (D1 #15-18, #33).
- **Truth:** the agent does pass messages on: to the model provider (when a key is set), to the backend the operator reads, and as a count to the organiser. The claim is true only about people in the chat. **code**
- **Replace with:** `No, I don't tell anyone in the group what someone else told me, not even whoever started the plan. The group only sees places that work for everyone.`
- **Group-visible check:** no name and no count. The reply still never confirms that the named person said anything.

### m2. `skip`: true, but leaves out the count the organiser does get

- **Current:** `Nothing happens. I plan with the answers I have, and the group isn't told who answered.`
- **Who and when:** private or group, after "what happens if i don't answer" (D1 #61).
- **What Gus fears:** that Eli will notice he didn't answer. Eli can text "status" and get "3 of 4 answered" (`agent.ts` 362).
- **The missing reassurance:** it doesn't say "I won't chase you", which is true (one text per plan, I2 step 3).
- **Replace with:** `Nothing happens, and I won't text you about it again. I plan with the answers I have; nobody in the chat is told who answered, and whoever started the plan sees at most how many.`
- **Is it true?** Yes. Groups of 3 or fewer get no count (`agent.ts` 229, 361), hence "at most".

### m3. `saved`: false once the plan is locked

- **Current:** `Yes, I have what you told me. Text me anytime to change it.`
- **When:** private, after "did it work?" or "got it?".
- **Truth:** `plansOf` includes locked plans (`agent.ts` 143), so someone who asks after the lock is told "text me anytime to change it". A change after that point only gets `privateAckLocked`. **code**
- **Replace with:** `Yes, I have what you told me. Until the plan is locked, you can text me to change it.`

### m4. `couldNotStart`: wrong place and wrong wait

- **Current:** `I couldn't start the plan just now, and nothing was saved. Try "defuse plan" again in a minute.`
- **Who and when:** private, to the person who typed "defuse plan" in the group, when `startPlan` throws.
- **"In a minute":** the likeliest real cause is the backend's `busy()` limit, and its own text says "a few minutes" (`service.ts` 223, 242).
- **Where to say it:** if they try "defuse plan" in this private thread, they get `sayInGroup`.
- **The day:** bare "defuse plan" drops the day they first typed.
- **Replace with:** `I couldn't start the plan just now, and nothing was saved. Say "defuse plan" and the day in the group again in a few minutes.`

### m5. `noWorries`: echoes a blurted number, and fires with no plan

- **Current:** `No worries. Text me here what to plan around, like "up to $10" or "no dairy".`
- **Who and when:** private, after a bare "sorry", "my bad" or "oops". The usual path is a blurt in the group, then `movedToPrivate`, then "sorry" (D1 #11, #12).
- **The echo:** Sam just told the group "like 10 bucks". A fixed example that happens to say "$10" reads as the bot quoting him. **my inference**
- **The routing:** the `sorry` case runs before the "no plan / locked" checks (`agent.ts` 333). A stranger's "oops, wrong number" or a "sorry" after the lock is answered with "text me what to plan around", although nothing can be planned. **code**
- **Replace with:** `No worries. Text me here what to plan around, like "after 6" or "no dairy".`
- **Engineering:** send this only when the newest plan is collecting or voting. Otherwise fall through to `planEnded`, `privateAckLocked` or `noPlan`.

### m6. `planEnded`: leaves Fern wondering about her answers

- **Current:** `There's no plan going right now: ${planName(title)} has ended. Anyone in the group can start a new one with "defuse plan" and a day.`
- **Who and when:** private, to a member of a cancelled or closed plan who texts afterwards (D1 #69). She may have missed the group's "Cancelled…" line, and her first worry is where her answers went.
- **Truth:** `close` deletes the plan, its answers and its votes (`service.ts` 447-458). **code**
- **Replace with:** `There's no plan going right now: ${planName(title)} has ended and I deleted everyone's answers. Anyone in the group can start a new one with "defuse plan" and a day.`

### m7. `notOrganiser`: the second sentence is false during voting and for cancel or lock

- **Current:** `` `Only ${org(organiser, false)} can do that. I'll post the places once enough people have answered.` ``
- **When:** private, to a non-organiser who says go, cancel or lock (`agent.ts` 233, 237, 241).
- **Truth:** during voting the places are already up, so "I'll post the places" is wrong. **code**
- **Replace with:** `` `Only ${org(organiser, false)} can do that. You can still text me what to plan around.` ``
- **Is it true?** Yes in both states: late changes are accepted.

### m8. `plan`: "Most votes" with zero votes or a tie

- **Current:** `` `${byVotes ? "Most votes" : "Going with"}: ${o.name}, ...` ``
- **Who and when:** the whole group, after the plan locks. Also repeated whenever someone asks "what time is it again".
- **Truth:** `byVotes` is true when the vote closes on the clock and when the organiser says a bare "lock it" (`agent.ts` 244, 651). `leader` falls back to `optionOrder[0]` when nobody voted, and keeps the first option in a tie (`agent.ts` 490-495). So "Most votes" can go out for a place nobody voted for. **code**
- **What people think:** "who voted for that?", and the group starts looking for the person. **my inference**
- **Text:** unchanged.
- **Engineering:** pass `byVotes` only when the winner has strictly more votes than every other option, and at least one. Otherwise send "Going with". The web product says "Most votes in the group." only with a majority, so this also lines the two up.

### m9. `options`: "or react 👍" invites accidental votes

- **Current, appended after the footer:** `Reply with a number to vote, or react 👍. Closes ${closes}.`
- **Who and when:** the whole group, when the places go up.
- **The problem:** the footer sits inside the last option's bubble. Someone who 👍s it to mean "sounds good" votes for option 3. Any tapback on an option counts as a vote, including haha (`agent.ts` 178-179). **code**
- **Replace with:** `` `Reply with a number to vote, or react 👍 to the place you want. Closes ${closes}.` ``
- **Note:** the leak check strips only the `OPTIONS_FOOTER*` strings (`src/core/leakcheck.ts` `ALLOWED_PHRASES`). Re-run the leak-check tests after the change.

---

## Checked and fine

`groupIntro`, `privateFirst` (both forms), `askSpend`, `askFood`, `privateAck`, `confirmFood`, `nowIncluded`, `privateAckLocked`, `privateUnclear`, `onlyYou`, `stopDone`, `movedToPrivate`, `badTitle`, `bot`, `what`, `whatGroup`, `whoSeesGroup` (claims only "out of this chat"), `nothingToLock` (true; the dead end it can lead to is fixed in M1 and M3), `help`, `helpGroup`, `noCuisine` ("no" first, then the one thing it can do, all true), `cantDo`, `noPlan`, `onePlanAtATime`, `daysOver`, `cancelled`, `needMore` large-group branch (the organiser of a group of four or more is allowed the count), `whichPlan`, `busy`, `planCap`, `confirmFew`, `smallGroup`, `alreadyUp`, `status`, `nothingFits`, `updated`, `couldNot`, `sayInGroup`, `OPTIONS_FOOTER`, `OPTIONS_FOOTER_SMALL`, `OPTIONS_FOOTER_FREE`.

The link bubble is fine too. It sits alone in the last bubble and opens a locked page that shows "<organiser> has locked the plan. If something doesn't work for you, tell the group." It shows no answers and no counts.

---

**Sidenote: concerns outside the template text**

- "honestly i'm kind of broke rn" is still saved as "up to $10" with a ✅ (D1 #8). That is a number Priya never said, and it is the most sensitive field. It then helps push a five-person dinner onto two lawns (D1 #21). The `OPTIONS_FOOTER_FREE` text is fine, but a dinner list made only of free spaces tells everyone in the group that somebody's budget is low. The fix belongs in the parser (ask first) and the venue choice, not in the words.
- `needMore` and `status` say "of ${size}". On a relay, size is a floor of 4 built from the people who have spoken (`agent.ts` 284), so "2 of 4" can go out in a group of seven.
- `nowIncluded` is sent before the new group bubbles pass the leak check (`agent.ts` 563-567). If the check blocks them, "the places in the group now account for…" is false.
- If `startPlan` throws after `createPlan` succeeds, the plan exists, yet `couldNotStart` says "nothing was saved". This is unlikely with the current code.
