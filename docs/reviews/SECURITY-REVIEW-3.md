# Security and privacy review 3

Scope: what changed on `finish` after `3d0579c`, in `src/`, `convex/` and `web/src/`, up to `69fcf87`. Three commits (`70b4c1b`, `65682cd`, `69fcf87`) landed during the review; they only change wording, so they are included. Problems already listed in `SECURITY-REVIEW.md` and `SECURITY-REVIEW-2.md` are not repeated here.

How I checked:
- `npx vitest run`: 92/92 pass.
- Probes P1-P7 are a throwaway script outside the repo. It runs `src/core/service.ts` against the in-memory store, with the clock set to 12:10 PM Pacific.
- P3 (prices) ran 400 seeded publishes for each budget band.

Summary: 2 MAJOR, 5 MINOR. Both MAJORs use the same move: anyone with the group link can make throwaway member keys. Each one can save an answer, vote, and delete itself again, and only the organiser's answered count shows it, and only briefly. The hourly publish, the preview page, the settings check, the `$25` band and the web storage changes hold up (see "Checked, no finding").

## MAJOR

**M1. One throwaway answer meets the two-change rule, so an update can show one real person's change on its own.**
- **Where:**
  - `src/core/service.ts:221`: any non-empty save marks a change, including from a brand-new key.
  - `:271-279`: the count is checked only when the organiser taps.
  - `:285-291`: `publishScheduled` doesn't check it again.
- **Attack (P2).**
  1. Group of 5. Drew says in the chat that he has finally added his answers (`budget: 10`).
  2. Someone with the group link saves a throwaway answer with `walk_min: 25`. That filters nothing, since no listed place is more than 12 minutes away. Then they delete it.
  3. The organiser now sees "new answers" and `can_update: true`, and taps Update places, as the page invites them to.
  4. At the hour, the list loses the $13 place, gains a $10 one, and the price labels disappear.
  5. The only real change was Drew's, so the group can read his cap.
- **Who can do this.** The organiser can do it alone, because they hold the group link too. That defeats PRIVACY row 3, row 4 ("Updates need two people's answers…"), and the About text "only after at least two people's answers have changed".
- **Timing doesn't help.** Publishing on the hour doesn't change this: the diff, not the timing, is what points at Drew.
- **Smallest fix.**
  1. At each publish, store the hashes of the people whose non-empty answers went into it (`basis`).
  2. Count a change toward `MIN_CHANGES_TO_UPDATE` only when its hash is in `basis`, whether it was edited or deleted. New answers still go into the update, but they don't count toward the two.
  3. Check the count again in `publishScheduled`.
- **Cost of the fix.** A lone late answer then waits until two earlier answerers change. The late-answer notice already tells people their answer waits.
- **If this isn't fixed,** PRIVACY row 3 and About must say that someone with the group link can get around the rule.

**M2. Anyone with the group link can turn `leading` into the vote counts, and watch each new vote arrive.**
- **Where:**
  - `src/core/service.ts:119-123` (`leadingOf`) and `:143`.
  - `vote` (`:235-245`) accepts any key that has an answer, even an empty one.
  - `deleteEntry` (`:225-233`) removes the vote and the answer without a trace.
- **Attack (P1).** Group of 6. The real votes are 2, 1, 0 and 0 across the four places.
  1. For each place, the attacker adds throwaway votes until `leading` names it. It took 0, 2, 3 and 3 votes. That gives each place's count relative to the leader: 0, −1, −2 and −2.
  2. Counts can't be negative, and there can't be more voters than the group size. Here that fixes the counts at 2, 1, 0, 0: 3 of 6 have voted.
  3. The attacker deletes the throwaway keys. The probe left 5 answers and 3 votes, exactly as before.
- **Live variant.** The group view is a live subscription. If the throwaway votes leave a tie, `leading` is null, and the next real vote immediately names the place that person picked. Matched with "voted!" in the chat, that shows who voted for what and who still hasn't.
- **Claims this breaks.** "Vote counts: the organiser only" (PRIVACY table) and About "Which place leads, no counts".
- **Smallest fix.**
  1. Work out `leading` from a snapshot that the existing hourly job refreshes, instead of live votes. Probing then takes an hour per step, and single votes can't be timed.
  2. Optionally, count only votes from keys in the M1 `basis`.
  3. Either way, PRIVACY should say that someone with the link can estimate the counts.

## MINOR

**m1. Hiding price labels doesn't hide the budget band in groups of 4 or more, and the rule adds a signal of its own.**
- **Where:** `src/core/engine.ts:124-125`, `src/core/venues.ts:85-98`.
- **The labels are a signal.** The list has no labels exactly when the food places fall in one tier. In P3 with 400 seeds per band:

  | Lowest band | No labels |
  |---|---|
  | $10 | 100% |
  | $15 | 41% |
  | $25 | 23% |
  | Any price | 22% |

  So any label on the page proves the lowest band isn't $10.
- **The names give the prices anyway.** `data/venues.json` ships in the site bundle, which imports `service.ts` for sample mode, so every place name maps to a price.
  - An $11 place rules out $10.
  - A $16-18 place rules out $15.
  - A place with no listed price means nobody set a cap.

  Under a $10 band, those happened in 0%, 0% and 0% of runs. Under no cap, in 84%, 42% and 25%. Members can read the pooled band to within one step.
- **Two small bugs.**
  - The tier set is computed before the leak check drops options (`:124` vs `:129`). If the `$$` place is dropped, an all-`$` list keeps its labels.
  - "Price not listed" counts as a second tier.
- **Fix.**
  1. In groups of 4 or more, always show tiers (drop `tiers.size >= 2`), so labels carry no more than the names already do.
  2. Correct PRIVACY row 11: the names and the public list reveal price levels, and the pooled band can be inferred. It points at no one, but it narrows rows 2-3 elimination in a group of 4.

