# Security and privacy review 4

Scope: `finish` at `ae28e6a`, with extra attention to what changed since `48e8325`:
- `sharedWindow(entries, plan, now)` in `src/core/pool.ts`
- the client-supplied `voteOnly` flag on `saveEntry`
- `finalMessage` in `web/src/util.ts`

Findings already in `SECURITY-REVIEW.md`, `-2` and `-3` are not repeated. The ones still open are listed at the end.

**How I checked**
- `npm test`: 95 of 95 pass.
- Probes P1-P6 are throwaway convex-test files in the session scratchpad, not in the repo. They import the real `convex/` functions and run with the clock at 2026-11-30 10:00 Berkeley time, the same as `test/backend.test.ts`.
- I could not open the live deployment or docs.convex.dev from this session (the network blocks both). So the last step of B1 relies on Convex's published per-transaction limits, and on the 8,192-element array limit stated in the installed package at `node_modules/convex/src/values/validator.ts:326`. convex-test does not enforce either limit.

**Summary:** 1 BLOCKER, 1 MAJOR, 4 MINOR.
- **The BLOCKER:** anyone with one group link can stop deletion for the whole deployment.
- **The MAJOR:** the new `voteOnly` flag lets a real answer stay out of the organiser's count. That makes the known throwaway-answer attack on the two-change rule invisible.

## BLOCKER

**B1. One group link can make a plan impossible to delete and stop the hourly purge for every plan.**

**Where**
- `src/core/service.ts:219`: no limit on answers per plan, and no rate limit.
- `:328-332`: `removePlan` reads and deletes every vote and every answer in one transaction.
- `:342-345`: `purgeExpired` handles 50 plans in one transaction.
- `convex/store.ts:147`, `:151`, `:156`: `collect()` on every entry and every vote; the purge takes plans oldest-expiry first.
- `src/core/service.ts:299-305`: `publishedFrom` holds one hash per non-empty answer.
- `:129`: `groupViewOf` reads every vote, then never uses the result.

**Attack**
1. Someone with the group link scripts `saveEntry` calls with fresh member keys. Each answer can be about 2 KB: 30 avoid words of 40 characters, plus a 500-character `note`. P3 stored 9,000 such answers in one plan without any error. The plan document's `publishedFrom` then held 9,000 hashes and grew to about 605 KB.
2. Convex limits each transaction. The array limit (8,192 elements) is stated in the installed package. The read and write limits are Convex's published figures, which I could not open from here: about 16 MiB read and 16,000 documents written. Past those limits, four things break:
   - **No showing or updating.** Once more than 8,192 answers are non-empty, any showing or update must write `publishedFrom` with more than 8,192 elements, and Convex refuses it.
   - **No organiser page.** `organiserView` reads every answer, so it fails. That is about 8,000 answers of 2 KB, or 16 MiB.
   - **No deleting the plan.** The organiser's `deletePlan` fails for the same reason.
   - **No purge, for any plan.** The hourly `purgeExpired` fails for any batch that contains this plan. The plan never leaves the front of the `by_expires` index, and the job reschedules itself only after a run succeeds. So every hourly run fails from then on, and **no plan in the deployment is ever deleted again**.
3. Every read hides expired plans, so nobody notices. The answers simply stay stored.
4. More votes break more:
   - **Group page.** Each throwaway key can also vote. The group page's live query reads every vote (`:129`, unused), so with enough votes it fails for everyone.
   - **Deleting your own answers.** `deleteEntry` reads every vote in the plan (`:231`). Past the scan limit, people can't delete their own answers either.

**What this breaks**
- PRIVACY row 12.
- About: "Plans and every answer delete themselves 7 days after the plan was made."
- The footer: "Gone after 7 days."
- README: "plans and answers delete themselves after 7 days."

**Verified:** P3, run with N = 300 and with N = 9,000. All saves were accepted, the plan document held 9,000 hashes, and the answers averaged 1,978 bytes. Steps 2 to 4 are by reading against Convex's limits, not run on a live deployment.

