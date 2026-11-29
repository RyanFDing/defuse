# Docs vs code, second pass (2026-11-29)

Checked: README.md, docs/SUMMARY.md, docs/PRIVACY.md, docs/SPEC-WEB.md, docs/SPEC-IMESSAGE.md, docs/IMESSAGE-SETUP.md, docs/FIRST-LIVE-TEST.md, launch/DEMO.md, launch/QA.md, launch/deck/index.html. Nothing edited except this file.

Numbers re-run today: `npx vitest run` = 10 files, 112 tests passed. `BASE_PATH=/defuse npm run build:site`, server on 4173, `node scripts/e2e.mjs | grep -c '^ok'` = 54, ends "PASS: no console errors". Red team results files: 45+42+48+46 = 181 leaky, 22+20+31+36 = 109 clean, all caught after tuning. 38 venues, 29 with `source_url`. I ran the real sample seed: before Sharetea, Sliver Pizzeria, Gardner (Main) Stacks; after Café Milano, Sharetea, Gardner. That matches deck slide 4.

Confirmed correct (no finding): deck numbers (65%, 112, 54, 181/109, 86/65/67, $0, $100/month, 11 slides, 3 to 5 groups); README/SUMMARY 112 tests, 38 venues, 29 sourced, 300 parity cases; IMESSAGE-SETUP env vars (`SENDBLUE_*`, `AGENT_KEY_SECRET` 32+, webhook secret 24+, `AGENT_NAMES`, `SITE_URL`) against convex/agent.ts:29-35, :63-66 and convex/http.ts:19-21; Mac `--dry-run`, `groups`/`names`, 300/day (imessage/mac/run.ts:36), hourly purge (:69), 0700 state dir (:23); FIRST-LIVE-TEST button labels and screen text (all present in web/src except the price remark below); PRIVACY rows for hashes, 200-answer cap with 0-29 start, purge batch of 10, 30-day remembered answers, never pre-ticked, `history.replaceState`, "Only continue if they're yours", seeded `chooseOptions`; SPEC-IMESSAGE consent rules vs test names in test/agent.test.ts; "Options updated." only when members > 3 (agent.ts:538); 24 h vote close (agent.ts:569); `needMore` now says "so no single answer stands out" (earlier issues 4, 5, 6, 7, 9, 10, 19 are fixed).

## MAJOR

1. docs/SPEC-WEB.md:72 (member first screen) says: `"Sam started a plan: CS 61B study session." / "Answer privately. Nobody in the group sees what you type, not even Sam." / "The group only sees places that work for everyone. No names, no numbers." / **Start (about a minute)** · **Not now**`.
   Code: web/src/Plan.tsx:60 `{view.organiser_name} started a plan` (eyebrow) with the title as the heading; :263 heading "Add your times and anything to plan around"; :271 `The group only sees places that fit everyone. Your answers stay private from the group, including ${org}.`; :278 button `Add mine (about a minute)`; :279 `Not now`.
   Replace the quoted part of :72 with: `First screen: "Sam started a plan" over the title "CS 61B study session", then the heading "Add your times and anything to plan around", then "The group only sees places that fit everyone. Your answers stay private from the group, including Sam." and the buttons **Add mine (about a minute)** · **Not now**.`

2. docs/SPEC-WEB.md:74 and :28 (the form). Doc: bands `Up to $10 / $15 / $20 / $30 / Free spots only / No limit`, `Skip = free any time`, `Skip = no limit`, `Skip = we can't filter for anything`, "an optional note to yourself", and in :28 `budget: 0 | 10 | 15 | 20 | 30 | null`, :32 `note?: string`.
   Code: web/src/MemberForm.tsx:12-13 `Free`, `$10 or less`, `$15 or less`, `$25 or less`, `Any price`; :24-25 walks `5 min`, `10 min`, `15 min`, `25 min`, `Any distance`; :100-103 one question per screen with skip lines "Skip if any time works for you.", "Skip means any price is fine for you. The group doesn't see what you pick.", "Skip means there's nothing to filter for.", "Skip means any distance."; :104 "no free-text note step". src/core/pool.ts:42 `BUDGETS = [0, 10, 15, 20, 25, 30]` (the site offers 0/10/15/25).
   Replace :74 with: `3. Form, one question per screen, every question skippable, in this order: "I'm free" (tap the hours) · "Per person, I'd rather keep it to" (Free / $10 or less / $15 or less / $25 or less / Any price) · "I can't or won't eat" (diet and allergy chips plus a box) · "From campus, I'll walk up to" (5, 10, 15, 25 min or Any distance). There is no note step. Skip means no constraint.` In :28 change to `budget: 0 | 10 | 15 | 20 | 25 | 30 | null, // the site offers 0/10/15/25; null = skipped = no limit` and delete the `note` line (:32) and its sentence.

