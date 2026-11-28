# PSYCH-PROBAR-1: member, organiser and group screens against PRO-BAR Part 1

Psychologist review of the PRO-BAR implementation (web/src/Plan.tsx, MemberForm.tsx, util.ts, src/core/preview.ts, src/agent/words.ts), project Defuse, for making the link-to-plan flow read as a real product without breaking privacy promises.

VERDICT: CHANGES (11)

Person: a sophomore in a group chat with three floormates, about $40 left until Friday, half listening in lecture. She taps the link, wants to know in five seconds what is asked of her, and fears being the one who prices the group out. Evidence labels: measured, reported, my inference. This review has no measured or reported evidence of its own; every finding is my inference from the code and the screenshots, each with a cheap test.

## Deviations judged
- "$10 or less" instead of "Under $10": ACCEPT. It is true to the filter, and "or less" is a gentler word than "Under". See finding 7 for the grammar around it.
- Message says "(the group doesn't see your answers)": ACCEPT. It is true; "only you see" was not. Optional: "won't see" reads more naturally in a chat. The preview line under the button matches the copied text, good.
- $/$$ tiers for groups of 4+ with edges $12/$20: ACCEPT the edges, but the legend still leaks when every place is one tier (finding 3).
- Updates at the next full hour: ACCEPT. Timing is independent of the answer. Organiser wording needs a tweak (finding 10).

## Findings

### 1. BLOCKER. Final card: "Picked by the group's vote."
Code: Plan.tsx Results, `view.leading === o.id`. The organiser can lock after one vote of four, or lock a place that is merely in front. The card then says the group picked it. She, who voted for something else or did not vote, reads that her group chose it, and a false line on the locked plan is the same class of fault as B1. (my inference)
Fix: replace with `Locked by {org}.` (always true). Show "Most votes in the group." only when the leading option has more than half of all members' votes, which the server already knows.
Test: lock with 1 of 4 votes; the caption must not say "vote". Check by string.
Backfires for: an organiser who wants the group to think it was democratic; that is the point.

### 2. MAJOR. Money step, "Free" chip: the answer is a visible tell
Code: fits() with budget 0 passes only `kind === "free"`, so a group where she picks "Free" sees one free spot and nothing else. In the group view that single "Free spot on campus" card is a public sign someone has no money, the exact fear in PRO-BAR. The step says "Nobody sees what you pick" in spirit ("The group doesn't see what you pick") and that is only half true. (my inference)
Fix: when Free is selected, show under the chips: `With Free, every place shown is free, so the group may guess.` Same screen, no new step. Also keep the skip line.
Test: five people choose "Free" on a prototype; ask "what will the group see?" Expect most to answer correctly after the hint, fewer than half before.
Backfires for: someone who then picks a higher band to hide; that is her call, and the hint is honest.

### 3. MAJOR. $/$$ legend tells a 4+ group the pooled cap
Screen: "$ is under $12 a person, $$ under $20." with every card "$" (member-intro.png, sample-after-drew.png). Every place under $12 and none above tells the group that someone's cap is low, which M2 set out to prevent; edges away from the answer bands do not help when the whole list sits in one tier. Same in the chat footer OPTIONS_FOOTER. (my inference)
Fix: show tier labels and the legend only when the list contains at least two different tiers (food places, ignoring Free); otherwise show the group-of-3 caption and OPTIONS_FOOTER_SMALL.
Test: unit test, group of 4 with cap $10: no "$" on cards and no legend; group with mixed tiers: legend shown.
Backfires for: a member who wanted price info; they can open Map.

