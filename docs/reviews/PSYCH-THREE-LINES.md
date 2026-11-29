Psychologist review of three new lines, project Defuse, for checking the words a member and an organiser read at three edge moments

VERDICT: CHANGES (3)

Person (PRO-BAR Part 1): a sophomore in a group chat, about $40 left until Friday, half paying attention in a lecture. She fears a $25-a-head plan and being marked as the broke one. Labels: my inference throughout (no measured data on these lines).

## 1. MAJOR - Organiser card at the 200-answer cap (web/src/Plan.tsx:399)
Now: "This plan can't take any more answers. If people still need to answer, start a new plan and share its link."
Reaction: the organiser (an ordinary person, not someone flooding) reads "can't" with no reason and thinks the product broke or she did something wrong. "Start a new plan" raises the real worry: do the 4 friends who already answered have to do it all again, and do their limits (money) get collected a second time? She also gets no hint that a stranger may have the link. Most people reaching this are in the rare flooding case, and the only useful thing to tell them is that the link got out.
Fix, exact text:
"This plan is full. It has reached its limit of 200 answers, which is far more than a group needs. If you didn't expect that, the link may have spread beyond your group. Start a new plan and send its link only to your group. People will need to answer again."
Test: five people read it with a scenario of "your 4 friends already answered"; ask "what do your friends have to do?" Pass if 5 of 5 say "answer again on the new link". Backfires for: the rare real group of 200 (a club), who read "far more than a group needs" as dismissive. Cut that clause if the cap is ever hit by a real club.

## 2. MINOR - Start screen, Today with no block left (web/src/Create.tsx:34)
Now: "There isn't a block that long left today. Pick another day."
Reaction: she tapped Make the link, half paying attention, and gets a refusal. "Block that long" is unfamiliar: she doesn't map it to the "2 h" length chip she picked. She sees only one way out (another day) when a shorter length also works and keeps her plan for tonight.
Fix, exact text (fill in the chosen length):
"Not enough of today is left for {2 hours}. Pick another day, or a shorter length."
Test: five people on a prototype at 9 pm with 3 h and Today picked; watch whether they change length or day without asking what "block" means. Backfires for: someone who truly wants tonight and the length chips are already at the minimum; then drop "or a shorter length".

## 3. MINOR - Member's first answer screen after reuse (web/src/MemberForm.tsx:138)
Now: "Your budget, food and distance are filled in from last time. Times are new for each plan."
Reaction: good that it says what was reused. But "budget" is her fear word shown on screen beside a group link, with no line that only she sees it, and no sign she can change it. With $40 left until Friday her budget may be lower than last time, and she can tap through on autopilot with an old number. Step 1 says "Change anything you like", but she may not reach that before deciding to trust it.
Fix, exact text:
"Your budget, food and distance are filled in from last time, and only you see them. Check them, then add your times."
Test: five people, prefilled budget deliberately different from their real one; count how many change it. Pass if at least 4 of 5 notice it. Backfires for: a member who wants one tap; the extra clause adds one second of reading. Keep "Change anything you like" on step 1.

No line uses guilt, fake urgency or hidden cost.