**Smallest fix**
1. **Delete in bounded batches.**
   - `deletePlan` and the purge delete the plan row first, so every read stops at once.
   - A scheduled internal mutation then deletes up to 500 answers and votes per run, and schedules itself again until none are left.
   - The purge handles one plan per transaction, so a large plan can't block the others.
2. **Bound answers per plan,** for example at 100, which is more than eight times `MAX_SIZE` (12). Filling the cap to count real answers would take about 90 throwaway saves, and the organiser would see the count jump. Note this trade-off against SECURITY-REVIEW M1 in PRIVACY.md.
3. **Drop the unused vote read** in `groupViewOf`.

## MAJOR

**M1. `voteOnly` can keep a real answer out of the organiser's "answered" count, so a throwaway change can't be seen.**

**Where**
- `src/core/service.ts:220-221`. On insert, `voteOnly` is kept only when the answer is empty. On a patch, it is cleared only when the caller leaves the flag off.
- `:186`: `answered` skips `voteOnly` rows.
- `:264-269`: the first-showing rule counts every row, `voteOnly` included.
- `:112`: `markChanged` counts every row too.

**The two-call bypass.** Send `saveEntry({entry: {}, voteOnly: true})`, then `saveEntry({entry: {budget: 0}, voteOnly: true})` with the same key. The row now holds a real answer and is still `voteOnly: true`. The test "voteOnly is ignored on an entry with answers in it" (`test/backend.test.ts:82-85`) only tries the one-call version.

**Attack (P4).** A group of 5. Three people answer, and the places are shown.
1. Drew answers late with "Free".
2. Someone with the group link adds a hidden answer with the two calls above. It says `walk_min: 25`, which filters nothing.
3. The organiser sees "4 of 5 answered", exactly what one late answer looks like, and `can_update: true`.
4. The organiser taps Update. At the hour, the list goes from four places with `$` labels to two free places.
5. The only real change was Drew's, so the group reads his "free only".

This is the residual risk PRIVACY row 3 admits. Its one safeguard was "the organiser sees the answered count go up", and this attack removes that safeguard.

**Two related effects**
- **P1: a hidden answer that skews the plan.** A hidden `{budget: 0}` turned a group's places into free spots only while the organiser saw "3 answered".
- **P2: the counts disagree.**
  1. One real answer and two hidden empty rows: the organiser sees "1 of 5 answered".
  2. Show then returns `needsConfirm: 3`, so the page says "Only 3 answered".

**Verified:** P1, P2 and P4. The P4 output, before and after:
- Before: `Café Milano $ | Caffe Strada $ | Northside Cafe $ | McLaughlin Hall West Plaza Free`.
- Organiser: `answered 4 of 5 can_update true`.
- After `publishScheduled`: `McLaughlin Hall West Plaza Free | Memorial Glade Free`, round 2.

**What this breaks**
- PRIVACY row 3, and the table row "How many people have answered".
- About "Late answers".
- README ("so a change can't be pinned on one person").
- `launch/QA.md` #3.
- The organiser hint at `web/src/Plan.tsx:290`.

**Smallest fix**
1. At `service.ts:220-221`, store `voteOnly: isEmpty(entry) && !!a.voteOnly && (!existing || !!existing.voteOnly)` on every save. A non-empty answer then always counts as answered.
2. Use the same `!e.voteOnly` filter for the first-showing counts (`:268-269`) and in `markChanged`'s `<= size` check (`:112`).
3. Add the two-call case to the test.

## MINOR

**m1. Throwaway votes can make the final card say "Most votes in the group."**
- **Where:** `src/core/service.ts:324`. `by_majority` compares votes from any key with `settings.size`.
- **P5.** A group of 5:
  1. Three empty answers, and the places are shown.
  2. Three throwaway vote-only keys vote for place 3.
  3. The organiser sees "3 answered, 3 voted" and locks place 3.
  4. `by_majority: true`, so the group reads "Most votes in the group." No real member voted.
