# Defuse, finished overnight: one page for Ryan

Branch `finish` (never pushed to `main`). Everything below is in the repo; `HANDOFF.md` Progress has the timeline and `docs/DECISIONS.md` every call made without you.

## What exists now

- **The product is a link** (`web/`, published by the Pages workflow at `rding.dev/defuse/`, built in live mode on every push to `finish`). Organiser starts a plan in three fields and copies a ready-made message with one link; each person answers privately, one question per screen (times, money, food, walk); the group sees only places that fit everyone, votes, gets a calendar file. No account, no app.
- **The rules are code**, not prompts (`src/core/`): pooling, venue filter, shared time, leak check, publishing. The TypeScript port is proven equal to your Python on `example/` and 300 random cases.
- **A real backend** (`convex/`), tested on a mock Convex: key isolation, delete, 7-day expiry, concurrency. Ryan deployed it on Convex (project `defuse`, production). The multi-phone flow has not been checked end to end on the live site yet (below).
- **A group-chat agent** (`src/agent/`): one intro in the group, one private text per person, places, votes, plan + link. Runs in the simulator (`#/sim`); a Mac runner and a relay adapter exist. It has not sent a real iMessage.
- **A Grok Bot organiser** (`bots/6-organiser.md`, `defuse_api.py`): only the organiser uses Grok Bot; it drives the web plan without seeing answers.
- **Launch kit** (`launch/`): 11-slide deck (published at `/defuse/launch/deck/`), 90-second and 3-minute demo scripts, 15 hard Q&As, and `VERDICT.md` (meant as private analysis, but the repo is public; see Needs Ryan).

## Verdict, in three lines (from `launch/VERDICT.md`)

The finished product probably would not have won a Grok Bot hackathon (it no longer needs Grok Bot). It is a better product and a worse entry. The version that serves both keeps members on the link and puts Grok Bot on the organiser's side and the venue data, which is now half built.

## Honest status

- Privacy: built and reviewed twice (security review by a fresh opus agent, fixed). Not protected, and said in the product: the site's operator can read answers; groups of two or three can infer; a hidden allergy can't be filtered. Full table: `docs/PRIVACY.md`.
- Leak check: on adversarial text it hadn't seen, it catches 4 to 9 leaks in 10 on first pass (979 leaky and 672 clean messages across fourteen sets). On the web page it's a second line of defence; group text comes only from place names and fixed labels.
- Venues: 38 near campus (29 with a source link); prices, hours and walk times are estimates. No venue site could be opened from the cloud session, so values come from search-result text.
- Tests: `npm test` (unit, parity, red team, backend, agent, relay, Mac transport) and `npm run e2e` (a headless walk of every flow at phone size, 54 checks). 140 unit and integration tests. All green at the last push, on a mock backend and in sample mode.

## For the next projects

`docs/LESSONS.md`: ten lessons from turning this hackathon build into a product, written as a checklist to reuse.

## What needs you (exact steps in `docs/DECISIONS.md`, "Needs Ryan")

1. **Check the live flow on two real phones** (`docs/FIRST-LIVE-TEST.md`, 15 minutes). The backend is deployed, but nobody has verified the multi-phone flow on the live site (this cloud session's network blocks the live hosts).
2. **One real plan with your own friends**, web link only.
3. For the agent: a line (a Mac with a spare Apple ID, free; or a relay, about $100/month) and one real send.
4. Optional: paste the updated Manager and Intake prompts into the published Grok Bot templates; add the CI test step.
