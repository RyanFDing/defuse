VERDICT: CHANGES (11)

Psychologist review (review mode) of the built web product, 2026-11-28. Reviewed Landing, Create, MemberForm, Plan.tsx (MemberPanel, OrganiserPanel, Results), Sample, About and the main.tsx banner, with phone screenshots (390x844) in /tmp/claude-0/psych-shots/. Judged against docs/SPEC-WEB.md section 8 and docs/reviews/PSYCH-SPEC-AUDIT.md. Nothing could not be done as worded. Vault copy skipped as instructed.

Evidence: every finding is **my inference** from the code and screenshots (no measured or reported source gathered); each test is how to check it.

## Kept (and audit fixes that landed)
- Privacy line first: "Nobody in the group sees what you type, not even Alex." sits above the first field, above the fold on a phone.
- Two/three-person warnings come before any field; the two-person line replaces "not even" rather than contradicting it (audit M1).
- Form order: free time, spend, food (merged), walk, note. Every part has "Skip = ..." and skip means no constraint (M3). Allergy line present and bold.
- Group page shows size, not answered (M4). Defaults behind "Change days and times" (M5). Operator line (M6). Nothing-fits and re-vote banner (B2, B3). Private-link warnings (M2). All landed.
- Empty, update, saved and locked wording is calm and names no cause. No guilt or fake urgency found.

## BLOCKER