- **What it is.** This is about honesty, not a leak. Row 6 already says strangers can vote; this is the visible effect.
- **Fix:** count only votes from keys in `publishedFrom`, or say "Locked by {organiser}." whenever `voted` is more than the number answered.

**m2. The browser keeps the vote and the group key after "Delete my answers" and "Forget this plan".**
- **Where:** `web/src/Plan.tsx:452-453` and `:459-476`; `web/src/device.ts:31`.
- **What stays.** `defuse.vote.<groupKey>.<round>` (the place you voted for) and `defuse.seen.<groupKey>` stay in storage and never expire.
- **Effects.**
  - The keys carry the group key, so after "Forget this plan on this phone" the next person on a shared phone can still find the plan and see which place you picked.
  - After "Delete my answers", the server has removed the vote, but the page still shows "Your vote".
- **Fix:** `forget()` and the delete handler remove every `defuse.vote.<groupKey>.*` and `defuse.seen.<groupKey>` key.

**m3. README describes the old price-label rule.**
- **Where:** `README.md:47` says groups of 4 or more see `$`/`$$` "only when the food places span two tiers".
- **The code:** `src/core/engine.ts:124` always shows tiers in groups of 4 or more (the SECURITY-REVIEW-3 m1 fix).
- **Fix:** match the README to PRIVACY row 11.

**m4. The group page's live query reads the votes table without using it.**
- **Where:** `src/core/service.ts:129`.
- **Effect:** every vote re-runs every open group page's query. Besides the cost (B1), whether a client sees anything depends on whether Convex skips identical results, which I did not check. It is a needless dependency between someone's vote and everyone's page.
- **Fix:** remove the line (the same fix as B1 step 3).

## Answers to the six questions

**1. Can one person read another's data?**
- **Directly: no.** `myEntry` and `myStatus` find rows only by the hash of the caller's own key, and keys are checked against `KEY_RE` before any lookup.
  - `groupView` returns only the published plan. The SECURITY-REVIEW-3 M2 `leading` field is gone, and the change notice is one fixed text.
  - `organiserView` returns counts, never entries. Errors go out only as `UserError` text or a generic line.
  - The HTTP organiser API returns only organiser-page fields. `/p/` returns only the title and days.
