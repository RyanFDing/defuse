# HANDOFF: finish Defuse as a real product

Status: written 2026-11-28 by Ryan's local session. Everything here is a decision unless marked **OPEN**.
You are a cloud session. You have this repo and nothing else: no chat history, no local files, no secrets, no Grok Bot account, no Ryan.

## Goal, in Ryan's words

> "i have tons of unfinished hackathon projects that were never fully fleshed out (cut short by time, product not perfected, most of all not able to be an actual product, used by users without hassle and without downloading extra apps ...). i want to finish these flesh them for a number of reasons, to see whetehr the finished product would have dominated the competition in these hackathons when given enough time, understand the nuance of making these apps usable and products for consumers down the road (further than hackathon), and also just having them in my portfolio and also being able to use them for basing new projects off of."

> "doing the full dev process with it treating it like a startup a vc invested money into, and making the full concept come to life so we can actually use it with our friends and not having to be a scuffed app, or download it through sketchy means. obviously i can't pay for all apps to go through app store nor is it realistic, and i don't have infinite money to pay for outside stuff, so try to do the most cost effective possible way i can (hosting on vercel, whatever's free, idk, apps, able to just put on github and have people do it that way through free setup, etc.) and also try to give me a picture of what the end hackathon product would have been with pitch demo slides"

> "try to keep stuff running while i'm asleep so it doesn't rely on my input to productive for the next 8 hours"

## Hard rules

1. **Clock.** Run `TZ=America/Los_Angeles date` before every milestone and at least every 30 minutes. At or after **19:00 PST on 2026-11-28**: commit, push, write "Stopped at" at the bottom of this file, push, and STOP. Do not resume until Ryan says so. Tell every subagent the same deadline.
2. **Do not stop early.** Until 19:00, keep working. When the numbered steps are done, continue down "After the steps".
3. **Never wait for Ryan.** He is asleep, then on a plane. When a choice is his, take the recommended default, build it so it is easy to reverse, and add a line under "For Ryan to review" in `docs/DECISIONS.md`.
4. **Instructions as worded.** Do what this file says, the way it says. If a step cannot be done as worded, write one line saying so in `docs/DECISIONS.md` first. Never quietly swap in a different approach. Concerns go in a short sidenote after the work. Pass this rule to every subagent.
5. **Branches.** Work on branch `finish`. Never push to `main`. Small commits, push after each milestone. If a push to `finish` is refused (cloud sessions are sometimes limited to `claude/` branches), push to `claude/finish` instead, note it under Progress, and keep going.
6. **Workflows.** `.github/workflows/site.yml` already publishes the `site/` folder to GitHub Pages at `https://www.rding.dev/defuse/` on every push to `finish` or `claude/finish`. If `package.json` has a `build:site` script it runs first (with `BASE_PATH=/defuse` and `PUBLIC_CONVEX_URL` in the environment, the second one empty until a backend exists), and it needs `site/index.html` to exist afterwards. Do not edit files under `.github/workflows/`; your token may not be allowed to. If one needs a change, write the exact change under "Needs Ryan" in `docs/DECISIONS.md`.
7. **Secrets and personal data.** Never commit a key or a real person's limits. This repo is public. Sample people are fictional and say so.
8. **The Defuse rules are the product** (`SPEC.md` section 6). No name next to a limit. No pooled value that points at someone. An excluded thing is invisible, never "maybe not this one". No counts per limit. With three or fewer people, never reveal pooled numbers at all. Nothing reaches the group until the leak check passes; if the check cannot run, post nothing.
9. **Ryan's rule from the event, still in force:** never mention or credit any other project or competitor in anything a judge or the public sees (deck, site, README, write-up). Private analysis in `launch/VERDICT.md` may compare, using only facts you can link.
10. **Honesty.** Nothing claims a privacy property the code does not have. Venue prices that are not confirmed from a source are marked as estimates. Replays are labelled as sample runs.
11. **Product psychology.** Before you finalize any plan, screen, flow or user-facing text, run the `psychologist` agent (`.claude/agents/psychologist.md`) on it and act on its BLOCKER and MAJOR findings. The feeling this product protects is embarrassment, so the audit matters more here than anywhere.
12. **Subagents: model by job.** Mechanical: `haiku`, low effort. Normal building, research, review: `sonnet`, medium. Hard (architecture, security, privacy analysis, final judgment): `opus`, high. Never `fable`. Use parallel subagents on separable files; two agents never edit the same file at once.
13. Keep typecheck and tests green. Run them before each push. New non-trivial logic gets a test.
14. Smallest change that fully works. No new dependency for a few lines. A shortcut with a known limit gets a comment: `// shortcut: <the limit>, <when to upgrade>`.

