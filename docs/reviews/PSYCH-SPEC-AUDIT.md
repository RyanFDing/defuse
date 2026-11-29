VERDICT: CHANGES (12)

Audit of `docs/SPEC-WEB.md` against `docs/PSYCH-RESEARCH.md` and `SPEC.md` section 6. No source measures this product category, so claims about Defuse's own screens are **my inference** until tested. Checked 03:51 PST 2026-11-28, ahead of the 19:00 deadline. `docs/PRIVACY.md` does not exist yet, so claim-to-code mapping was not checked.

Arrival: Sam, 21, organiser, wants the chat argument over before lunch. Maya, 20, in a coffee line, one thumb, about 10 seconds.

## BLOCKER

**B1. Organiser step 5, hand-added places "go through the same filter". Sam can probe everyone's limits.**
- Experience: Sam adds a $30 place and it vanishes, then a peanut-noodle place and it vanishes. He now knows the budget cap and an avoid, at any group size. The spec never says what he sees on rejection.
- Evidence: my inference from the mechanics; breaks Principle 2 and `SPEC.md` rule 2.
- Fix: identical organiser response whether a place passes or not: "Added. Places are checked when you show options." Failures are dropped silently at publish, with no per-place result. Cap total hand-added places at five, ever.
- Test: red-team test comparing responses for a failing and a passing place; they must match byte for byte.

**B2. Empty state (nothing fits, or window null) is not in the spec.**
- Experience: the group sees a blank page and wonders who broke it. Sam has no next step, which is where organisers leave for good (reported, scheduling-poll reviews; research Q4). Any reason shown ("nothing under $10") breaks rule 2.
- Fix: group sees "No places match yet. Sam is sorting it out." with no reason or number. Sam sees: "Nothing on our list fits everyone. You can add a place you know, pick a time yourself, or vote on places without the filter." The last button carries "This ignores everyone's answers." With places but no shared time: "Pick a time in the chat." Never name the cause.
- Test: five students, one tight limit in a group of four; ask "why is it empty, whose fault?" Fail if anyone names a cause or person.

**B3. Late answers (member step 5, organiser step 4). "Saved" implies the person is covered when they may not be.**
- Experience: Maya answers after options appear or after lock. She has a shellfish allergy and reads "Saved. The group sees nothing about you." She assumes the list fits her. It does not until Sam updates, and never after lock. This works only because she isn't paying attention. "Delete my answers" has the same gap.
- Evidence: my inference; research section 6 (a false "fits everyone" is the worst outcome).
- Fix: confirmation depends on state. After options shown: "Saved. The places on the page may not include your answers yet. If it matters, tell the group directly." After lock, no form: "Sam has locked the plan. If something doesn't work for you, tell the group." Update behaviour: the option set is replaced whole, with no diff and no "removed" list; votes are cleared with the banner "Sam updated the places. Please vote again."
- Test: Wizard-of-Oz, five people. Ask the group "what changed, who caused it?" and the late person "is your allergy covered?" Fail if the late person says yes or anyone names a cause.

## MAJOR

**M1. Group-of-two/three warnings (member step 2, claims 6 and 7).**
- Experience: they key off the number Sam typed. If he types 6 and 2 answer, then taps Show options, the group is effectively two and nobody was warned. Sam is also told "Sam may guess your answers." Line 2 ("not even Sam") sits above the warning and contradicts it. Allergy holders told "skip anything" may skip allergies, the unsafe direction (research finding 3).
- Fix: on Show options and each update, if answered is 3 or fewer, Sam sees "Only {n} answered. With this few, the places on the page can hint at what people said. Wait for more, or show anyway." Group of two: drop the "not even Sam" line and use the existing warning. Add under the food field in small groups: "An allergy is worth telling them directly." The organiser's own form says "places on the page may hint at the other person's answers."
- Test: two-person prototype, ask each "what could the other work out?"; repeat for 2 answered of 6.

**M2. Organiser step 2 and member step 5. Group link and private link both have copy buttons.**
- Experience: Sam pastes links all day. Pasting the private one gives everyone Lock and Delete. Maya has just copied a link and is about to go back to the chat.
- Fix: Sam sees one big **Copy link for the group chat**. The private link has no copy button on this screen; under More: **Copy my private link** with "Keep this to yourself. Anyone with it can change or delete your plan." Member: "Your private link. Anyone with it can read and change your answers. Don't send it to the group."
- Test: five people, "paste the link the group needs"; fail if one pastes the private one.

**M3. Member step 3, "every part skippable". What skipping means is unsaid.**
- Experience: if a skipped time means "never free", the window becomes null for everyone (B2). Research asked for "If you skip this, we cannot filter for it."
- Fix: define skipped as "no constraint" in section 3, and say so under each section: times "Skip = free any time"; budget "Skip = no limit"; food "Skip = we can't filter for anything."
- Test: one member skips everything; the plan must still produce a window.

**M4. Group page shows `answered` and `expected` live.**
- Experience: the count ticks up the second Maya submits, which contradicts Principle 3. "3 of 5" in the chat becomes "who hasn't answered?" aimed at the slow one. Research section 5 point 12 said a neutral count to the organiser only.
- Fix: no count on the group page while collecting. Sam sees "3 of 5 answered" updated on page load, not live.
- Test: five people, "who just answered?"; fail if anyone names someone.

**M5. Organiser abandonment and second use.**
- Experience: step 1 is seven fields on a phone before any value. A non-Berkeley organiser types it all and then hits a locked area. "3 of 5 answered" without names or a nudge leaves Sam to chase in chat (reported, a scheduling-poll tool: reminders are the pain). Next week he retypes everything.
- Fix: step 1 asks three things (what, first name, how many), with days and times defaulted (this Sat, 6-8 PM, 2 h) and editable after. Say "Near UC Berkeley campus only" on the first screen. Add **Copy a nudge for the chat**: "Still need a few answers for {title}. Takes about a minute: {link}", with no names or count. Add **Plan again** on a locked plan (copies title and days, makes a new link).
- Test: time from open to group link under 60 seconds; ask five organisers "would you do this again next week?"

**M6. Privacy claims, section 8.**
- Experience: claim 1 says "not even Sam" to Sam. Claim 5 ("checked for private details") is jargon, and the spec never says what Sam sees when the check fails; it is a blank page. The operator-can-read fact is only on the about screen, so claim 1 stands alone on the first screen.
- Fix: organiser version of claim 1: "Nobody in the group sees what you type." Claim 5 at the foot of the group page: "Before anything goes to the group, we check it doesn't include anyone's private answers." Failure for Sam: "Couldn't show the options right now. Nothing was shared. Try again in a minute." Add to the first-screen small print: "The site's operator can read answers. See About."
- Test: five students, "who can see what you typed?"; fail if anyone says "nobody at all."

## MINOR

**m1. Budget words.** "Only free spots" turns the list free for everyone when one person picks it, which stands out. Use "Up to $10 / $15 / $20 / $30 / No limit / Keep it easy on the wallet" (research finding 2).

**m2. Diet and "can't eat" are two questions with overlap** (vegan, gluten-free). Merge into "Anything you can't or won't eat?" with chips for both. Test: count double entries across five fills.

**m3. "Start (about a minute)" is unmeasured.** Time five people; if the median is over 90 seconds, change it to "about 2 minutes".

## Where team and person pull apart
The team wants live progress and complete answers; the person's safe move is to answer less, or late, unwatched. B1, B3 and M4 all favour what the organiser sees over what the answerer was told. The answerer's version should win.
