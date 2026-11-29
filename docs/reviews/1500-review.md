FOR THE MAIN SESSION: read this and fix the BLOCKER and MAJOR findings.

# 1500 review: the tired judge and final QA

Relay slot 1500, 2026-11-28, started 15:05 PST. The last commit on `finish` (db60e2c, 13:52 PST) was 72 minutes old, so this is a review only. No other file was changed.

**What I ran:**
- `npm ci`, `tsc --noEmit` (clean), `vitest run` (99 passed).
- `BASE_PATH=/defuse npm run build:site`, then `scripts/e2e.mjs` against `serve:site` (50 `ok`, no console errors).
- My own Playwright walks at 390x844 with the `America/Los_Angeles` time zone:
  - an organiser who skips every question, then reloads;
  - a member who only votes, then the plan is locked;
  - the About page and the sim.
- The deck at 1280x800 and 390x844, slide by slide.
- A sonnet subagent checked every number and claim in the deck, DEMO, QA, README and SUMMARY against the repo. I re-checked its findings and dropped two of them:
  - "thumbs-up votes are unsupported" is wrong: tapbacks are read in `src/agent/transports/mac.ts:72-74`.
  - "no line about the check at the foot of the page" is wrong: the footer says "Before anything goes to the group, we check…".

**Overall:** the product holds up. There are no BLOCKERs. Two MAJOR state bugs sit in the answer card. A judge walking the flow would hit them, as would anyone who has nothing to plan around. The deck carries four stale numbers or names that a judge comparing the slides to the live sample would catch.

## BLOCKER

None.

## MAJOR

### M1. After a lock, people who voted or skipped everything are still asked to answer, and lose the work

- **Where:** `web/src/Plan.tsx:155` only hides the form when there is no entry (`view.status === "final" && !entry`). A vote-only or all-skip entry is `blank`, so the code falls through to the intro card at `:234-258`.
- **What a person sees:**
  1. After the organiser locks the plan, a member who only voted still gets "Add your times and anything to plan around · Add mine (about a minute)" under the final plan. The organiser sees "Now add your own" (e2e screen `final`).
  2. The member taps it and walks all four questions.
  3. On save they get "Sam has locked the plan." (`src/core/service.ts:222`), and what they entered is thrown away.
- **Reproduced:**
  1. The organiser and one member answer, and the organiser shows the places.
  2. A third browser votes without answering.
  3. The organiser locks.
  4. The voter reloads, and the intro card and form are there.
- **Smallest fix:** change `:155` to `if (view.status === "final" && (!entry || blank(entry)))`. Use different words for the organiser, who is told "Sam has locked the plan" about their own plan. For example, with `p.isOrganiser`, show nothing, or "The plan is locked." Add an e2e check that after a lock nobody sees "Add mine".

### M2. A saved "anything works" answer looks unsaved after a reload

- **Where:** `web/src/Plan.tsx:98` sets `mode = "saved"` only for a non-blank entry. This is the QA-PASS-2 m2 fix, so a page doesn't jump after a vote-only tap. It also catches people who deliberately skip all four questions and press Save.
- **What a person sees:**
  1. Right after saving, they get "Any time and place works for you · Saved."
  2. After a reload, or on any later visit, the card is back to "Add your times… / Now add your own · Add mine (about a minute)".
  3. Meanwhile the organiser count says they answered ("1 of 4 answered").
  4. A person with no limits, a common case, is told on every visit that they haven't answered. They will think the save failed.
- **Reproduced:** create a plan, then Add mine → Skip ×3 → Save → reload (screens `org-after-answer` vs `org-reload`).
- **Smallest fix:** tell "only voted" apart from "saved with nothing". The backend already marks vote-only entries (`voteOnly`, SECURITY-REVIEW-4). Show the "Any time and place works for you" card for a blank entry that is not `voteOnly`, and keep the intro card only for `voteOnly`. If `myEntry` does not return the flag, return it, since it is the person's own data. Add an e2e check: skip all, save, reload, and "Any time and place works for you" is still shown.

### M3. The deck's numbers are stale

`launch/deck/index.html` has two numbers that no longer match the repo:
- `:165` says "92 automated tests pass". `vitest run` reports 99, and README and SUMMARY already say 99.
- `:166` says "45 checks in a phone-size browser walk". The e2e prints 50 `ok` lines.

**Fix:** change 92 to 99 and 45 to 50. Check the speaker notes for the same numbers.

### M4. The deck's "late answer" slide doesn't match the live sample

- **Where:** `launch/deck/index.html:101-102` lists Café Milano, Sliver Pizzeria, **Memorial Glade**, then Café Milano, Sweetheart Café, **Memorial Glade**.
- **What the sample shows:** Gardner (Main) Stacks group study rooms is third, both before and after (the venue list grew to 30). The swap itself (Sliver to Sweetheart) is right.
- **What a judge sees:** a judge who opens the QR link right after slide 4 sees a different list.
- **Also stale:** slide 3's middle phone (`launch/deck/img/phone-12-group-places.png`) still shows Memorial Glade.
- **Fix:** put "Gardner Stacks study rooms" in both lists, and copy the current `docs/screens/phone-12-group-places.png` into `launch/deck/img/`. It is worth re-copying all the deck images from `docs/screens/`.