3. docs/SPEC-WEB.md:61, :62, :66 (button names). Doc: "Days and times have defaults ... behind **Change days and times**"; "**Copy link for the group chat**"; "A locked plan offers **Plan again**".
   Code: web/src/Create.tsx shows days (up to three of the next six) and "How long?" on the form, with only the hour range inside `<summary>Time of day: …</summary>`, and the submit button is `Make the link`. web/src/Plan.tsx:388 `Copy message for the group chat` plus :392 `Copy just the link`; :578 `Plan the next one`.
   Replace :61 end with: `Days (up to three of the next six, three from today pre-picked) and length are on the form; the hour range (10 AM to 10 PM) is behind **Time of day**. Taps **Make the link**.` Replace :62 start with: `Gets **Copy message for the group chat** (and **Copy just the link**).` Replace :66 end with: `A locked plan offers **Plan the next one** (same title and size, new link).`

4. docs/SPEC-WEB.md:100, :111, :113 (section 8, allowed claims "word for word") name wording the screens do not show. Doc claim 1: `"Nobody in the group sees what you type, not even {organiser}."` Variants: `"Nobody in the group sees this." (form)`, `"Nobody else in the group sees your answers." (landing)`, `"Nothing on the page says why, or whose answer did it." (sample, after an update)`, `"These places are already shown. Your answers only count after {organiser} updates them…"`, and claim 8 `"We can only filter what you tell us."`
   Code: web/src/Plan.tsx:271 `Your answers stay private from the group, including ${org}.` (organiser: `Your answers stay private from the group.`); :291 `The group doesn't see this. Every part is optional.`; web/src/Landing.tsx:41 `Your answers stay private from the group.`; web/src/Sample.tsx:78 `The page doesn't say why a place came or went.`; Plan.tsx:274 `These places are already up. Yours count the next time ${org} updates them.`; MemberForm.tsx:152 and About.tsx:34 `Defuse can only filter what you tell it.`
   Replace claim 1 with `"Your answers stay private from the group, including {organiser}." (members, groups of 3+). Organiser's own form: "Your answers stay private from the group."` Claim 8 with `"Defuse can only filter what you tell it."` Replace the :111 variants with `"The group doesn't see this." (form), "Your answers stay private from the group." (landing)`, the :112 variant with `"The page doesn't say why a place came or went." (sample, after an update)`, and the :113 late-member variant with `"These places are already up. Yours count the next time {organiser} updates them."`

5. launch/DEMO.md:19 and :38 tell the presenter to `Point at the "(estimate)" labels`.
   Code: no screen has such labels. src/core/venues.ts:91 "labels carry no "(estimate)" pills"; the caption is web/src/Plan.tsx:604 `Every place here fits the answers people have added so far. Prices, walk times and hours are estimates. Check before you go. $ is under $12 a person, $$ under $20.`
   Replace both with: `Point at the line above the places: "Prices, walk times and hours are estimates."` (and in :38 the spoken quote stays "Prices, hours and walk times are our estimates.")

6. docs/PRIVACY.md:55 (row I1, "what stops them") cites `test "a changed limit after options reaches the group only later"` for the leak check on every group bubble. That test (test/agent.test.ts:192) is about timing and "Options updated.", which is row I2.
   Code that does what I1 says: `Agent.groupBubbles` (src/agent/agent.ts:470) and the helper at test/agent.test.ts:42-48 "Every group bubble passes the leak check against everyone's real answers and names".
   Replace the parenthesis with: `(`Agent.groupBubbles`; the assertion helper at the top of `test/agent.test.ts`, "Every group bubble passes the leak check", runs on the recorded conversations)`.

## MINOR

