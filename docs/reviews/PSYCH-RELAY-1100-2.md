Psychologist review of eight new user-facing texts (diff ae28e6a..HEAD), project Defuse, mode: review. Protects: embarrassment.

VERDICT: CHANGES (4 MAJOR, 4 MINOR). No BLOCKER.

Evidence labels: all findings are **my inference** from reading the code and the diff (no user data exists for these strings). Each has a five-person test. Line numbers are at HEAD.

Deadline note: the brief's 18:30 PST 2026-11-28 had not passed when this was written (the sandbox clock read 19:34 UTC, which is 11:34 PST). The brief names no 1100 timestamp, so "1100" in the file name is taken as the label only.

## MAJOR

### M1. Passed-plan card sits under an organiser panel that still gives live instructions (item 1)
web/src/Plan.tsx:65 (panel) vs :66-72 (card). The organiser panel is rendered first and is not gated by `over`. On an old plan the organiser still sees "Waiting for 2 more answers...", "When the group has voted, tap 'Lock this place'" (:370), the Show-places confirm (:372-383) and the lock buttons (:563). The card that says nothing can happen comes after all of that.
Person: an organiser opening last week's link on the bus. The first thing they see is a to-do list. They tap "Lock this place", wait, get "This plan's days have passed. Start a new one." and feel they did something wrong in front of a group that is waiting. Embarrassment is the exact feeling Defuse protects.
Fix (for the engineer, not a redesign): when `over && status !== "final"`, put the card first and render only the delete/forget controls of the organiser panel, or hide the panel. Hide the "No time fits..." line (:386) for the same reason.
Server error (service.ts:336), for the rare race: "This plan's days have passed, so nothing can be locked now. Start a new plan with new days."
Test: five organisers open a plan whose days ended yesterday; count who taps a lock or show button before reading the card. Target: zero.
Backfires for: an organiser whose plan ended hours ago in Pacific time but who is in another timezone and still planning "tonight". Check `planIsOver` against the last day's end, not its start, and tell them the date it used if you change it.

### M2. "Wait" is a dead end when everyone has answered (item 2)
web/src/Plan.tsx:375 and :381. If all {n} people have answered, waiting changes nothing. The organiser is offered a choice with one real option, and "Show anyway" reads as overriding a safety warning. In a 2- or 3-person group the organiser is one of the people the places can hint about, so the trade is theirs and their friends'. The text never says what the hint is.
Person: "Is something wrong? Who could see what?" They tap "Wait", nothing is going to arrive, and the plan stalls.
Replace the paragraph and buttons with:
"Everyone has answered. In a group of {n}, the places on the page could let you guess what a friend left out, like a food limit or a tight budget. Show the places?"
Buttons: "Show the places" / "Not yet".
The other branch (:377) keeps "Wait for more", which is still true there.
Test: five organisers of 2-3 person groups read it. Ask "what could be guessed, and by whom?" and "what does the other button do?" Pass: four of five answer both without hesitation.
Backfires for: a pair of close friends who would happily share everything; the longer text costs them four seconds. Acceptable.

### M3. Name error suggests a plan name for the first-name field (item 3)
src/core/engine.ts:78. The same sentence, including `Try a name like "CS 61B study session"`, is thrown for `organiser_name` ("your first name"). A student whose first name tripped the filter (or who typed "Sam, vegan") is told to call themselves "CS 61B study session". It reads as mockery, or as a bug. Also "can't mention them" puts the fault on the person.
Person: on a form, one thumb on the keyboard, a red message that suggests the wrong thing.
Replace the title error with:
`Defuse keeps food, money and other limits private, so the plan's name can't include them. Try a name like "CS 61B study session".`
Replace the first-name error with:
`Defuse keeps food, money and other limits private, so please leave them out of your name. Just your first name is fine, like "Sam".`
Test: type "Priya vegan" in the name field; read the message aloud to five people and ask what to type next. Pass: all five type a plain first name.
Backfires for: someone whose real name contains a blocked word (a false positive). Give them a way through; "just your first name" invites a nickname, which is the right escape.

### M4. "This plan can't take more answers" tells a person nothing happened to their answers (item 8)
src/core/service.ts:228. Abuse is the stated cause, but a real member who hits the cap sees a message about the plan, not about them, and cannot tell whether the answers they just typed were saved. The 200-row cap is hit by the group link; a real student could be unlucky.
Person: has just entered budget and allergies, taps Save, sees this, and wonders if the private details went somewhere.
Replace with: "This plan is full, so your answers were not saved. Ask whoever started it to make a new plan."
Test: unit-level; show the string to five people and ask "were your answers saved?". Pass: five of five say no.
Backfires for: nobody real. The text does confirm that the plan holds many answers, which docs/PRIVACY.md row 6 already accepts.

## MINOR

### m1. Passed-plan card wording (item 1)
web/src/Plan.tsx:68-70. Good: plain, no blame, one action. Two changes. "Nothing was locked in" is read by a member as "my answers are gone or were used"; they do not know. "Plan the next one" is shown to members as well as the organiser and can read as being told to organise.
Replace the body with: "No place was locked in. You can start a new plan with new days." and the button with "Start a new plan". If retention deletes answers after a time, add one true sentence about it; I did not verify what retention does here (open question for the engineer).
Test: five members, "what happens to my answers now?"

### m2. Create summary bar (item 5)
web/src/Create.tsx:110. "Pick at least one day" is correct and sits next to a disabled "Make the link" (:111). A disabled button with a reason nearby is good. It is a status text, not an error, so keep it neutral. Replace with "Pick a day to make the link". Shorter, says what it unlocks.
Test: five people on a phone with no day picked; time to the first day tap.

### m3. Try again after 30 s (item 6)
web/src/ui.tsx:61. The line above it says "This page keeps trying", then a button says "Try again". Slightly contradictory but harmless; the real risk is a reload that loses an unsaved answer. The spinner shows on the "Opening your answers…" step (Plan.tsx:111), before the person has typed anything, so the risk is low. Replace the label with "Reload the page" so the result is predictable. Check that no spinner appears over a half-filled form.
Test: throttle the network to offline; five people, count who tap before 40 s.

### m4. Organiser-only no-time line, and duplicate and price errors (items 7, 4)
- Plan.tsx:386. "No time fits everyone's free hours, so the group is asked to pick one in the chat." In a 2- or 3-person group this lets the organiser guess whose hours were the problem. Keep it (the organiser needs to know), but drop "everyone's": "No time works for the whole group, so the page will ask people to pick one in the chat." It matches the member text at Plan.tsx:510 and :539 ("Pick a time in the chat.").
- service.ts:328. "You've already added a place with that name." is fine. Slightly warmer: "That place is already on your list." It checks only your own added places, not the built-in list, so the same pizza place can appear twice (an engineering note, not wording).
- engine.ts:94. "Check the price: a number like 12, from 0 to 200." is fine and specific. Add the unit if the field is dollars: "Check the price: a number of dollars like 12, from 0 to 200."
Test: five organisers add a place twice and a price of "twelve"; each fixes it with no help.

## Open questions
- What is the retention of answers after the days pass? The card should say it in one sentence if it is short and true.
- Does `planIsOver` use Pacific time for a group in another timezone? Not tested here.
