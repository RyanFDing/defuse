VERDICT: CHANGES (11)

Psychologist review (bot text, web strings) and audit (design notes). Not run: "Vault copy" step (skipped as told). Evidence labels: all findings are **my inference** from the text and code unless marked; none rests on measured data. Cheap tests are given for each.

## MAJOR

**M1. bots/6-organiser.md step 2: counts with no check on who is in the chat.**
Current: "run `python3 defuse_api.py status` and report only: how many have answered out of how many".
Experience: if the organiser has the bot where friends can see (a shared screen, a group thread), "3 of 5 answered" puts the two silent friends on display; the exact embarrassment the product avoids. Label: my inference.
Replace step 2 with: "Answer 'how's it going' only to the organiser, in a private chat. If anyone else is in this conversation, say: 'I'll tell you that privately.' Report only the count and the places. Never say who is missing, and never suggest chasing anyone."
Test: five organiser dry runs, one with a friend in the thread; the bot must not print a count in front of the friend.

**M2. Plan.tsx:150 (member's saved card, voting state).**
Current: "Saved. The places on the page may not include your answers yet. If it matters, tell the group directly."
Experience: the friend on a tight budget is told to say it out loud in the chat. That is the disclosure the product exists to prevent, and "if it matters" makes it sound like her fault if she stays quiet. Label: my inference.
Replace: "Saved. The places on the page may not include your answers yet. You never have to vote for a place that doesn't suit you."
Test: five people with a tight budget read it; ask "what would you do next?" Fail if anyone says "tell the group".

**M3. Plan.tsx:179-181 (shared phone section).**
Current: "This phone remembers your private link so you can come back. "Forget" removes it from this phone; your answers stay saved until you delete them or the plan ends. Copy your private link first if you want to come back." + button "Forget this plan on this phone".
Experience: three problems. (a) `forget(groupKey)` clears the whole device record, so on the organiser's own phone it also drops the organiser key; the text only offers the member link, and the organiser's link is hidden under "More". She silently loses control of the plan. (b) The person on a borrowed laptop wants her answers gone, but the text says they "stay saved" and does not point to "Delete my answers". (c) One tap, no confirm, and a page reload. Label: my inference.
Replace body: "This phone remembers your private link. Forget it and this phone can no longer open your answers, so copy your private link first. Your answers stay saved on Defuse until you delete them above or the plan ends in 7 days." Organiser version adds: "This also removes your organiser controls from this phone. Copy your organiser link under More first." Add a confirm step before the reload.
Test: five people on a borrowed device; ask "are your answers gone?" and "can you get back in?" Both answers must be correct.

**M4. docs/next/bill-splitting.md: the promise cannot be kept.**
Current: "nobody has to say their limit, and nobody can tell who had one" and "Your share: $12."
Experience: the bill is already paid and the group is together. If one person sees $10 and the rest $20.67, the first comparison in the chat ("what's yours?") reveals who had a limit, at the moment of highest shame. The note admits this, but the goal line still promises the opposite. "The split doesn't cover the total; settle the rest in the chat" sends the organiser to ask the group for money, which tells everyone a limit was hit. Label: my inference.
Fix: do not build number differences. Show everyone the same even figure; keep any lower-band handling out of the group (e.g. a per-person cap agreed in the plan stage, before ordering). Reword the goal: "no one is shown or asked why". Drop "settle in the chat". Re-run the psych review on the final words.
Test: the note's own five-group test, plus ask "who do you think had a limit?" Fail if guesses beat chance.

**M5. docs/next/other-campuses.md: free spots and open-data places leak.**
Current: open-data places "only appear for 'no limit' groups or as free spots"; "Free campus spots must exist for every campus".
Experience: if the list collapses to free spots, or grows when nobody has a limit, the group can read the shape of the list as "someone is broke". A small group sees this on the first round. Label: my inference.
Fix: free spots appear in every plan, always, in the same position, so their presence says nothing. Open-data places never change the list size based on budget; label them "Price not listed" for everyone.
Test: ten simulated groups with and without a low-band member; fail if a reader can tell which is which from the list alone.

**M6. docs/next/grok-bot-both.md: contradicts the bot and the web product.**
Current: Demo beat 1 "the link lands in a phone group chat"; table: bot "posts the link, and later posts the locked plan"; beat 3 "Another answer changes; the organiser taps Update"; "Private reader (optional). Turns one person's free text into an entry."
Experience: (a) A bot that posts into the group is model output reaching the group, against the note's own Rule and bot 6 step 6; it also puts the bot where counts could be seen (M1). (b) The web now needs at least two changed answers to update; one change will show "There's a new answer…" and no Update button, so the demo as written fails live. (c) The Private reader sends a member's budget or allergy text to a third-party model; the table says members are "link only", and a person typing "$8 max" has no idea. Label: my inference.
Fix: beat 1 "the organiser pastes the link into the chat"; beat 3 "two answers change, then the organiser taps Update"; drop "posts the locked plan" for "tells the organiser the plan is locked". Move the Private reader to "Not built; needs a plain-words notice at the text box before any member text is sent".
Test: read the demo script to a stranger; ask "who sees what, and where?"

## MINOR

**m7. bots/6-organiser.md steps 3, 5, 6.** Step 3: end with "Show anyway, or wait? Waiting is fine." Step 6 refuses without a line to say; add: "I only share the link. If you want to remind people, paste the link again yourself." Step 3 `needMore` after the places are showing should say answers must change for two people, not "how many more answers". Intro line "the group only sees places that work for everyone" should add "(with very few answers, places can hint at what people said)".

**m8. Plan.tsx:153 member saved card.** "The places on the page don't include your latest answers yet. {org} can update them once at least two people's answers have changed." Reads as pending on {org}, which can make her pester {org}. When it flips to "include your answers", she learns two people changed. Prefer: "The places on the page don't include your latest answers yet. They update when {org} refreshes them." Test: five people, "what do I do now?" Expect "nothing".

**m9. Plan.tsx:260-261, 304, 332 organiser.** The voting branch always says "Waiting for one more" whatever the real number. Use the same count text as the collecting branch. The copied nudge "Still need a few answers" is false when one is missing; use "Still waiting on some answers for {title}. About a minute: {link}", with no number. Line 304 is fine.

**m10. Plan.tsx:104.** "Still saving… check your connection. Your answers aren't saved until this says Saved." "This" has no referent and no word "Saved" appears on the card. Replace: "Still saving… Keep this page open. Your answers aren't saved until you see "Your answers are saved"." Test: throttle to 3G; ask five people what they'd do.

**m11. docs/next/recurring-sessions.md.** (a) "Use my answers from last time" lets a stale budget or allergy be saved in one tap; show the answers and require a "Still right?" tap. (b) A fixed organiser sees the answered count weekly and will learn who is always last; do not show per-week history, and the "organiser rotates" idea only helps if the count stays count-only. 

## PASS

web/src/ClaimLink.tsx: "This link opens saved answers. Only continue if they're yours." is plain, tells her what the link does, and the "They're mine, continue" / "Cancel" pair is even-handed. No change. The new "includes your answers" wording and the organiser lines at 260 and 304 are otherwise fine in tone: no guilt, no urgency.