- **Indirectly:**
  - M1 (one person's change isolated, without the organiser noticing).
  - The documented inference rows 1-3 and 17.
  - The still-open `counted` signal (SECURITY-REVIEW-2 m2).
- **The agent.** I found nothing new. It uses the same service functions, and its group text passes the leak check.

**2. Is every public endpoint checked, validated and bounded?**
- **Checked and validated:** yes.
  - Every argument is either a key checked by `hashKey`, an `entry` checked by `validateEntry` (bands, walk values, days and hours within the plan, 30 avoid words of 40 characters, a 500-character note), a `place` checked by `validateCustomVenue` (5 per plan), or `settings` checked by `validateSettings`.
  - `optionId` is checked against the published list.
  - `publishScheduled` and `purgeExpired` are internal.
  - The relay webhook needs a secret of 24 or more characters, compared in constant time.
- **Bounded:** no.
  - There is no limit on plans, answers per plan or votes per plan, and no rate limit (B1).
- **With only the group link, someone can:**
  - read the group view;
  - add any number of answers, now also hidden ones (M1);
  - vote any number of times (m1);
  - delete their own throwaway answers;
  - stop deletion for the whole deployment (B1).
- **They can't** read anyone's answers, the count or the votes.

**3. Does delete really delete?**
- **In the code, yes.**
  - `deleteEntry` removes the person's answer and votes.
  - `deletePlan` and the purge remove votes, answers and the plan; the plan holds the hand-added places.
  - A scheduled `publishScheduled` for a deleted plan finds nothing and does nothing.
  - The agent prunes its state 8 days after creation, or 1 day for cancelled plans, and "stop" scrubs the number from everything except `stopped`.
  - The Mac bridge purges hourly.
  - In the browser, `rememberAnswers(null)` runs on "Delete my answers", and remembered answers expire after 30 days.
- **But:** B1 can stop all deletion, and m2 leaves the vote and the group key on the phone.
- **Auto-expiry** covers `plans`, `entries` and `votes`. `agentState` has its own prune. Convex backups follow Convex's retention, as PRIVACY says.

**4. Is any secret or real personal data in the repo?** No.
- **Secrets.** I grepped the tree and all of `git log -p` for key patterns. The only hit is `CONVEX_DEPLOY_KEY` as a repo-secret reference in `.github/workflows/site.yml`.
- **Example data.** `example/private/*.json` and the sample use fictional people (Alex, Blake, Casey, Drew). `imessage/config.example.json` uses 555 numbers and `teammate@icloud.com`. The tests use 555 or `+1999…` numbers.
- **Public on purpose.** The deployment host name `calculating-dinosaur-33` appears in docs; it is public anyway, because the site calls it. The team's names are in the README credits.
- **Screenshot.** `evening-final.png` shows the fictional "Sam" plan.

**5. Does any user-facing text claim more than the code does?**
- "7 days" deletion (About, footer, README, DEMO): B1.
- "Only after at least two people's answers have changed" (About, README, `launch/QA.md` #3, the hint at `Plan.tsx:290`): M1. About also never mentions the throwaway caveat that PRIVACY row 3 states.
- README price tiers: m3.
- "Most votes in the group.": m1.
- `shareMessage` still says "the group doesn't see your answers" (SECURITY-REVIEW-3 note, unchanged).

**6. The recent changes**
- **`sharedWindow(..., now)`** (`pool.ts:103-117`): sound.
  - P6: at 10:00 it starts at 11:00. At 21:30 on day 1 it moves to day 2. After the last day it returns `null`, and the page says "Pick a time in the chat."
  - A missing time now has two possible causes (no shared time, or the time has passed), so it says less about anyone's free hours, not more.
  - An update caused only by the clock still needs two changes, and it adds noise rather than pointing at someone.
  - `now` comes from the server clock (`s.now()`), not from a client.
- **`voteOnly`:** see M1.
- **`finalMessage`** (`util.ts:20-22`): sound. It is built only from the title, the locked place name and the time label, which the group page already shows. The link is the group link (`shareLink`) and never a private key. The copy button appears only when a place and a time exist (`Plan.tsx:318`).

## Checked and sound

- **Keys.** 128-bit keys, stored only as hashes. Group, organiser and member keys can't stand in for each other (the existing tests pass).
- **Earlier fixes still in place:**
  - SECURITY-REVIEW-3 m2: one notice text, and `by_majority` frozen at lock.
  - m3: a stale `updateAt` is replaced.
  - m4: an update waits at least 10 minutes and lands on the full hour.
  - m5: remembered answers are cleared on delete and expire after 30 days; the "Remember" box is never pre-ticked.
  - `immediate` still can't be sent by a browser or the API.
- **`/p/` preview:** the key format is checked, the title is escaped, and the headers are unchanged.
- **The organiser HTTP API:** it accepts JSON only, and returns no answers and no hashes.

## Still open from earlier reviews (not re-ranked)

- **SECURITY-REVIEW-2 m2:** an update that leaves the places unchanged still moves `publishedAt` (`service.ts:301`), so `myStatus.counted` still tells anyone with a throwaway key that two or more people changed their answers.
- **SECURITY-REVIEW-2 m7 (rate limit):** neither `createPlan` nor `/api/plans` has authentication or a rate limit. Only the JSON-only check was added.
- **SECURITY-REVIEW-3 M1 residual:** a new throwaway answer still counts toward the two changes while the plan has no more answers than people. PRIVACY row 3 documents this; M1 above removes the organiser's only way of noticing it.