### 1. A late member is told places reflect their answers when the places are already set
- File: web/src/Plan.tsx MemberPanel intro: "The group only sees places that work for everyone. No names, no numbers." The only warning is after Save: "Saved. The places on the page may not include your answers yet. If it matters, tell the group directly."
- Experience: in member-first.png, four places with Vote buttons sit under the intro. Maya reads that her answers shape the list, enters "peanuts, tree nuts", saves, and only then learns the list may ignore her. Allergic people are the worst case: they type, feel covered, then may vote on an unfiltered place. SPEC principle 4 says "before the person types".
- Evidence: inference (safety case; the spec's second named risk).
- Replacement: when view.status is "voting", add as the first line of the intro and under the food hint: "These places are already shown. Your answers only count after {org} updates them. If something matters, like an allergy, tell the group directly." Keep the after-Save text.
- Test: five people open a voting-state link; ask "Do the places below already include your answers?" Pass: 5 of 5 say not yet.
- Backfires for: organisers, who may get fewer late answers. Honest trade.

## MAJOR

### 2. Voting forces an answer; an all-skip answer resets everyone's votes
- File: Plan.tsx Results.vote: "Answer first (you can skip everything), then vote." service.ts sets new_answers for any entry saved after publish, so the organiser sees "There are new or changed answers since you showed the places." and taps Update, which bumps the round and clears votes ("Please vote again.").
- Experience: someone happy with the list must fill a form to vote, becomes a "late answer", and may cost the whole group their votes.
- Fix: a vote-only path ("Just vote") that saves an empty entry without setting new_answers. If code stays: "To vote, tap Start and save. You can skip every question."
- Test: 4-person plan, 3 voted, one all-skip entry saved. Organiser view must not show new answers; votes must survive.

### 3. The "Drew joins" demo overclaims and shows a private answer under "Everyone in the group sees this"
- File: Sample.tsx. Card eyebrow "Everyone in the group sees this" contains: "Drew, joins late and privately answers "No dairy. Won't walk more than 5 minutes."". After click: "The places changed. Nothing on the page says why, or whose answer did it."
- Experience: (a) the card contradicts its own eyebrow, so the privacy claim reads false; (b) one click shrinks four places to two with no organiser tap, showing live change when principle 3 says only the organiser's Update does that; (c) cause then effect, back to back, is the very inference the notice calls impossible; (d) header still says "3 people".
- Replacement: put Drew's line in a card "Fictional: only Drew sees this". Button: "Drew answers, then Alex taps Update places". After: "Alex tapped Update places. The group now sees 2 places. In a group this small, people could guess the newest answer caused it. Defuse tells people before they answer." Header "4 people".
- Test: five viewers after the demo: "Could the group tell what Drew said?" Pass: most say they could guess.

### 4. On a server-less copy, a member sees a "sample mode" banner, then "This plan has ended"
- Files: main.tsx banner "Sample mode. This copy has no server yet, so a plan you start here lives only in this browser and can't be opened on another phone."; Plan.tsx null view "This plan has ended ... The link may also be incomplete".
- Experience: the member was sent a link by a friend; the banner is first on screen (member-first.png) and talks about "a plan you start". On another phone the plan is not found and the page says it ended. Both are wrong. Trust falls just before private input.
- Replacement banner on plan routes: "This copy of Defuse has no server yet, so plans only open on the phone that made them. If a friend sent you this, ask them for a link from the live site." Null view when no server: "We can't find this plan from here. This copy has no server, so plans made on someone else's phone can't be opened."
- Test: open a sample-build link on five other phones; ask "What happened?"

### 5. About: a claim stronger than the code and not on the allowed list
- File: About.tsx: "The group page is built only from a fixed list of places and labels, so there's no free text from anyone's answers to leak."
- Problem: organiser hand-added places (AddPlace: name, address, serves) are free text on the group page. Not one of the nine section-8 claims.
- Replacement: delete the sentence; keep "Before anything goes to the group, we check it doesn't include anyone's private answers. If the check can't run, nothing new is shown."
- Test: claim table mapping every About, Landing and Sample sentence to a section-8 line or PRIVACY.md row; no unmapped rows. Also confirm "Plans and every answer delete themselves 7 days after" holds in sample mode, or qualify it.

### 6. "Lock this place" is one tap, beside Vote, and irreversible
- File: Plan.tsx Results: quiet "Lock this place" in the same row as Vote, no confirm. After it members lose Edit and Delete.
- Experience: a mis-tap ends the plan for everyone; it works only because the organiser pays attention (sample-tab3.png repeats Lock on every card).
- Replacement confirm: "Lock {place} for everyone? Answers can't be changed after this." Buttons "Lock it" / "Not yet".
- Test: five organisers told "vote for Strada"; count mis-locks.

## MINOR

### 7. Landing says "nobody", the allowed claim says "nobody in the group"
- Landing.tsx: "Nobody sees anyone else's answers." The operator can read them (claim 9). Replace: "Nobody else in the group sees your answers." Test: claim table as in 5.

### 8. Small-group warnings key to the declared size, not to who answered
- Plan.tsx: view.size === 2 or 3. In a plan of 6 with 2 answers shown anyway, members got no warning. Only the organiser's confirm covers it. Fix: add to the organiser's "Show anyway" text "Members weren't warned the group is this small." or reconsider; any group-page count line must be checked against SPEC rule 2 (no pooled numbers). Test: plan of 6, two answers, show anyway; ask the two what the group could guess.

### 9. Member Delete wording
- Plan.tsx: "Delete your answers? The places on the page won't change until {org} updates them." Replace: "Delete your answers? This can't be undone. The places stay as they are until {org} updates them." After delete show "Deleted. We no longer hold your answers." Test: five people delete, then are asked "Are your answers gone? Will the places change?" Note the organiser's count drops, which About should say.

### 10. "Skip" hints hide a cost for the person skipping out of embarrassment
- MemberForm.tsx: "Per person. Skip = no limit." A student who can't afford $20 and skips to avoid the question gets pricier places. Replace: "Per person. Skip = no limit, so pricier places may show." Same for time: "Skip = free any time, so the time may not suit you." Test: five people skip budget; ask what they expect to see.

### 11. Organiser wording reveals edits
- Plan.tsx: "There are new or changed answers since you showed the places." "Changed" tells the organiser an existing member edited, narrowing who. Replace: "There are new answers since you showed the places." Test: 4 answered, one edits; ask the organiser who they suspect.
