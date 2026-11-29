# QA pass 4: web app in a browser (sample mode)

Build: `BASE_PATH=/defuse npm run build:site`, served on 4173, Chromium at 390x844 (About also at 1280), `page.clock` for time. Scripts are in the session scratchpad, not the repo. Branch `finish`, nothing committed.

## Checked, no finding
- Start: six chips (Today, Tomorrow, then dates); the fourth tap drops the earliest; the summary follows ("Tue, Wed, Thu · 2 h · 4 people"); with no day the bar says "Pick a day to make the link" and the button is disabled; size and time-of-day details work. After 8 PM, Today is not pre-picked.
- Member: first screen, one question per screen, Enter in "Something else" moves on, Back keeps answers, Skip/Next, "Save now" only when editing, Free warning, remember checkbox only on the last step and unticked, "Delete my answers" clears the remembered answers and the draft, reload mid-form keeps the draft and the step, Cancel clears it.
- Organiser: few-answers confirm, "Update set for 5:00 PM" and the list changes after advancing the clock by an hour, the votes reset with "The places changed. Please vote on the new list.", counts appear only on the organiser's page, the lock confirm defaults to "Wait for votes", "Locked by Alex.", Plan the next one prefills title, size and name, delete returns to the landing page and the old link says it can't be found.
- About table at 390 (stacked) and 1280, no horizontal scroll on landing, About, bad link or Start at either width. Dark mode and 200% root text look fine. 404.html forwarding skipped (needs a server that serves it).

## MAJOR

### M1. The organiser's "N of 4 voted" and per-place vote counts go stale, and Refresh doesn't update them (found by reading the code; sample mode hides it)
Steps on a live backend: organiser opens the plan with places showing, a friend votes, the organiser taps Refresh (or Lock this place…).
Happens: "0 of 4 voted" and "0 votes" stay; the lock check reads "0 of 4 have voted so far", which may be wrong.
Should: Refresh and the lock check use current counts.
Why: `Results` loads its own organiser view only when `view` changes (`web/src/Plan.tsx:484-486`). A vote doesn't change the group view, so on a live backend the callback never fires. Refresh (`Plan.tsx:337`) updates only the organiser card's copy. In sample mode every write calls the listeners, so the view object changes and the count looks live.
Fix: one shared organiser read, with Refresh and the opening of the lock confirm re-reading it.

### M2. "Use my budget, food and distance from last time" jumps past the times question, so the person is saved as free at any time
Steps: tick "Remember my budget…" and save once. Open another plan on the same phone, tap Add mine, tap the button on the first screen.
Happens: the form goes to "Question 2 of 4: Per person, I'd rather keep it to" and the progress shows step 2. Next, Next, Save my answers saves with no times. The saved card never mentions times, and an empty times answer means "any time works".
Should: the times question still gets asked. Fill the three answers and stay on step 1, or end on "I'm free" before saving. Otherwise "I'm free" is silently set to any time, and the group's time can be one the person can't do.
File: `web/src/MemberForm.tsx`, the button's `setStep(1)` in the `last && step === 0` block (about line 125).

## MINOR

### m1. A plan for only "Today" can be made when no usable hour is left, and it is dead from the start
Steps: at 11:30 PM Berkeley time (`page.clock` at 2026-11-29T07:30Z), open #/new, deselect all days, tap Today, enter a title and name, Make the link. At 8:30 PM the form offers only "9 PM", which can never make a 2-hour block.
Happens: the plan is made. Alex's own form says "All of this plan's times have passed. Tap Skip, or ask Alex to start a new plan." Nothing was said on Start, and the link that goes to the group is useless.
Should: disable or label the Today chip when no `from..to` block of the chosen length is left, or warn in the bar ("Nothing left today").
File: `web/src/Create.tsx:15-20` (only the default pick is handled) and `Create.tsx:38`.

### m2. Focus is lost after "Lock this place…" and after "Wait for votes"
Steps: keyboard or screen reader, activate "Lock this place…" on a place.
Happens: the button is replaced by the confirm. `document.activeElement` is `body` (Preact's `autoFocus` isn't applied to inserted nodes), so Tab starts at the top of the page. "Wait for votes" has the same problem: focus doesn't return to the Lock button.
Should: focus the "Wait for votes" button on open, and put focus back on "Lock this place…" on close.
File: `web/src/Plan.tsx`, the `autoFocus` button in the lock confirm (about line 600) and the `setConfirmLock` calls.

### m3. A late one-hour answer removes the group's shared time, visibly to everyone
Steps: sample group of 4, three answered with 2-hour overlaps, places shown. A fourth person answers with one hour only; the organiser answers again or edits, taps Update places, and the clock passes the hour.
Happens: the window line changes from "Sat, Nov 28 · 8:00 PM–10:00 PM" to "Pick a time in the chat." with the notice "The places changed. Please vote on the new list." The group sees the time vanish at the same moment as the places change.
Should: probably fine and inherent. Noted as the one place a late narrow answer shows up in group-visible output, and About does not list it under "What Defuse can't hide".

### m4. Two skip buttons on the times screen
Step 0 has "Skip times" or "Next question" above 36 hour chips and "Skip" or "Next" below them. Intentional for the long list but the pair differs in wording ("Next question" vs "Next"). `MemberForm.tsx` step 0.

## Not covered
404.html forwarding, the live backend, the keyboard-only pass beyond Enter/Back/Tab on the answer steps, the "Most votes in the group." final text (the code is clear, but my test voters were vote-only so locks read "Locked by Alex."), and a second device.