7. docs/SPEC-WEB.md:54 and :76 (confirmation lines). Doc: `banner "{organiser} updated the places. Please vote again."`; after showing, `"Saved. The places on the page may not include your answers yet. If it matters, tell the group directly."`
   Code: web/src/Plan.tsx:595 `The places changed. Please vote on the new list.`; :243 `Saved. The list below may still show places that don't fit your answers. They count the next time {you update|organiser updates} the places.`
   Replace with those texts.

8. docs/SPEC-IMESSAGE.md:62 says the model needs the model key variable, with `500 per day on the relay (300 per day on the Mac runner)`. The relay host never passes a model: convex/agent.ts:26-32 builds `new Agent({...})` with no `model`, so the 500 default (agent.ts:386) is never reached there. Only imessage/mac/run.ts:35-36 sets a model and 300.
   Replace the last-but-three sentence with: `Only the Mac runner can use a model (set the key variable before starting); the relay host runs the plain reader only. Caps on the Mac runner: 40 calls per plan, 300 per day (`modelCaps`).` Also docs/PRIVACY.md:60 (I6) add: `Mac runner only; the relay host has no model.`

9. docs/SPEC-IMESSAGE.md:31 and :38 quote text the agent does not send. :31 `"what you tell me stays with me… skip it if you like… say stop"`; :38 `"Hey {name}, you can tell me things like that here instead…"`.
   Code: src/agent/words.ts:33 `What you tell me stays out of this chat; it only sees places that work for everyone. Skip it if you like and I'll plan with what I have. Say stop and I'll leave you out.`; :52 `Hey {name}, I saw your note in the group. I haven't planned around it. Tell me here what you'd like me to use; the group won't see it.`
   ("stays with me" also overclaims: the same file's `whoSees` says texts pass through the carrying service.) Replace :31 second bubble with `"What you tell me stays out of this chat; it only sees places that work for everyone. Skip it if you like…"` and :38 with `"Hey {name}, I saw your note in the group. I haven't planned around it. Tell me here what you'd like me to use; the group won't see it."`

10. "Next full hour" is not exact. docs/PRIVACY.md:25 (row 3), README.md:47, docs/SPEC-WEB.md:113 say updates publish at "the next full hour". src/core/service.ts:303 `nextFullHour(s.now() + 10 * 60000)`: the first full hour at least 10 minutes away (a tap at 2:55 publishes at 4:00).
   Replace with: `publishes at the first full hour that is at least 10 minutes away`.

11. Small groups do see "Free". docs/PRIVACY.md:36 (row 11) `Groups of 3 or fewer see no prices`; docs/FIRST-LIVE-TEST.md:22 `No prices (a 3-person group never sees prices).`; docs/SPEC-IMESSAGE.md:34 is right for chat.
   Code: src/core/venues.ts:96 `price_label: showPrice || v.kind === "free" ? priceLabel(v) : null`.
   Replace PRIVACY with `Groups of 3 or fewer see no $ tiers (free spots still say Free)`; FIRST-LIVE-TEST with `No $ tiers (a 3-person group never sees them; a free spot may still say Free).`

12. README.md:49: `Groups of 4 or more always see $ and $$ tiers`. src/core/venues.ts:84-89 has three tiers (`$$$` at $20 and over), and PRIVACY row 11 says $/$$/$$$. Replace with `always see $, $$ and $$$ tiers`.

13. README.md:10 and docs/SUMMARY.md:23 say `about 50 checks`. The e2e run prints 54 `ok` lines (the deck says 54). Replace with `54 checks` in both (README.md:10 `npm run e2e`, 54 checks; SUMMARY.md:23 `(a headless walk of every flow at phone size, 54 checks)`).

14. docs/SPEC-WEB.md:124 `**OPEN:** remembering answers on this phone for next time. Not in v1.` It is built: web/src/MemberForm.tsx:53,167 "Remember my budget, food and distance on this phone", web/src/device.ts:54-69 (30 days), README.md:44 and PRIVACY row 13c describe it. Replace with `**Built (after v1):** remembering spending, food and walk on this phone only, opt-in, 30 days (docs/PRIVACY.md row 13c).` Also :88 "a model reading notes" can stay.

## Not found wrong
docs/IMESSAGE-SETUP.md (all env vars, paths, caps, file modes match); docs/FIRST-LIVE-TEST.md other than item 11; launch/QA.md (all numbers: 65%, 86/65/67, 109 clean, $100, 7 days, SHA-256); launch/deck/index.html (every number and the slide 4 before/after list).
