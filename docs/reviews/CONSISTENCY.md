ISSUES: 21

Done as worded. Checked 2026-11-28 05:20 PST. `npx vitest run`: 9 files, 82 tests passed at first run, 83 on the last run. `npm run typecheck`: clean. e2e (`scripts/e2e.mjs` on the `/defuse/` build): 45 `ok` lines plus "PASS: no console errors". Python audit commands reproduce what AUDIT.md says. README relative links and images all exist.

Caveat: while I worked, someone else changed `src/agent/agent.ts`, `src/agent/parse.ts`, `test/core.test.ts` and added `src/core/time.ts` (uncommitted). The extra test is the 82 to 83. If it lands, every "82 tests" below becomes 83. I edited nothing but this file.

Verified as correct (no issue): `MIN_CHANGES_TO_UPDATE = 2`, `markChanged`, `changedSince`, `PURGE_BATCH = 50` with immediate re-run when full, hourly cron, 7-day TTL, 5 custom places, `validateCustomVenue` address rule (food and price words refused), seeded `chooseOptions`, ClaimLink ("Only continue if they're yours"), `history.replaceState`, `no-referrer`, per-route titles, first showing needs 2 answers (3 if size > 3), `$` under 12 and `$$` under 20, bands 10/15/20/30/free/no limit, 10 PM to 8 AM, 10-minute update delay, 4-minute post delay, 40 calls per plan, red team 181 leaky / 109 clean with 86/65/67%, 300 parity cases. The sample matches DEMO.md and deck slide 4. I ran the real seed: Alex, Blake and Casey, then Drew "No pizza for me." plus Casey's 5-minute walk. Before: Café Milano, Sliver Pizzeria, Memorial Glade. After: Café Milano, Sweetheart Café, Memorial Glade. That is what slide 4 shows. The e2e step "Options updated." in the simulator passes. No public file says the agent works in iMessage today. No banned word is used as a claim.

## A. Wrong claim