### 4. MAJOR. Member intro when places already show
Screen: member-intro.png. Headline: "You haven't added yours. You still can." Under it an orange block: "Your answers only count after Alex updates them, which can happen once at least two people's answers have changed."
She has done nothing wrong; she just arrived. The headline reads as an accusation, and PRO-BAR meant it for people who skipped, on their own device. The orange block is 5 lines of mechanism (and discloses the "two answers" threshold) above the button, so the first 5 seconds are a warning, not an ask. (my inference)
Fix: headline `Add your times and anything to plan around` for a first visit. Use "You haven't added yours. You still can." only after she has tapped "Not now" (mode "later") or returns with no saved answer. Notice text: `These places are already up. Yours count the next time Alex updates them. For an allergy, tell the group directly.` Drop the threshold sentence.
Test: five people shown the screen cold, asked "what do I do and is there a catch?"; expect the button named within 5 seconds.
Backfires for: nobody found; the threshold sentence is still in About.

### 5. MAJOR. Step 5 "A note to yourself": the one free-text field has no operator warning
Screen: step "A note to yourself", skip line "Never shown to the group and not used for planning." This is the field where someone types something real, and About says the operator can read answers. The screen reassures and omits that. The title "to yourself" also implies a private notebook. A fifth screen with no planning value also stretches "about a minute". (my inference)
Fix: title `A note (optional)`; line `The group never sees it and it isn't used for planning. Whoever runs Defuse can read it, so keep it to things you'd be fine with a stranger reading.` Better still: remove the step (nothing uses it) and fold it into the food screen's "Something else".
Test: count who types health or money details into it in five sessions.

### 6. MAJOR. Lock confirmation: "Answers can't be changed after this."
Screens: Results, both confirm variants. After "1 of 4 has voted so far. Lock this place now?" the sentence "Answers can't be changed" reads to the organiser as locking everyone's private answers, or her own. The thing locked is votes and the place. (my inference)
Fix: `Nobody can vote after this.` Keep "Wait for votes" as the default; the order is correct.
Test: five organisers, "what happens if you tap Lock it?"

### 7. MINOR. Money and walk steps: the trailing hints read as part of the last chip
Screen: step2-money.png: "[Any price] a person" sits on the chip row, and "I'd rather keep it to Free" is awkward. Walk: "[Any distance] from campus".
Fix: title `Per person, I'd rather keep it to`; delete the "a person" span. Walk title `From campus, I'll walk up to`; delete "from campus" span.
Test: read aloud with each chip; each must be a sentence.

### 8. MINOR. Step 1 skip line is self-contradicting
Text: "Skip means any time works for you, so the time may not suit you." Reads as a warning against skipping.
Fix: `Skip if any time works for you.` The "Skip" button already shows when nothing is chosen.

### 9. MINOR. "The places changed." stays for late arrivals
Code: service.ts sets change_notice whenever round > 1, so someone opening the link for the first time at round 2 sees a notice about a change she never saw (sample-after-drew.png).
Fix: store the last round seen on this device (localStorage, as votes are); show the notice only if the stored round is lower than the current one. First visit: none.
Test: open the link on a fresh browser after a round-2 update; no notice.

### 10. MINOR. Organiser card: "Paste this link in your group chat" above a button that copies a message
Screen: organiser-new.png. The sentence promises a link, the main button copies a message, and "Copy just the link" sits below with equal weight. After tapping Update she has no wait state beyond small text.
Fix: `Paste this message in your group chat. Everyone answers privately on their own phone.` Update wait text: `Update set for 3:00 PM. The list changes then.` (drop "so when the list changes isn't tied to when anyone answered"; it prompts her to think about it).
Test: watch five organisers: do they paste the link alone? Aim for under one in five.

### 11. MINOR. Preview and sample, small checks
- previewTags follows M5 and names nobody; good. The failure text "This plan has ended, or the link is incomplete." is fine for a chat card.
- The sample banner "Alex, Blake, Casey and Drew are made up" is sample-only; no change.
- The intro line under the button, "The site's operator can read answers.", is honest and in the right place; keep it, but add it to the first 5-second state only as the link "See About." since the list of caveats is already long. No change needed.

## Where the team and the person pull apart
The team wants a smooth, trusted flow and a high answer rate; she wants to say nothing that marks her. Findings 1, 2 and 3 are the three places the product's output could point at her anyway, and 1 is a plain falsehood. Fixing them lowers nothing she cares about and costs the team a slightly less impressive-looking list.