**m2. The change notice and `by_majority` leak small vote facts.**
- **Where:** `src/core/service.ts:142`, `:144`, `:302`.
- **The notice (P5).** "Votes were reset" appears when at least one vote was cast. With `leading` null, that tells a non-voter that exactly one vote, or a tie, existed.
- **`by_majority` (P6).**
  - It is worked out live from the plan's size, so after the lock it tells the group that more than half the planned size voted for the place.
  - It also flips from "Most votes in the group." to "Locked by Alex." when one of those voters deletes their answers after the lock.
- **Fix.** Freeze `by_majority` in `final` at lock time. Say "The places changed. Please vote again." whether or not votes existed.

**m3. A scheduled publish that fails or runs early blocks updates for the rest of the plan.**
- **Where:**
  - `src/core/service.ts:287`: it returns `false` if `updateAt > now`, without rescheduling.
  - `:270`: any `updateAt` short-circuits, even one in the past.
- **P7.** With the job 1 ms early, `publishScheduled` returned `false`. Two hours later, `update_at` was still set, `can_update` was false, and every Update tap returned the old hour. The organiser page shows "Update set for 1:00 PM" for the rest of the plan.
- **What triggers it.** A function that throws for a reason that won't go away (not a temporary error) has the same effect. Late answers then never reach the list, allergies included.
- **Fix.** In `showOptions`, treat `updateAt <= now` as stale: clear it and schedule again. In the `publishScheduled` wrapper, schedule again when it ran early.

**m4. A web update can land seconds after someone's save.**
- **Where:** `src/core/service.ts:276`: `nextFullHour(s.now())`. A tap at 12:59:50 publishes at 1:00.
- **Effect.** Someone who saves at 12:59 and says so in the chat lines up with the change. The agent waits for the first full hour at least 10 minutes away (`src/agent/agent.ts:77`), but the web doesn't.
- **Fix.** Use `nextFullHour(s.now() + 10 * 60 * 1000)`, as the agent does.

**m5. Remembered answers outlive what the page tells people to do on a shared device.**
- **Where:** `web/src/device.ts:43-60`, `web/src/MemberForm.tsx:47-49`, `:75`, `web/src/Plan.tsx:127-135`, `web/src/About.tsx:35`.
- **Problems.**
  - About tells people on a shared computer to "delete your answers or clear the site's data". "Delete my answers" leaves `defuse.lastAnswers` in place: spending, food, diet (which can include halal or kosher) and distance.
  - Only "Forget this plan" or clearing site data removes it, and it never expires.
  - The tick carries over: the next person on that phone gets "Keep my…" already ticked (now labelled "Ticked because you kept them last time"). Unless they untick it, their answers replace the stored ones.
- **Fix.**
  1. Call `rememberAnswers(null)` in the member's delete handler, or change About to point at "Forget this plan".
  2. Store a `savedAt` and ignore entries older than 30 days.

## Checked, no finding

- **Who can publish or cancel.**
  - `publishScheduled` is an internal mutation that only the scheduler can call.
  - `immediate` isn't in the public `showOptions` validator (`convex/plans.ts:41-49`) or in `/api/plans/show`, so a browser or API caller can't skip the hour.
  - Repeated taps schedule once: `scheduled` is set only by the call that set `updateAt`, and concurrent calls are serialised.
  - `lockPlan` and `deletePlan` cancel a pending update, as they should. Only the organiser can call them.
  - The group view carries no `update_at`, `can_update` or `voted`.
  - The sample's 20-second timer runs only in that browser.
- **The notice** names nobody, and only appears for someone who saw an earlier round on this device.
- **Preview page** (`convex/http.ts:68-80`, `src/core/preview.ts`).
  - The key must match `KEY_RE` before any lookup; anything else gets a 404.
  - The title is escaped in every attribute and text position. P4 tried `"><script>…&'` and it came out inert.
  - The redirect target is built only from the site URL and the checked key, and is `<`-escaped inside the script.
  - Headers: no-referrer, noindex, `private, max-age=300`.
  - It returns only the title and the days, which the group view already returns.
  - Guessing keys is still 128-bit.
  - The page writes nothing on the server, so link-preview fetchers can't add answers or votes, and loading `#/g/` creates nothing until a person taps.
  - The group key in the request logs is documented in row 13b.
- **`validateSettings(raw, now)`** works in Pacific dates and allows −1 to +6 days. The last allowed day ends before `createdAt + 7 days` at any creation time. −1 only tolerates browsers in time zones behind Pacific.
- **`Budget` 25** is checked by `validateEntry` and is just one more band. Old 20 and 30 answers still parse.
- **`web/src/util.ts`.** `shareLink` only rewrites a backend URL to its site-domain form, and falls back to the `#/g/` link otherwise. Neither form can carry a member or organiser key.
- **Seen-round** storage holds only a round number.
- **Organiser vote counts** load only with the organiser key.

## PRIVACY.md and About text to fix

- **Table "Vote counts"** and About "Which place leads, no counts": someone with the link can estimate the counts and see new votes as they arrive (M2).
- **Row 3, row 4,** About "Late answers", and the organiser hints at `Plan.tsx:270` and `:319` ("so no one person's answers stand out"): throwaway answers get around the two-change rule (M1).
- **Row 11:** see m1.
- **Row 13c:** "Delete my answers" doesn't clear remembered answers, and they don't expire (m5).
- **`shareMessage`** (`web/src/util.ts:15-17`) promises "the group doesn't see your answers" before anyone has read the group-of-two or group-of-three warnings. That is literally true, but it is the strongest claim people see, and rows 1-2 qualify it. Consider "answer privately" instead.