## Where things stand

- Defuse was built in one afternoon (2026-11-19, 2 to 6 PM) by four Berkeley students at the Berkeley x Stanford Grok Bot Hackathon, track Best Student Use Case. The result is not recorded.
- It is five Grok Bot templates (Manager, Intake, Venue Scout, Scheduler, Leak Checker) that plan a student group's meetup. Each person privately tells their own Intake bot their budget, allergies, dislikes, diet and free times. Only pooled limits reach the others, and a Leak Checker blocks any group message that would reveal a private fact. Read `README.md`, `SPEC.md`, `bots/`, and the three deterministic scripts: `pool.py`, `filter_venues.py`, `leakcheck.py`. `demo/index.html` is a page that visualizes the pipeline on a recorded sample run.
- Why it is not a product: every person needs a Grok Bot account (a beta, with a paid subscription) and has to install five templates. Nobody's friends will do that. The bots were only tested on worked examples. The iMessage bridge needs a Mac and was never tested with real sends.

## Product decisions (defaults Ryan can overturn)

**F1. The product is a link.** One person starts a plan on a web page and pastes the link into the group chat. Each person opens it on their own phone and privately enters what to plan around: budget, allergies, diet, foods they avoid, free times, how far they will walk. The group page shows only options that already fit everyone, a vote, and the final plan with a calendar file. No account, no install, no app.

**F2. No model needed for the core, so it costs nothing to run.** Pooling, venue filtering, the shared time window and the leak check are deterministic. Port `pool.py`, `filter_venues.py` and `leakcheck.py` to TypeScript, keep the Python files as the reference, and prove with tests that both give the same answers on the files in `example/`. Free-text notes are optional and never shown to anyone; a model is not called on them in version 1.

**F3. Private limits must live where the group cannot read them.** A static page cannot do that, so there is a small backend. Default: Convex (free tier; Ryan has an account). Each person gets their own private link; a person's limits are readable only through that link; the group link can read only pooled results that have passed the leak check. No live backend exists for you to deploy to, so build it with tests against a local or mocked backend and make the published site run in **sample mode** when `PUBLIC_CONVEX_URL` is empty: a fictional group of three, switchable "what the group sees" and "what one person sees privately" views, clearly labelled as a sample. That sample is also the live link a judge could open.

**F4. Venues: start narrow and true.** First users are UC Berkeley students, and `venues.json` already holds real places near campus. Version 1: that curated list, a way for the organiser to add a place by hand, and study rooms and free campus spaces for a $0 budget. If you add a free open-data lookup (check its usage policy first), cache results and never invent a price: unknown prices are "price not listed" and are not used to pass a budget check.

