Psychologist review of six late user-facing lines, project Defuse, for making group-chat and web text that neither points at anyone nor overpromises privacy

VERDICT: CHANGES (6)

Person: a sophomore in the group chat, about $40 left until Friday, half-listening in a lecture. She fears the plan costing $25 a head and being marked as the broke one. All evidence labels are **my inference** from the text and code (words.ts:54, :72; MemberForm.tsx:101, :167; Plan.tsx:585, :589). Nothing here is measured. Each test is cheap: five students read the line in a mock chat and answer "what do you think just happened, and who caused it?"

## MAJOR

**1. Line 2 and line 4: "Options updated. Votes start again." / "The places changed. Votes start again."**
Reaction: the places changed seconds after someone said "done" in the chat. In a group of 4 the reader thinks "somebody just answered, and something got cut." Lines 2 and 4 are also not what PRO-BAR B2 specified. B2 says: "The places changed, so votes were reset. Please vote again." And if nobody had voted: "The places changed." Both new lines say "Votes start again" even when no one voted, which is a false statement that invites the question "who had voted, and what was lost?" It also gives no instruction. The bot line says "Options updated" while the web says "places changed", so the same event has two names. Label: my inference.
Replace the bot line with: `Places updated. Please vote again.` when a vote existed, and `Places updated.` when none existed. Replace the web notice with: `The places changed, so votes were reset. Please vote again.` and, with no votes, `The places changed.` Keep the fixed-time republish from B2; do not add a name or reason.
Test: five people, and ask "who changed it?" Fail if anyone names a person. Watch: the share who say "I need to vote again" versus "something was removed."
Backfires for: a group that never voted in the first place. The no-vote variant fixes that.

**2. Line 6: "Skip means any price is fine for you. The group doesn't see what you pick, but with 3 or fewer of you they may guess from the places that show up."**
Reaction: the second half is honest but it lands on the exact person it should protect. The broke friend reads "they may guess", and concludes that picking a low price outs her, and that Skip outs her too. So she picks a higher price than she can afford or leaves. It also tells her the group is trying to guess. Labelled my inference. It conflicts with M2 in PRO-BAR, where groups of 3 or fewer show no price band, which already removes most of the guessable signal. The line warns about a risk that the design has already reduced, and the warning costs more than the risk.
Replace with: `Skip means any price is fine for you. The group doesn't see what you pick.` Show the longer caveat only on the About page, in the "Who sees what" table, as: `In a group of 3 or fewer, the places left can hint at the limits. Pick what's true for you.`
Test: five students with $40 left read both versions, then say what they'd tap. Fail if more than one picks a higher chip after the warning.
Backfires for: someone who really would be hurt by a guess. For that person, the About row gives the facts without pointing at her on the answer step.

**3. Line 5: "Keep my budget, food and distance on this phone for next time (not my times). Anyone who uses this phone could see them. Kept for 30 days."**
Reaction: three problems. (a) "Anyone who uses this phone could see them" is true and useful but is written like a threat and stops her mid-form. (b) It lists "budget", the one word she fears being seen. (c) It is unclear whether the 30 days runs from now or from last use. It also does not say that the site's operator can read answers; that is for the About page, not this line. The checkbox is fine to exist. It is the worst place for a scary sentence, since she's one tap from done. Label: my inference.
Replace with: `Remember my budget, food and distance on this phone for 30 days, so I don't retype them. Not my times. Anyone holding this phone could see them.` Keep the box unchecked by default.
Test: five students, ask "what gets saved, where, for how long?" Pass if all five say "on my phone, 30 days, not times."
Backfires for: people on a shared phone. The sentence still tells them. Unchecked default covers them.

**4. Line 3: "Only you see this: no block of free hours fits everyone's times on these days. Suggest a time in the chat, or start a new plan with other days."**
Reaction: the organiser reads "everyone's times", then wonders whose time was the problem. "Only you see this" is a promise only to the organiser's screen, and it reads as "I know something about the others that I'm keeping from them." In a group of 3, with one silent member, the organiser can guess whose times broke it. "Suggest a time in the chat" tells her to put out a time that will probably fail for someone, and the miss will fall on the person with the tight schedule. Label: my inference.
Replace with: `No hour block works for everyone on these days. You can pick a time in the chat, or start a new plan with other days.` Drop "Only you see this" (the screen is organiser-only anyway, and the phrase suggests there is a secret) and drop "everyone's times".
Test: five organisers, ask "which friend caused this?" Fail if any names one.
Backfires for: an organiser who wants to know if one person is the issue. Defuse should not tell her.

## MINOR

**5. Line 1: "The days for {the plan} have passed, so I've closed it and deleted everyone's answers. Say "defuse plan" with a new day to start again."**
Reaction: a mostly good line. Two bits: "deleted everyone's answers" is good proof of privacy, but it implies the plan failed. In the chat, the group reads that as "we flaked." Also "{the plan}" with a long title reads oddly. It says nothing about whom to blame, which is correct. It must not say "nobody locked a plan." Label: my inference.
Replace with: `The days for {the plan} are over, so I've closed it and deleted everyone's answers. Say "defuse plan" and a new day to start again.`
Test: five readers, ask "is this telling us off?" Pass if none says yes.
Backfires for: nobody found.

**6. Overall privacy wording (lines 3, 5, 6 together).**
Reaction: "Only you see this" (3) and "The group doesn't see what you pick" (6) are true of the group but not of the site's operator, who can read answers. The B1 rule requires "Your answers stay private from the group." Line 6 stops short of "Nobody sees". Line 3 is the risk: "Only you see this" is literally false because the operator can see it. Label: my inference, from PRO-BAR B1 and the About page.
Replace: the fix to line 3 above removes the phrase. Add a string check in the build that "Only you see" appears nowhere in web/src and src/agent, except on the About page where the operator is named.
Test: grep in CI. Watch: zero matches.
Backfires for: nobody; the claim is narrower, not weaker.

## Where the team and the person pull apart
The team wants to be fully honest about inference in small groups (line 6) and to explain the privacy limits at the point of entry (line 5). The person wants to answer fast without being told she is guessable. Put the honesty on the About page, and keep the form lines short and true.