### M5. DEMO.md cues name buttons and text that don't exist

Five cues in `launch/DEMO.md` point at words that are not on screen:

| Where | The cue says | The screen actually says |
|---|---|---|
| `:20`, `:40` | Tap "They answer, then Alex taps Update places" | The button is "Skip ahead to the hour" (`web/src/Sample.tsx:75`), under "Later, Alex updates the places. The list changes at the next full hour." |
| `:21` | The green note reads "nothing on the page says why, or whose answer did it" | "The list changed on the hour. The page doesn't say why a place came or went. In a group this small, people can sometimes still guess." (`Sample.tsx:78`) |
| `:18` | "the line that says only Blake sees this" | "Nobody else in the group sees this" / "The rest of the group can't open these answers." (`Sample.tsx:60-62`) |
| `:37` | "Only Blake sees this" | Same as `:18` |

**Fix:** a presenter reading these cues on stage will search for a button that isn't there. Change each cue to the real text.

### M6. SUMMARY's venue count is stale

- **Where:** `docs/SUMMARY.md:22` says "Venues: 21 near campus".
- **What the repo has:** `data/venues.json` has 30 entries, 21 of them with a source link.
- **Fix:** "Venues: 30 near campus (21 with a source link); prices, hours and walk times are estimates."

## MINOR

- **m1. The sample narration reads like the organiser edits places by hand.**
  - Where: `web/src/Sample.tsx` card: "Later, Alex updates the places. The list changes at the next full hour."
  - What a person sees: a judge reads it as Alex curating the list.
  - Fix: something like "Later, more answers come in privately and Alex taps Update. The list changes at the next full hour." Keep it free of whose answer changed things.
- **m2. The README price rule is slightly too strong.**
  - Where: `README.md:49` says "groups of 3 or fewer see none".
  - What the code does: free places still show "Free" (`src/core/venues.ts:98`).
  - Fix: "see no price tiers (free places still say Free)".
- **m3. "$0 to run" leaves out the paid domain.**
  - Where: deck slide 10, `launch/QA.md:36`, `README.md:82`.
  - Fix: optionally add "(a custom domain is extra)".
- **m4. DEMO's "do not say any other app or company" conflicts with the deck.**
  - Where: `launch/DEMO.md:59` versus the deck and README, which name the Grok Bot hackathon as the origin.
  - This is not a competitor, so rule 9 isn't broken, but the presenter will be confused.
  - Fix: reword to "any competing app".
- **m5. The simulator images in the deck are cropped awkwardly.**
  - Where: slide 6 (`launch/deck/img/phone-09/10-*.png`) cuts off mid-sentence at the top ("what to plan around. It isn't connected to iMessage yet…").
  - Fix: re-shoot from the top of the thread card, or crop to it.
- **m6. Mid-animation screenshots.**
  - Where: e2e screenshots taken right after an action catch `.notice`/`.card.final` mid-fade (`final`, `sample-after-drew` and `member-intro` look washed out). The committed `docs/screens/` are fine.
  - Fix: if `scripts/screens.mjs` is re-run, wait about 600 ms before each shot, or emulate `reducedMotion: "reduce"`.
- **m7. VERDICT.md is stale (private).**
  - Where: `launch/VERDICT.md`.
  - It says "21 places, 9 without a source link, 14 price estimates". The data now has 30 places, 9 without a source and 16 price estimates.

## Checked and true

- **Leak-check red team:** 181 leaky and 109 clean messages; first-pass catch on unseen sets was 86%, 65% and 67% with 0 false alarms (`docs/AUDIT.md:83-86`).
- **Parity:** 300 random cases (`test/parity.test.ts:42`).
- **Expiry and purge:** plans expire after 7 days (`src/core/engine.ts:11`), and the hourly purge runs (`convex/crons.ts`).
- **Updates:**
  - The two-change rule holds (`service.ts:96`).
  - Updates land on the hour (`service.ts:289`).
  - Saving never changes the group view.
- **Keys:** 128-bit keys, stored only as SHA-256 hashes (`src/core/keys.ts`).
- **Privacy wording:**
  - "The site's operator can read answers" appears on the first screen and on About.
  - No claim says the live multi-phone flow or a real iMessage was tested.
- **No competitor is named** in public material.
- **Phone layout:**
  - No horizontal scroll on the deck at 390 or 1280.
  - No console or network errors on the site, deck, About or sim.

## Stopped at

2026-11-28 18:50 PST (relay slot 1500): review only, finished and pushed at 15:20 PST (dcb0c8b). No fixes made by this slot, by the relay rules. No subagents running.
