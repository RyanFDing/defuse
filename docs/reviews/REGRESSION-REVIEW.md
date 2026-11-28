# Regression review of today's fixes

Scope: `git diff 48e8325 HEAD -- src convex web/src scripts test` on branch `finish` (HEAD at review time, 2026-11-28 ~15:30 PST).
I looked for bugs these fixes introduced, not for older issues.

Baseline checks: `npm test` (99/99 pass), `npm run typecheck` (clean), `BASE_PATH=/defuse PUBLIC_CONVEX_URL= npm run build:site` (ok),
`node scripts/e2e.mjs` against the build (all ok, no console errors). Nothing below is caught by these.

For before/after comparisons I built `48e8325` from `git archive` into the scratchpad and served it on another port. All probes are in
`/tmp/claude-0/-home-user-defuse/66c60d82-ee00-5a23-ad19-b22daf2f35c3/scratchpad/regress/`. They run Playwright at 390x844 with timezone
America/Los_Angeles, plus vitest/convex-test runs outside the repo.

No BLOCKERs found. Five MAJORs, six MINORs.

---

## MAJOR

### M1. Sample mode breaks completely when site storage is blocked (`fresh()` wipes the in-memory store)
`web/src/backend.ts:101` (with `loadTables`, `:77-85`)

`fresh()` runs `Object.assign(t, loadTables())` before every call. If `localStorage` throws or holds nothing, `loadTables()` returns empty
tables, so every call first wipes the tables in memory. The old code was built to keep working here (`save()`'s own comment: "the sample
still works until the tab closes"). With `PUBLIC_CONVEX_URL` empty, the sample backend is the only backend, so this breaks plan creation too.

- Scenario: a browser with site data blocked, so `window.localStorage` access throws SecurityError.
  - Open `#/sample`. The group view shows no places, because the seeded plan is wiped by the first `watchGroup`.
  - Or make a plan at `#/new`. It goes to `#/g/<key>`, which shows "We can't find this plan from here".
- Verified with `regress/blocked-storage.mjs` and `regress/blocked-create.mjs`.
  - New build: sample "places: 0"; after create, "We can't find this plan from here".
  - Old build (48e8325): sample shows places; create opens the organiser view; saving an answer shows "1 of 4 answered".
- Smallest fix: re-read only when there is a stored copy. Have `loadTables` return `null` when there's nothing to read or the read throws,
  and do `const x = loadTables(); if (x) Object.assign(t, x);` in `fresh` and in the `storage` listener. Keep the empty default only for
  the first load at `:88`.

### M2. People who only voted, or saved with every question skipped, can no longer delete their answers/vote or "Forget this plan"
`web/src/Plan.tsx:99` (vote-only stays on the intro), `:168-182` (new `blank()` card), intro `:237-261`

- The 1500-review M2 / QA m2 fix keeps vote-only people on the intro card.
- The 0700 M1 fix gives skip-everything savers a new "Any time and place works for you" card.
- Neither card has "Delete my answers" or "On a shared phone or computer? → Forget this plan on this phone". The only way out is "Add mine":
  save something non-blank, then delete.
- Before, both groups landed on the normal saved card, which had both controls.

This makes several promises false:
- The intro's own text: "You can delete your answers any time."
- docs/PRIVACY.md row 8: "the saved-answers card has 'Forget this plan on this phone', which also clears the place this phone voted for".
- Row 12: "A person can delete their own answers and votes".

On a shared phone the next user inherits the key and the highlighted vote.

- Scenario: open `#/g/SAMPLE-group-000000001` as a new visitor and tap Vote, then reload. Or skip all 4 questions, save, then vote.
- Verified with `regress/delete-controls.mjs`.
  - New build: vote-only shows `{"heading":"Add your times…","deleteBtn":0,"forget":0}`; skip-all shows
    `{"heading":"Any time and place works for you","deleteBtn":0,"forget":0}`.
  - Old build: both show `"Your answers are saved","deleteBtn":1,"forget":1`.
- Smallest fix: put the existing delete-confirm block and the "On a shared phone…" `<details>` in the blank card. In the intro, when
  `entry?.vote_only`, add a quiet "Remove my vote" button that calls `del`, plus the same `<details>`.

### M3. On a past plan (`over`) nobody can delete their own answers or forget the plan on this phone
`web/src/Plan.tsx:74` (`{over ? null : showMember && <MemberPanel …/>}`)

When every plan day is before today, MemberPanel is not rendered at all. That holds even when `view.status === "final"`. The plan and every
answer stay on the server until 7 days after creation, which can be up to about 6 more days. In that time a member has no "Delete my
answers" and no "Forget this plan on this phone". Only the organiser keeps a delete (the whole plan). This contradicts the intro's "You can
delete your answers any time" and PRIVACY rows 8 and 12, the same as M2.

- Scenario: a plan for Nov 28–30 where a member saved answers. On Dec 2 the member opens the link (group or private). They see "This plan's
  days have passed" and no way to remove their answers.
- Verified with `regress/final-over.mjs` (clock moved +4 days): "delete-my-answers: 0 forget: 0". The page shows only the over card and the
  organiser's "Delete this plan now".
- Smallest fix: when `over`, render a minimal card for a member who has an entry, with the same delete confirm and forget `<details>`.
  Hiding only the form/intro is enough.

### M4. The `MAX_ENTRIES_PER_PLAN` cap lets anyone with the group link read the exact answered count, unseen by the organiser and repeatably
`src/core/service.ts:231` (cap), `:233` (vote-only rows accepted in any status)

Someone with the group link can call `saveEntry({entry:{}, voteOnly:true})` with fresh keys until "This plan is full". 200 minus their
number of successful saves is exactly the number of rows, which before voting opens is the number of answers. They then `deleteEntry` each
key. That is not counted as a change, because the rows are empty.

- The probe rows are vote-only, so the organiser's `answered` count never moves and `new_answers` stays false. The organiser can't see the
  probe happen.
- Repeating it hourly shows when each new answer arrives.
- While the plan is full, real people's saves are refused.

What the docs say:
- docs/PRIVACY.md row 6 says a stranger "cannot read anyone's answers or the answered count", and that someone who fills the plan learns
  only "roughly how many".
- Row 15 still says "There is no cap on answers, because any cap would let the group link count answers by filling it (SECURITY-REVIEW M1)".
- So today's cap reopens that earlier finding, and both docs rows are now untrue.

- Verified with `regress/cap-probe.test.ts` (convex-test, run outside the repo with its own vitest config). It passes:
  - The first probe learns exactly 3, with organiser `answered` 3 during the probe and a real save blocked.
  - After one more real answer, a second probe learns exactly 4.
  - Organiser `new_answers` stays false.
- Smallest fix: any cap leaks a count, so the honest minimum is to correct PRIVACY rows 6 and 15: "exactly", "repeatable", "invisible to
  the organiser", "blocks real answers while full". Separately, refuse `voteOnly` unless `p.status === "voting"`. Vote-only rows have no
  use before then, and the rule makes a probe during collecting show up in the organiser's answered count.

### M5. The sample run dead-ends for anyone who opens it again 2–7 days after first seeing it: "Lock it" is refused
`src/core/service.ts:339` (new `planIsOver` check in `lockPlan`), `web/src/sample.ts:26` (seed kept while the plan lives), and the false
comment at `web/src/Plan.tsx:50` ("the sample's day is always ahead")

`seedSample` returns early while the seeded plan exists, and that plan lives 7 days. Its one day is `isoDay(1)` at seed time. Once that day
has passed, Sample → "Alex as organiser" → Lock → "Lock it" gives "This plan's days have passed, so nothing can be locked now. Start a new
plan with new days.", so the demo can't be finished. Opening the sample's group link without `as` (`#/g/SAMPLE-group-000000001`) shows the
"days have passed" card instead of the answer form.

- Verified with `regress/sample-later.mjs`: seed the sample, then reopen in the same browser with the clock +3 days.
  - New build: the error notice above, and no final card.
  - Old build: locks and shows "The plan".
- Smallest fix: in `seedSample`, reseed when the stored sample is over:
  `const v = await svc.groupView(…); if (v && !planIsOver(v.days, s.now())) return;`. The `deletePlan` and re-create already follow.

---

## MINOR

### m1. Enter in "Something else" still saves at once for anyone editing a saved answer
`web/src/MemberForm.tsx:174,178` with the check at `:82`

The QA-PASS-2 M1 check depends on `submitter.dataset.save`. When editing (`p.initial` set), the only submit button before the last step is
"Save now" (`data-save="1"`); "Next" is `type="button"`. So implicit submission from the text field fires "Save now", passes the check, and
saves, skipping the walk step. It does work for new people.
- Verified with `regress/delete-controls.mjs` part C. An editor on step 3 presses Enter, the form closes and "Your answers are saved" shows.
  A new person goes to "Question 4 of 4".
- Fix: add an `onKeyDown` on the text input that does `if (e.key === "Enter") { e.preventDefault(); go(step + 1); }`. Or put a hidden
  `type="submit"` button with no `data-save` first in the form.

### m2. A form draft reopens the form on a locked plan; saving fails and the draft is already gone
`web/src/Plan.tsx:87,99`, `web/src/MemberForm.tsx:86`

If a member with a saved (non-blank) answer opened Edit, a draft exists. After the organiser locks and the member reloads, mode starts at
"form", and `myEntry` doesn't switch to "saved" because `hasDraft` is true. The final-state guard at `:158` only covers `!entry || blank`, so
the full form shows under the final card. "Save my answers" fails with "Sam has locked the plan.", and `writeDraft(null)` has already run
before the save. Cancel gets them out.
- Verified with `regress/final-over.mjs`: form shown 1, saved card 0, and the notice "Sam has locked the plan."
- Fix: start in "form" from a draft only when `view.status !== "final"`, and clear the draft when status is final. Also call
  `writeDraft(null)` only after `onSave` succeeds.

### m3. The group-chat agent can never finish a plan whose vote closes after its last day: `lockPlan` throws on every tick
`src/core/service.ts:339`, called from `src/agent/agent.ts:503` and `:561`

The agent's vote window is up to 24 h (`closeTime`). For a one-day plan with no shared time, `voteClosesAt` lands the next day. `finish` then
throws "days have passed" on every tick, the plan stays "voting", and the group never gets the plan it was told to expect.
- Verified with `regress/agent-over.test.ts`:
  - A plan for Tue Dec 1, posted at noon with no shared time, gets `voteClosesAt` 2026-12-02T21:00Z.
  - After 30 h both the DB and the agent still show "voting", and 6 `error:This plan's days have passed…` entries have been logged.
- Fix: in `closeTime`, cap the close at the end of the plan's last day. Or in `finish`, catch the over case, set the agent plan's status,
  and post a short "this plan's days have passed" message.

### m4. A locked plan can still freeze a time that has already passed (0700 B1 only partly fixed)
`src/core/service.ts:346`

`sharedWindow(…, now)` runs only when publishing. `lockPlan` copies `p.published.window` unchanged, so a window published in the morning and
locked in the evening of the same day shows a past time, and "Add to calendar" stays because `planIsOver` is false.
- Concrete case: places published Thu 09:00 with window Thu 10–12, locked Thu 15:00. The final card shows Thu 10 AM–12 PM.
- This was argued from code and not run in a browser. It already happened before today; listing it because B1 was marked fixed.
- Fix: at lock, if `pacificToUtc(window.day, window.start) <= now`, store `window: null`, so the page says "Pick a time in the chat".

### m5. Time passing alone now resets votes on an update
`src/core/service.ts:312,315`

Because the window now depends on `now`, an update whose answers would give the same places and the same (now past) time gets a different
window. `samePlaces` then returns false, so the round goes up and all votes are cleared ("The places changed. Votes start again.") even
though no place changed. This was argued from code. It's arguably the right outcome when the old time has passed, but the voters get no
reason for it.

### m6. Docs out of date after today's constants changed
- docs/PRIVACY.md row 12 says the purge deletes "in batches of 50"; `PURGE_BATCH` is now 10 (`src/core/service.ts:360`).
- Row 15's "There is no cap on answers" is covered under M4.
- Not a code bug, but both are privacy-doc claims that are no longer true.

---

### Checked and found fine
- Real Convex vs convex-test:
  - The `voteOnly: v.optional(v.boolean())` arg and schema field accept the `false` that `saveEntry` patches and inserts.
  - `myEntry`'s extra `vote_only` field has no return validator to fail.
  - `validateEntry` drops `vote_only` when the agent merges `myEntry` back in (`src/agent/agent.ts:331`).
  - Older rows without `voteOnly` count as answers.
- `by_majority`:
  - Only votes in the current round from non-vote-only rows count.
  - A vote-only voter who later answers is counted.
  - A real answer can't regain the vote-only mark.
- `markChanged`, `showOptions` and `answered` use `answers()` the same way.
- `sharedWindow(…, now)` and MemberForm `hoursOf` agree: both start after the current Pacific hour. `isoDay` is Pacific-correct across DST.
- Cross-tab sample edits through the `storage` listener behave as intended when storage works.
- With `PURGE_BATCH` 10 and a 200-row cap, a purge run touches at most about 4,000 rows, within Convex limits.
