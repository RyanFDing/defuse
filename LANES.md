# LANES: extra sessions for Defuse (added 2026-11-28 17:05 PST)

Ryan, word for word: "deploy as many agents as possible to help these move faster and work better ... we have tons of usage to use in the next 2 hours". And: "also try to work on an imessage agent for defuse that works like instinct if u can".

You are an unattended cloud session, one of several working in this repo at the same time. Nobody will answer questions: never ask one, never wait.

Rules for every lane:
1. Run `git fetch origin && git checkout finish && git pull --rebase origin finish`. Read `HANDOFF.md` (its hard rules apply to you as worded: never push to main, no Fable subagents (haiku for mechanical work, sonnet for normal work, opus for hard judgment), honesty rules, psychologist review on user-facing text, smallest change that fully works) and `docs/PRO-BAR.md` Part 1. Skim `docs/DECISIONS.md` and the newest files in `docs/reviews/` so you do not redo finished work.
2. **Clock.** Run `TZ=America/Los_Angeles date` now and before each push. At or after 19:00 PST on 2026-11-28: commit, push, finish your lane log, and STOP. Until then keep working down your list; when it is done, do a fresh review of your own area and fix what you find.
3. **Stay in your lane.** Write only in the paths your lane owns. If a fix needs a file outside them, make the smallest possible edit, say so in the commit message, and never restructure a file you do not own.
4. **Many sessions share branch `finish`.** Commit small and often (every 10 to 15 minutes of work). Before every push: `git pull --rebase origin finish`. If a rebase conflicts in a file you do not own, keep the other side and re-apply your change by hand. If pushing to `finish` is refused, push to `claude/lane-<your lane id>` and say so in your lane log.
5. Never edit `.github/workflows/`. Keep typecheck, lint and tests green; run them before each push; new non-trivial logic gets a test.
6. Keep a lane log at `docs/lanes/<your lane id>.md` (yours alone): what you did, what you verified and how, what is left, and anything Ryan must decide. Update it with every push.
7. Use parallel subagents for separable work inside your lane.

Extra rule for this repo: the live backend deploys on every push, so schema changes must be additive, and `HANDOFF.md` rule 9 holds (no other product is named in anything public).

## Lanes

- **D1 group-chat agent voice.** Owns the agent's message templates and reply-writing code and their tests (find them under `src/`; do not touch the pooling, engine or leak-check core). Rate at least 60 simulated replies against `IMESSAGE.md` I5 with an `opus` subagent, fix what scores low, then have the psychologist review every template a real person can receive. Add conversation tests: a silent member, a late joiner, a changed limit, "stop", an injection attempt, a member who answers in the group instead of privately.
- **D2 transports.** Owns `imessage/` and the transport adapters. Harden the Mac bridge as far as tests allow, finish the relay adapter against its documented API with every unconfirmed field marked, write `docs/IMESSAGE-SETUP.md` for a non-engineer, and list exactly what the first real send must confirm.
- **D3 leak check red team.** Owns the leak-check module, its tests and the red-team set. Grow the adversarial set to at least 200 group-message drafts (paraphrases, nicknames, emoji, counts, "for obvious reasons", timing hints, another language, spelled-out numbers) plus 100 clean ones; report catch and false-alarm rates before and after; improve the check until the numbers stop moving and list the misses honestly.
- **D4 tests and fuzzing.** Owns new test files only. Property-based tests for pooling, venue filtering and the shared time window; tests that no group-visible output of any size-2 to size-6 plan contains a private value; a headless-browser walk of the sample and of the real flow against a local or mocked backend at 390x844 that fails on any console error.
- **D5 web polish.** Owns `web/src/` styles and layout (coordinate through small commits; the main session is also in `web/src/`). Apply `docs/PRO-BAR.md` Part 2 tokens (type, spacing, radii, shadow, motion without the vanishing-card animation), fix every clipped or misaligned element at 390x844 and 1280x800, accessibility (labels, focus, contrast, reduced motion). Re-shoot `docs/screens/`.
- **D6 launch kit and lessons.** Owns `launch/` and `docs/LESSONS.md`. Hold the deck, demo scripts, verdict and Q&A to the PRO-BAR bar, fact-check every number against the repo, add a self-playing HTML walkthrough of the 90-second demo published under `site/launch/`, and write the lessons file (hackathon build to product: what changed, what it cost, what broke).
