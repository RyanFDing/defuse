# QA pass 2: phone walk of every flow

Run 2026-11-28 11:15-12:05 PST on `finish` at `ae28e6a`. Scripts (not in the repo) are in the session scratchpad `.../scratchpad/qa/`. Sample-mode build served at `/defuse/`, 390x844, `America/Los_Angeles`, frozen clocks where noted. Live mode checked with a build pointed at `https://unreachable-test-1.convex.cloud` and convex hosts aborted. The real backend could not be exercised, so anything about Convex concurrency is unverified. `npm run e2e` passes (all ok, no console errors).

## BLOCKER

None found.

## MAJOR

### M1. Pressing Enter / Go in "Something else" saves the whole form and skips the walking-distance question
- **Where:** `web/src/MemberForm.tsx:102` (`<form onSubmit={submit}>`) with the single text input at `:139`. A form with one text field submits on Enter even with no submit button on that step; `submit` (`:74`) saves.
- **Steps:** open a plan as a member, Add mine, Skip to question 3, tap Vegan, type "mushrooms" in Something else, press Enter (the phone keyboard's Go/Return key).
- **What a person sees:** "Your answers are saved" at once. Question 4 (walk distance) was never shown, so their walk limit is silently "any distance". They did not choose that.
- **Smallest fix:** at the top of `submit`: `if (!lastStep) { go(step + 1); return; }` (an edit with "Save now" still saves via its own button, so only do this when `!ev.submitter`, or add `onKeyDown` on the input that calls `preventDefault()` and `go(step + 1)`).

### M2. A plan whose days have passed still looks alive, and lets you lock a time in the past
- **Where:** `src/core/pool.ts` shared window is fixed when places are shown; `web/src/Plan.tsx:526` shows `view.window_label` as is; `:481` `lock` has no check; calendar buttons at `:~505`.
- **Steps:** make a 3-person plan Sat, answer, show places. Open it with the clock at Thu Dec 3 (plans live 7 days, days go up to 6 ahead, so this is normal use). Or the same with the plan still collecting.
- **What a person sees:** header "Sat, Nov 28 – Mon, Nov 30" with no "over" hint; places headline "Sat, Nov 28 · 12:00 PM–2:00 PM", five days ago. Vote and Lock work; the final card offers "Add to calendar" for a past date. Members still get "Add mine" with an hour list that says "All of this plan's times have passed", and the organiser can still tap Show places. Nobody is told the plan is over or to start a new one.
- **Smallest fix:** in `PlanPage` compute `over = view.days.every(d => d < pacific(Date.now()).date)`; if `over` and not final, show a notice "This plan's days are over. Start a new one." with a "Plan the next one" link (reuse the link at `:503`), and hide Vote and Lock. Server side, make `lockPlan`/`showOptions` refuse when the window is in the past.

### M3. Sample mode loses answers when two tabs save at once, and each tab says "saved"
- **Where:** `web/src/backend.ts:88-97` (each tab loads the whole table once, then every save writes the whole blob back to `localStorage`; no re-read, no `storage` listener).
- **Steps:** one browser context, three pages open on the same 4-person plan, each fills the form with a different budget, click Save on all three together.
- **What a person sees:** all three pages say "Your answers are saved". Organiser count: "1 of 4 answered" (expected 3). Same loss happens with any two tabs of the sample site, for example the organiser's tab and a "member" tab.
- **Smallest fix:** in `sampleBackend`, `Object.assign(t, loadTables())` at the start of every backend call (before the service runs) and again in `save`; or listen to `storage` and reload `t`. Not verified for Convex, which should serialise mutations. If the sample site is only a demo, say so in `docs/DECISIONS.md`; otherwise fix it.

## MINOR

### m1. A 3-person (or 2-person) group where everyone has answered is told "Wait for more"
- **Where:** `web/src/Plan.tsx:366` and the `answered <= 3` rule at `src/core/service.ts:281`.
- **Steps:** 3-person plan, 3 answers, tap Show places. Screen: "Only 3 answered. With this few ... Wait for more, or show anyway." The count above reads "3 of 3 answered". Same for 2 of 2.
- **Fix:** when `confirmFew >= view.size`, say "Everyone answered. With a group this small the places can hint at what people said." and label the buttons "Show places" / "Not yet".

### m2. Voting without answering shifts the page 350px
- **Where:** `web/src/Plan.tsx:156-175` vs `:~296` (the big intro card is replaced by the small "Any time and place works for you" card, which sits above the places).
- **Steps:** a new member taps Vote. The Vote button moved from y=1093 to y=742 in the 844px viewport. A double tap lands the second tap on "Add mine" and opens the form (reproduced with `dblclick`).
- **Fix:** keep the intro card's height until the vote is done, or put the blank-saved card below the places when `view.status === "voting"`, or collapse it to one line.

### m3. A long unbroken plan name or first name scrolls the page sideways
- **Where:** `web/src/styles.css:36,68` (no `overflow-wrap`). 80 characters with no space in the plan name: page scroll width 722px at 390px viewport. Spaces wrap fine; a pasted URL as the name would trigger it.
- **Fix:** `h1, .planhead, .preview-line { overflow-wrap: anywhere; }`.

### m4. Plan-name check: false positives, no hint which word, and the message blames the wrong field
- **Where:** `src/core/engine.ts:78`; shown at `web/src/Create.tsx:105`.
- Blocked: "Budget lunch", "vegan lunch", "Dairy", "cheap eats", "10 dollar lunch", "Study group - $15 max"; also the first name "Halal" and "Sam $10" with text "the plan's name can't mention them". Passed: "Pizza", "Free food", first name "Pork" (inconsistent with "Halal").
- **Fix:** say which field ("The name you typed...") and quote the word that matched; decide whether "Pork" as a first name is acceptable.

### m5. Add a place: duplicates and unclear price error
- **Where:** `web/src/Plan.tsx:~405-425`, service `addPlace`. "Pizza Spot" added twice; both count toward the 5-place limit (check). Price "abc", "-5", "99999" and "12,50" all say only "Check the price." Name input accepted `<script>` text but it renders escaped (fine).
- **Fix:** reject a same-name place; say "Use a number like 12 (up to 100)".

### m6. Sticky "Make the link" bar covers the form at 200% text
- **Where:** `web/src/styles.css:198`. With `html{font-size:200%}` the bar takes about 130px of the viewport and sits over the name field while typing (see `zoom200-new.png`). No horizontal scroll at 200% on any screen.
- **Fix:** make `.actionbar` `position: static` when the viewport is short or the root font size is large (`@media (max-height: 600px)`), and drop the duplicate "Free. No account. Gone 7 days" line under it (it is repeated in the footer).

### m7. "Make the link" is disabled with no days, and gives no reason
- **Where:** `web/src/Create.tsx:111`. Only the grey summary says "No days yet".
- **Fix:** show "Pick at least one day" next to the button (`aria-live`).

### m8. Slow network leaves no way out
- **Where:** `web/src/Create.tsx:35-46`, `web/src/Plan.tsx:35`, `web/src/ui.tsx` Spinner.
- Live build, dead backend: Plan, claim links and Create show the "Still loading / Still making the link" notice at 8 s (0700-review M2 fix works), but it never ends: button stays on "Making the link…" and disabled at 22 s; no Cancel, no link home. Reloading loses the typed form.
- **Fix:** after about 30 s show "Try again" (reload) and "Back to start"; keep Create fields in `sessionStorage`.

### m9. Mid-form state is lost on reload, and the back button leaves the plan
- **Where:** `web/src/MemberForm.tsx` (steps are local state; `DeviceKeys.draft` in `device.ts:5` is never written). Reload on question 1 after picking an hour returns to the intro. Back after question 2 leaves the plan page.
- **Fix:** push a history entry per step (`history.pushState`) and/or keep a draft in `sessionStorage`.

### m10. Keyboard: 36 tab stops before Skip on question 1
- **Where:** `web/src/MemberForm.tsx:110-121`. Each hour is a chip button; with 3 days of 12 hours the tab order is 36 chips, then Skip, Cancel. Focus lands on the heading when the step changes (good), and labels read "Sat, Nov 28, 12:00 PM to 1:00 PM" with `aria-pressed` (good).
- **Fix:** add a "Skip this question" link before the chips, or make each day a `role="group"` with a roving tabindex.

### m11. No-shared-time and per-device vote memory
- No shared time: headline "Pick a time in the chat." with places listed; the organiser gets no hint that nobody overlaps (`Plan.tsx:526`). Add an organiser-only line.
- `defuse.vote.<key>.<round>` and `defuse.seen.<key>` (`Plan.tsx:~455`) are not removed by "Forget this plan on this phone" (`device.ts:forget`) or by "Delete my answers", so the next person on the phone is shown as having voted. Remove them in `forget`.
- Empty-state ("nothing fits") could not be reached in sample data: free campus spots always remain, so `view.empty` (`Plan.tsx:~381, 531`) is untested here.

## Checked and working
- 0700-review fixes, verified by running: B1 (clock at Sat 20:30 PST: "Today" not pre-selected, plan ends Sun 10-12 not Sat; at 23:30 same; member form hides past hours); M1 (vote only shows "Any time and place works for you", not "answers saved"; counts); M2 (8 s notices on plan, claim links and Create in the dead-backend build; see m8 for the missing exit); M3 (locked plan gives "Copy the plan for the group chat" with a message that carries place and time); m1 caption; m2 Show places button not primary under 3 answers; m3 hour hint; m4 Today uses Pacific. M4 (share link on `convex.site`) not testable here.
- Landing, About, sample run (all tabs; e2e), simulator, `#/g/short` and `#/bogus` ("That link doesn't look complete"), well-formed but unknown plan / `#/me/` / `#/o/` links ("We can't find this plan from here", sample build), page titles per route.
- Start a plan: empty fields use the browser's required message; blank spaces "Add what the plan is for."; days max 3 with swap; 2-, 3- and 4-person plans show the right small-group copy before and after answering; double-clicking Make the link created one plan; HTML and emoji in names are escaped.
- Member flow: intro, Not now ("You haven't added yours. You still can."), one question per screen, Skip/Next, Back, edit, delete with confirm, skip-all, remembered answers (e2e), late answer notice, vote, change vote (counts update, organiser-only), update places, lock with confirm (and "2 of 4 have voted" version), final card, calendar file (valid VCALENDAR with TZID and VTIMEZONE, correct times) and Google Calendar link, Plan the next one (prefills title, size, name for the organiser), newcomer final view.
- Evening plan with everyone skipping times shows tomorrow's window. 8 days later the plan is gone with a clear message.
- Add a place with an empty name is disabled; `<script>` name renders as text.
- Dark mode and 200% text on landing, new, organiser, member intro, voting, lock confirm, final, About, sample, sim: no horizontal scroll, readable contrast. Focus-visible outline exists (`styles.css:48`).
- No console errors on any run, including the dead-backend build (which is also silent: no uncaught promise).
