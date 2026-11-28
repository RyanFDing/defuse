# Defuse, finished overnight: one page for Ryan

Branch `finish` (never pushed to `main`). Everything below is in the repo; `HANDOFF.md` Progress has the timeline and `docs/DECISIONS.md` every call made without you.

## What exists now

- **The product is a link** (`web/`, published by the Pages workflow at `rding.dev/defuse/`, currently in **sample mode**). Organiser starts a plan in three fields and pastes one link; each person answers privately (free hours, spending band, foods, diet, walk); the group sees only places that fit everyone, votes, gets a calendar file. No account, no app.
- **The rules are code**, not prompts (`src/core/`): pooling, venue filter, shared time, leak check, publishing. The TypeScript port is proven equal to your Python on `example/` and 300 random cases.
- **A real backend** (`convex/`), tested on a mock Convex: key isolation, delete, 7-day expiry, concurrency. It switches on with one deploy (below).
- **A group-chat agent** (`src/agent/`): one intro in the group, one private text per person, places, votes, plan + link. Runs in the simulator (`#/sim`); a Mac runner and a relay adapter exist. It has not sent a real iMessage.
- **A Grok Bot organiser** (`bots/6-organiser.md`, `defuse_api.py`): only the organiser uses Grok Bot; it drives the web plan without seeing answers.
- **Launch kit** (`launch/`): 11-slide deck (published at `/defuse/launch/deck/`), 90-second and 3-minute demo scripts, 15 hard Q&As, and a private `VERDICT.md`.

## Verdict, in three lines (from `launch/VERDICT.md`)

The finished product probably would not have won a Grok Bot hackathon (it no longer needs Grok Bot). It is a better product and a worse entry. The version that serves both keeps members on the link and puts Grok Bot on the organiser's side and the venue data, which is now half built.

## Honest status

- Privacy: built and reviewed twice (security review by a fresh opus agent, fixed). Not protected, and said in the product: the site's operator can read answers; groups of two or three can infer; a hidden allergy can't be filtered. Full table: `docs/PRIVACY.md`.
- Leak check: on adversarial text it hadn't seen, it caught about two thirds on first pass. On the web page it's a second line of defence; group text comes only from place names and fixed labels.
- Venues: 21 near campus, many with estimates; this session couldn't open venue sites.
- Tests: `npm test` (unit, parity, red team, backend, agent, relay, Mac transport) and `npm run e2e` (a headless walk of every flow at phone size). All green at the last push.

## For the next projects

`docs/LESSONS.md`: eight lessons from turning this hackathon build into a product, written as a checklist to reuse.

## What needs you (exact steps in `docs/DECISIONS.md`, "Needs Ryan")

1. **Deploy the backend** (`npx convex deploy`, then the repo secret `CONVEX_DEPLOY_KEY` and variable `PUBLIC_CONVEX_URL`). Until then the site is a sample.
2. **One real plan with your own friends**, web link only.
3. For the agent: a line (a Mac with a spare Apple ID, free; or a relay, about $100/month) and one real send.
4. Optional: paste the updated Manager and Intake prompts into the published Grok Bot templates; add the CI test step.