| # | file:line | Says | True | Replacement |
|---|---|---|---|---|
| 1 | docs/PRIVACY.md:39 (row 18) | "the choice is deterministic (three cheapest food places and one free spot)" | Places are taken in a per-plan order seeded from the organiser key's hash (`venues.ts` `chooseOptions`, `computePublish`). Readers of the source cannot recompute it. | "the venue list ships with the site, but the order places are taken in is seeded from the organiser's key hash, so a reader of the source can't recompute which fitting places were left out without that hash." Status: "Partly protected: a place that fits is still never shown to be left out; a person who holds the organiser link could recompute it." |
| 2 | launch/deck/index.html:166 | "43 checks in a phone-size browser walk" | e2e prints 45 `ok` checks. | `<b>45</b><span>checks in a phone-size browser walk</span>` |
| 3 | docs/DECISIONS.md:10 | "`data/venues.json` keeps 7 of the 9 hackathon places plus 2 free campus spots" | 21 entries: the 9 original and 12 added with sources (VENUES-SOURCES.md, HANDOFF Progress "12 more venues"). | "`data/venues.json` keeps 7 of the 9 hackathon places, 2 free campus spots, and 12 places added on 2026-11-28 from search-result text (`data/VENUES-SOURCES.md`): 21 in all." |
| 4 | src/agent/words.ts:52 (`needMore`) | "I post once N have, so no one's answer can be guessed." | PRIVACY rows 1-3 say small groups can guess. This is stronger than SPEC-WEB section 8 allows. | "I post once ${need} have, so no single answer stands out." |
| 5 | src/agent/words.ts:32 (`lateFood`) | "...so a change can't be traced to one person." | With exactly two changes, either person can be suspected (PRIVACY row 3, I2). | "...I update the list in batches once two answers have changed, so a change is harder to pin on one person." |
| 6 | web/src/Plan.tsx:146 and :218; web/src/Sample.tsx:47, :49; web/src/Sim.tsx:158 | "Only you can see or change them"; "Only you see this."; "Only {name} sees this"; "Nobody else can open these answers."; "Only {name} sees this thread" | Not on SPEC-WEB section 8's list. The operator can read answers (stated on the same screens), and the private link opens them. Stronger than "nobody in the group". | Plan.tsx:146: "The group can't see them. You can see or change them from this phone or your private link." Plan.tsx:218: "Nobody in the group sees this. Every part is optional." Sample.tsx:47: "Nobody in the group sees this: only {name}'s phone shows it". Sample.tsx:49: "Below is {name}'s phone. The group can't open these answers." Sim.tsx:158: `The group can't see this thread`. DEMO.md rows that say to point at "Only Blake sees this" need the same change. |
| 7 | IMESSAGE.md:7, :9; HANDOFF.md:53 | The brief quotes and describes another company's product by name. | HANDOFF rule 9 and IMESSAGE.md's own text say never name another product. This repo is public (rule 7). | Remove the name. IMESSAGE.md:7: `> "also try to work on an imessage agent for defuse that you add to a group like a contact"`. Delete the description at IMESSAGE.md:9 and keep its behaviour list in our own words. Same fix in HANDOFF.md:53. |
| 8 | docs/SPEC-IMESSAGE.md:61 vs docs/IMESSAGE-SETUP.md:47 | SPEC: "500 per day". SETUP: "300 a day". | Code: default 40/500 (`agent.ts:312`, the relay path); Mac runner sets 40/300 (`imessage/mac/run.ts:33`). | SPEC:61: "Caps: 40 calls per plan, and 500 per day on the relay (300 per day on the Mac runner)". |
| 9 | docs/SPEC-IMESSAGE.md:33, :49 | Message table: "{generic reason}", "Vote with a number or a tapback", "Plan: {place}...", first private text "...added me to "{title}"". Transport "(`imessage/relay/`)". | `words.ts` has no per-place reasons (DECISIONS: "no per-place reasons"). The options footer is `OPTIONS_FOOTER` and "Vote with a number or react 👍". The plan bubble is "Going with:" or "Most votes:". The relay adapter is `src/agent/transports/sendblue.ts`. | Replace the Places row with `up to 3: "{time}. 1) {place}, about {$} each (estimate)"; last bubble ends "These fit the answers I have. Check menus for allergies. $ means under $12 each, $$ under $20. Vote with a number or react 👍. Closes {when}."` Replace `imessage/relay/` with `src/agent/transports/sendblue.ts`. Delete the "Generic reasons..." sentence below the table. |

## B. Stale

| # | file:line | Says | True | Replacement |
|---|---|---|---|---|
| 10 | launch/VERDICT.md:7, :47 | "81 tests" | 82 (83 with the uncommitted test). | "82 tests" |
| 11 | docs/PRIVACY.md:23 (row 4) | "with 3 or fewer it asks first" | `service.ts` asks when 3 or fewer answers exist, not when the group size is 3 or fewer. | "a first showing needs 2 answers, and 3 when the group is bigger than 3; with 3 or fewer answers it asks the organiser to confirm." |
| 12 | docs/SPEC-WEB.md:64, :66 | Buttons "Show options" and "Lock the plan"; step 4 lacks the 3-answer rule | Buttons are "Show places to the group" and "Lock this place…". First showing needs 3 answers if size > 3. | ":64 ...taps **Show places to the group**... (needs 3 answers in groups over 3)". ":66 Taps **Lock this place…** on the winning option." |
| 13 | docs/SPEC-WEB.md:61, :82 | "the next three days"; sample is "a fictional group of three" | `Create.tsx` starts from today. The sample has four people (Drew joins late). | ":61 the three days from today". ":82 a fictional group of four (three answer first)". |
| 14 | launch/DEMO.md:8, :57; launch/QA.md:3; docs/DECISIONS.md:52 | "The live site runs in sample mode"; "the live site"; "Convex project for the live site" | The site itself says "sample", never "live" (DECISIONS, deck notes 7). | DEMO:8 "The site runs in sample mode". DEMO:57 "That the site connects real phones." QA:3 "The site is a sample today". DECISIONS:52 "for the real multi-phone site". |
| 15 | docs/AUDIT.md:16 | README links images "under `docs/readme/`, which does not exist" | `docs/readme/` exists; the README uses it. | Append "(since fixed: images moved to `docs/readme/`)". |
| 16 | docs/PRIVACY.md I1 | Cites test "a changed limit after options reaches the group only later" for the leak check on group bubbles | That test (`agent.test.ts:176`) is about timing and the "Options updated." wording, which is I2. | Move that test name to I2. For I1 cite the leak-check cases in `test/agent.test.ts` that assert nothing private reaches the group. |

## C. Cosmetic

| # | file:line | Says | True | Replacement |
|---|---|---|---|---|
| 17 | src/core/venues.ts:104 | Comment "Up to three food places (cheapest, then closest)" | With a seed, food places are taken in hash order, then shown cheapest first. | "Up to three food places (seeded order, shown cheapest first) and one free spot..." |
| 18 | launch/DEMO.md:49 | Drew privately says "no dairy" | True for the simulator (`Sim.tsx:42`). The sample says "No pizza for me." Could be misread. | "(no words, in the simulator: Drew privately says "no dairy"...)" |
| 19 | README.md:43 | Button "Show places" | "Show places to the group" | "taps **Show places to the group**" |
| 20 | launch/deck/index.html:150, :223 | Image file `img/qr-live.svg` | Not visible text, but the name says "live". | Rename to `qr-sample.svg` (needs `launch/` copy script check). |
| 21 | docs/SPEC-WEB.md:88 | "Not building (v1): ... iMessage/SMS" | The agent exists (docs/SPEC-IMESSAGE.md); this section is about the web page. | "Not building in the web page (v1): ..." |

## Top 5

1. #6: "Only you see this" and similar lines on member, sample and simulator screens are stronger than the allowed list and contradict "the site's operator can read answers".
2. #4 and #5: the agent's own texts promise "no one's answer can be guessed" and "can't be traced to one person". PRIVACY says small groups can guess.
3. #1: PRIVACY row 18 describes the old pick rule; the seeded rule is what the code does.
4. #7: IMESSAGE.md and HANDOFF.md name a competing product in a public repo.
5. #2 and #10: the deck says 43 browser checks (it is 45), and VERDICT says 81 tests (it is 82).