**F5. The threat model is part of the product.** Write `docs/PRIVACY.md` with a table: who could learn what, and what stops them. Cover at least: a group of two (the other person's limits are obvious, so say so honestly to the user before they enter anything), options changing right after one person submits, the organiser, someone guessing a private link, the server operator, browser history on a shared computer, and what the leak check cannot catch. Each row: mitigation built, or an honest "not protected" that the interface tells the user. Plans and limits auto-delete after a set time, and any person can delete their own entry.

**F6. Keep the Grok Bot templates** as a second front door for people who have Grok Bot, unchanged except for fixes you can verify by reading. The web product must not depend on them.

**F7. Not building now:** accounts, payments, bill splitting, recurring sessions, a native app, restaurant booking.

**F8 (added by Ryan 2026-11-28 04:30 PST, his words: "also try to work on an imessage agent for defuse that works like instinct if u can").** Build the group-chat agent described in `IMESSAGE.md`. Read that file now. Finish and push the web slice you are on, then do the `IMESSAGE.md` steps before the launch kit, and give the agent its place in the launch kit.

## Steps, in order

1. **Audit (45 minutes at most).** Run the three scripts on `example/` as the README describes. Write `docs/AUDIT.md`: what exists, what each rule in `SPEC.md` section 6 is enforced by today (a prompt, a script, or nothing), and the gaps, with file and line.
2. **Psychologist research.** A student gets a link in a group chat. What do they fear when asked for their budget and allergies, what makes them trust it in five seconds, what makes them lie or skip, why would the organiser use it a second time. Save to `docs/PSYCH-RESEARCH.md`.
3. **Spec.** `docs/SPEC-WEB.md` as a decision record: thesis, principles, the central contract (private entry, pooled record, plan), the walkthrough for the organiser and for a member, slices, not-building list, the biggest risk, the privacy claims we are allowed to make word for word, open questions, decision log. Psychologist audit; fix BLOCKER and MAJOR. Start `docs/DECISIONS.md` with "For Ryan to review" and "Needs Ryan".
4. **Slice 1: the core as a tested library** (F2), including a leak-check red-team set: at least 40 leaky group messages (paraphrases, nicknames, emojis, counts, "for obvious reasons") and 20 clean ones, with catch rate and false-alarm rate reported in `docs/AUDIT.md`. Improve the check until the numbers stop moving; report the misses honestly.
5. **Slice 2: the sample-mode site** (F3). Check: the built `site/` loads under a `/defuse` subpath at 390×844 in a headless browser with no console errors, both views work, and the Pages workflow run is green after your push (if you cannot see runs, note that).
6. **Slice 3: the real flow** with the backend (F1, F3): create plan, private links, entries, pooled options, vote, final plan, calendar file, delete, auto-expiry. Tests prove one person's link cannot read another's entry and the group link cannot read any raw entry.
7. **Slice 4: looks and words.** Phone first. Every word a member reads before entering a limit gets a psychologist review. Screens saved to `docs/screens/` at 390×844 and 1280×800.
8. **Privacy and security review** by a fresh `opus` subagent against `docs/PRIVACY.md`. Fix what it finds.
9. **Launch kit in `launch/`**, static and self-contained, published under `site/launch/`:
   - `deck/index.html`: the 10 to 12 slide pitch for the finished product (name and verb, the feeling of not wanting to say "I can't afford that", the product in one picture, the demo moment where a new person's secret limit changes the options and nobody can tell why, how it works, it is live with a link and QR code, numbers from your own tests, why students come back, money or why it is free, what is next, the ask).
   - `DEMO.md`: a 90-second video script and a 3-minute stage script as two-column tables (spoken line, what is on screen). Every claim is something the product really does.
   - `VERDICT.md` (private analysis, not linked from the site): blunt, verdict first. Would the finished product have won a Grok Bot hackathon, given that judges there reward use of Grok Bot and the finished product no longer needs it? What version would have served both? What would it need to matter outside a hackathon?
   - `QA.md`: the 15 hardest questions with two-sentence answers.
   Psychologist review on all of it. A critic subagent (`opus`) attacks the deck as a tired judge; fix what lands.
10. **README** rewritten around the link: what it is, the live sample, how a group uses it, "run your own copy for free" with exact commands, the honest privacy limits, the Grok Bot templates as an option.

## After the steps (keep going until 19:00)

- A second QA pass on every flow, empty state and error state; slow network; two people submitting at once.
- Accessibility: keyboard, screen reader, contrast, text size.
- More venue coverage for Berkeley, each with a source link.
- Design notes only, under `docs/next/`: bill splitting at the lowest budget, recurring sessions, other campuses.

## Needs Ryan (keep current in `docs/DECISIONS.md`)

- A Convex project on his account, its deploy key as the repo secret `CONVEX_DEPLOY_KEY`, and the repo variable `PUBLIC_CONVEX_URL`. Write the exact commands for him.
- A real test with a real group.

## Keep this file current

Commit and push after each milestone. Update "Progress" each time. When blocked on everything or at 19:00, write where you stopped, push, and stop.

## Progress

- 2026-11-28: branch `finish` created from `main`; this file, `.claude/agents/psychologist.md` and `.github/workflows/site.yml` added. No product code changed yet.
- 2026-11-28 04:2x PST (cloud session): Steps 1-3 done (`docs/AUDIT.md`, `docs/PSYCH-RESEARCH.md`, `docs/SPEC-WEB.md` with psych audit applied, `docs/DECISIONS.md`). Slice 1 done: `src/core/` with parity tests against the Python and a 4-set leak-check red team (results in `docs/AUDIT.md`). Slice 3 backend done: `convex/` over `src/core/service.ts`, tested with convex-test. Slice 2 site done in `web/` (Preact + Vite, builds to `site/`), sample mode e2e passing (`scripts/e2e.mjs`). Pushing to `finish` works.
- 2026-11-28 04:55 PST: Steps 4-6 and 8 done (security review `docs/reviews/SECURITY-REVIEW.md` fixed: checked private links, two-change updates, etc.). Psych site review applied (step 7 words). F8 (`IMESSAGE.md`) steps 1-6 done. Next: step 7 screens, step 9 launch kit (with the agent), step 10 README. Pages deploy is green on `finish`.
- 2026-11-28 05:15 PST: All ten steps done. Step 7 screens in `docs/screens/`; step 9 launch kit in `launch/` (deck published at `/defuse/launch/deck/`, reviewed by psych and an opus critic, fixes applied; `VERDICT.md` private); step 10 README rewritten. After-the-steps so far: accessibility audit fixed, 12 more venues with sources, design notes in `docs/next/`, concurrency test, slow-save notice, seeded place picking (from VERDICT). Next: fix whatever the scheduled reviews in `docs/reviews/<slot>-review.md` find, more QA.

- 2026-11-28 05:55 PST: Second security review fixed. Ryan's live-backend message: the live end-to-end flow **could not be run from this session**: the proxy refuses `calculating-dinosaur-33.convex.cloud`, `.convex.site` and `www.rding.dev` (403). Checked instead: convex-test, sample-mode e2e, and that the live build shows no "no server" wording (those lines render only when `PUBLIC_CONVEX_URL` is empty). Convex item under Needs Ryan marked done. `docs/PRO-BAR.md` landed; Part 1 steps 1-2 in progress: updates publish on the hour (web and agent), the change notice names nobody, vote counts are organiser-only, the sample doesn't narrate whose answer changed the list, and a wording test bans "Nobody sees your answers".
- 2026-11-28 06:20 PST: PRO-BAR Part 1 steps 1-10 built in order and pushed (each push deploys the backend): hourly updates (web + agent), organiser-only vote counts, per-plan chat preview at the backend's `/p/<groupKey>` with a copied message, member intro and one-question-per-screen answers with Free/$10/$15/$25/Any chips, one caption and no prices in groups of 3 or fewer, Start as an editable preview with a six-day picker (server checks too), landing example card, "Plan the next one" + opt-in remembered answers, "Who sees what" table, tokens/motion/loaders/simulator. Psych review `docs/reviews/PSYCH-PROBAR-1.md` (11 findings) applied. Docs (README, SUMMARY, deck, DEMO, QA, PRIVACY, SPEC-*) updated to say the backend is deployed but the live multi-phone flow is unverified from here. 92 tests, 50 e2e checks green; screens re-shot.
- 2026-11-28 06:30 PST: Two more reviews applied: `docs/reviews/PSYCH-PROBAR-2.md` (10) and `docs/reviews/SECURITY-REVIEW-3.md` (2 MAJOR: throwaway answers met the two-change rule; a "most votes so far" marker leaked counts; both fixed). 93 tests, e2e green. Next: relay review at 07:00, then QA passes.
- 2026-11-28 11:07 PST: relay took over at 11:07 PST (slot 1100; last main-session commit was 07:10 PST, about 4 hours old). Next: fix the BLOCKER and MAJOR findings in `docs/reviews/0700-review.md`, then QA passes.
- 2026-11-28 11:16 PST (relay): `docs/reviews/0700-review.md` applied: B1 (no shared time in the past; past hours hidden; Today not pre-picked late), M1 (vote-only entries marked `voteOnly`, not counted as answered; empty-entry card), M2 (slow-load notices), M3 (locked-plan message for the chat), m1-m4; M4 (convex.site domain) left for Ryan in `docs/DECISIONS.md`. Psych review `docs/reviews/PSYCH-RELAY-1100.md` (3 MAJOR) applied. 95 tests, e2e green, evening walk at 20:30 PST checked in a browser, screens re-shot. Next: more QA passes.
- 2026-11-28 11:40 PST (relay): `docs/reviews/SECURITY-REVIEW-4.md` (opus, 1 BLOCKER: one group link could flood a plan past what a delete can handle and stall the hourly purge; 1 MAJOR: `voteOnly` could hide a real answer) fixed: 200 answers per plan, purge batches of 10, vote-only only while empty, only answerers' votes make a majority, vote marks cleared on delete/forget. `docs/reviews/QA-PASS-2.md` (3 MAJOR) fixed: Enter moves to the next question, past plans say so and can't be locked, sample tabs re-read storage; 7 of its 11 minors fixed. 99 tests, 50 e2e checks green. Psych review of the new words running. Open: SECURITY-REVIEW-4 residuals (no plan-creation rate limit, `counted` on unchanged update), QA m2/m9/m10.
- 2026-11-28 11:47 PST (relay): psych reviews `PSYCH-RELAY-1100.md` and `-2.md` applied (past plans lead with one card, organiser keeps only delete; honest everyone-answered confirm; per-field name errors). QA-PASS-2 m2, m9 (reload keeps a half-done form, per tab), m10 (keyboard skip past hour chips) done. Pages deploy green (run 95). 99 tests, e2e green, screens re-shot. Still open: QA m11 empty state untested in sample data; SECURITY-REVIEW-4 residuals (plan-creation rate limit, `counted` on unchanged update).
- 2026-11-28 13:51 PST (relay): 9 more sourced venues (30 in all; Crave Subs price set to unlisted because the source gave only the cheapest item). Health check: typecheck clean, 99 tests, e2e 50/50 on three runs (one earlier run failed right after a server restart and did not reproduce; watch for a flake). Waiting for the 15:00 relay review to fix it; stop at 19:00.
- 2026-11-28 15:16 PST (relay): `docs/reviews/1500-review.md` applied: M1 nobody is asked to answer after the lock; M2 a saved skip-everything answer stays saved after reload (`myEntry` returns its owner `vote_only`); M3-M4 deck numbers (99 tests, 52 e2e checks) and late-answer slide match the sample; deck images re-copied; M5 DEMO cues name the real buttons; M6 SUMMARY venue count; minors m1, m2, m4, m7. 99 tests, 52 e2e checks green.
- 2026-11-28 15:40 PST (main session, back after going idle at ~07:10): pulled the relay's work. 1500-review m5 (simulator shots cropped to the thread) and m6 (screens shot with reduced motion, 600 ms settle) done; deck images re-copied. Next: accessibility pass on the PRO-BAR screens, SECURITY-REVIEW-4 residuals, QA m11.
