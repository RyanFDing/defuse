# Decisions

Defaults taken while Ryan was away. Each is built to be easy to reverse.

## For Ryan to review

- **Psychologist runs as a general-purpose subagent, not as `fable`.** `.claude/agents/psychologist.md` names `model: fable`, which HANDOFF rule 12 forbids, and the agent type is not registered in cloud sessions. Every psychologist run uses that file verbatim as the brief, on `sonnet` (research, review) or `opus` (final audits). The "vault copy" step is skipped: there is no `~/vault` in a cloud session.
- **Real first names removed from sample limits.** `demo/index.html:283-287`, `imessage/bridge.py` selftest and `imessage/config.example.json` put budgets, allergies and diets next to the team's real first names. Renamed to the fictional Alex / Blake / Casey (HANDOFF rule 7). The demo's narrative text is otherwise unchanged.

- **Venue data is the hackathon list, labelled as estimates.** This session's network reaches only package registries and GitHub, so no menu, hours page or map could be fetched (`data/VENUES-SOURCES.md`). `data/venues.json` keeps 7 of the 9 hackathon places, 2 free campus spots, and 12 places added on 2026-11-28 from search-result text (`data/VENUES-SOURCES.md`): 21 in all. Unconfirmed prices, hours and walk times show "(estimate)" in the app. Free Speech Movement Café (Moffitt may be closed for renovation) and Tako Sushi (no street number) were left out. Reverse: edit `data/venues.json`.
- **The TypeScript ports keep the Python bugs; the web product uses fixed versions.** `src/core/legacy.ts` is a faithful port (parity proven on `example/` and 300 random cases in `test/parity.test.ts`). The web uses `src/core/pool.ts`, `venues.ts`, `leakcheck.ts`, which fix the gaps in `docs/AUDIT.md` (greedy time overlap, inverted halal/gluten-free, substring matches, unused walk limit, unknown prices). The Python files are unchanged.
- **No pooled money numbers at any group size**, stricter than `SPEC.md` rule 6 (which allows them above three people). Prices show as $ / $$ / $$$ only. The shared time is the exception (see below).
- **Budget is chosen from bands** ($10/15/20/30, free spots only, no limit), not typed (PSYCH finding 2). Reverse: `BUDGETS` in `src/core/pool.ts` and `web/src/MemberForm.tsx`.
- **Members have no names.** The group sees an answered count only on the organiser's page. The organiser's first name is shown as the trust anchor.
- **Places update only when the organiser taps Show or Update**, never live when someone saves (PSYCH finding 4, AUDIT M4).
- **7-day auto-delete** from plan creation (`PLAN_TTL_MS` in `src/core/engine.ts`).
- **Hand-added places are capped at 5 per plan** and get the same reply whether or not they fit (AUDIT B1). The organiser can still probe a little; disclosed on About and in `docs/PRIVACY.md` row 4b.
- **No "vote without the filter" button** in the nothing-fits state (from AUDIT B2): it would show excluded places, which `SPEC.md` rule 3 forbids.
- **`.npmrc` sets `legacy-peer-deps=true`.** npm 10 crashes resolving `convex`'s optional peer dependencies (`Cannot read properties of null (reading 'edgesOut')`); the workflow's `npm ci` reads `.npmrc` too.
- **`convex/_generated/` is hand-written** (the generic form `npx convex codegen` produces) because codegen needs a deployment. `npx convex deploy` regenerates it.

- **Psychologist site review applied** (`docs/reviews/PSYCH-SITE-REVIEW.md`, CHANGES 11): late members are told before the form that the shown places don't include them yet; voting without answering saves an empty answer that never flags an update; "Update places" only appears when it would change the places, and an update that changes nothing keeps votes; the sample's Drew demo shows the organiser's update step and the inference honestly; server-less copies say so on plan links; Lock needs a confirm; About no longer claims "no free text to leak"; minor wording fixes. MINOR 8 (warnings key to declared size) is handled with an extra line in the organiser's "Show anyway" confirm rather than a member-facing count.

- **Security review applied** (`docs/reviews/SECURITY-REVIEW.md`, CHANGES 14). Private links are checked before they are kept (B1). No cap on answers (M1). The "would update change the places" flag was removed, a first showing needs 3 answers in groups over 3, and **an update needs at least two people's answers to have changed** (M2): a single late answer waits for a second, which members are told. Avoid words are cleaned and labels no longer decide a whole-plan failure (M3). All ten minors fixed or documented (m6 and m11 documented in `docs/PRIVACY.md`). Reverse the two-change rule: `MIN_CHANGES_TO_UPDATE` in `src/core/service.ts`.
- **The shared time is shown at every group size.** It is the one pooled value the group sees; `docs/PRIVACY.md` row 17.

- **Group-chat agent (F8, `IMESSAGE.md`): I2 changed per `docs/PSYCH-IMESSAGE.md`.** Private texts follow the group intro by a minute, staggered; the first asks only about time, then spending, then food, one each, only after a reply; no tapbacks in the group (receipts only in private threads); stop is confirmed privately; "Options updated." waits 10 minutes, needs two changed answers, and is dropped in groups of 3 or fewer. A private message that names another member is not used. Full list in `docs/SPEC-IMESSAGE.md` section 9.
- **Agent wording is fixed templates** (`src/agent/words.ts`); a model, when configured, only reads free text into a validated entry.

- **Agent wording reviewed twice** (`docs/reviews/VOICE-CHECK.md`, opus, 3.5/5 before fixes; `docs/reviews/PSYCH-AGENT-REVIEW.md`, CHANGES 19). Applied: "who can see" no longer says "only me" (texts pass through the line's service and, if set, a model); corrections and refused plan names go privately; no per-place reasons; a menu caution and price legend under the places; late food changes tell the person to check the menu; noPlan says what Defuse is; one question at a time with "Optional:" after "nothing". Not re-scored after the fixes.
- **Relay pick: Sendblue**, about $100 a month, from search snippets only (`docs/IMESSAGE-COSTS.md`); several API fields are unconfirmed and isolated in `src/agent/transports/sendblue.ts`.

- **Places are picked in a per-plan order members can't compute** (seeded from the organiser key's hash), not "the three cheapest". The old rule made the shown list a lookup table of the group's limits for anyone holding the public venue list (raised in `launch/VERDICT.md`). Reverse: drop the `seed` argument in `computePublish`.
- **"Grok Bot" stays named in the README and the deck's background line.** HANDOFF rule 9 forbids mentioning *other* projects or competitors; Grok Bot is the platform Defuse itself was built on at the event, and F6 keeps the templates as a second front door. The psych launch review (M7) read it the other way; Ryan can strip it if he disagrees.
- **Sample demo:** Drew answers "no pizza" and Casey changes to a 5-minute walk, so one place is swapped for another after the update (with seeded picking, "no dairy" no longer changed the shown places).

- **Launch kit reviewed** by the psychologist (`docs/reviews/PSYCH-LAUNCH-REVIEW.md`, CHANGES 12) and an opus critic (`docs/reviews/DECK-CRITIC.md`). Applied: no hand-raise in the stage script; allergy line next to "nobody has to say"; "sample", never "live"; the demo slide shows the actual before/after list (one place swapped); the numbers slide leads with the 65% worst first-pass catch; "the web link costs $0"; the ask is "3 to 5 groups, one real meetup this month". Kept the deck's slide order as HANDOFF lists it (the critic suggested putting the feeling first).
- **Accessibility audit** (`docs/reviews/A11Y-REVIEW.md`): blocker and majors fixed (skip link, focus and titles on route changes, labelled per-place buttons, control borders at 3:1, pressed buttons instead of half-built tabs, dark-mode contrast). Not tested with a real screen reader.

- **Grok Bot template fixes (F6, verified by reading):** Manager now states SPEC rule 6 (no pooled values with 3 or fewer) and rule 7b (post nothing if the Leak Checker can't run); Intake no longer says "nobody else will see this" (the platform can) and adds the allergy line. The published templates on x.ai still have the old text.

- **A product name in the briefs.** `HANDOFF.md` (F8) and `IMESSAGE.md` quote Ryan's own words, which name another product. Rule 9 covers what judges and the public see (deck, site, README, write-up); these briefs are Ryan's, so I left his words as written. The repo is public: remove the name from both briefs if you want it gone (flagged by `docs/reviews/CONSISTENCY.md` #7).

- **Built the organiser half of the "both" version** (`docs/next/grok-bot-both.md`): an organiser HTTP API on the backend, a stdlib `defuse_api.py`, and a sixth template `bots/6-organiser.md`. It lets the hackathon's bot platform drive the web product without seeing any answers. Not published as a template; needs the Convex deployment.

- **Second security review applied** (`docs/reviews/SECURITY-REVIEW-2.md`). The agent derives keys from `AGENT_KEY_SECRET` instead of storing them, and the relay stays off without a secret of 32+ characters (M2); the webhook secret must be 24+ characters and is compared in constant time (M4); the organiser API accepts JSON only (m7); relay messages without a handle are deduplicated on their own fields (m6); the Mac runner's files are owner-only and purged after 7 days (m9); caps on first texts per hour and plans per group per day; "stop" scrubs the number from every record except the stop list (M3).
- **PRO-BAR B2: updates publish on the hour.** When the organiser taps Update places, the update waits for the next full hour (`nextFullHour` in `src/core/time.ts`; Convex runs it with the scheduler, sample mode with a 20-second timer). The group-chat agent's "Options updated." goes out at the first full hour at least 10 minutes after the first late change. One hour is my pick: long enough that "someone said done in the chat" and "the list changed" stop lining up to the minute, short enough for a same-day plan. Reverse: `nextFullHour`. The change notice now reads "The places changed, so votes were reset. Please vote again." (or "The places changed." when nobody had voted) and never names the organiser. The sample no longer narrates whose answer changed the list.
- **Vote counts are the organiser's only** (PRO-BAR minor). The group link's view no longer carries counts; members see "Most votes so far" on a place once two or more votes are in and one place leads. The organiser sees counts and "N of M voted". Locking before everyone voted asks "N of M have voted so far. Lock this place now?" with [Wait for votes] first. The final card says "Picked by the group's vote." when the locked place led.

- **Per-plan chat preview (PRO-BAR step 3): served by the backend at `/p/<groupKey>`.** Pages can't render per-plan tags and the routes are hash routes, so the backend's HTTP side (`convex/http.ts`, `src/core/preview.ts`) returns a tiny page with `og:title` "{title} · {days}", the M5 description, the static `og.png`, and a redirect to `#/g/<groupKey>`. The organiser's copy button now copies a ready-made message with that link. Costs: the link's domain is the backend's (`<name>.convex.site`), not `rding.dev`, until a custom domain is set on the Convex project; and the group key now appears in a URL path, so the backend's request logs can hold it (the operator could already read everything; member and organiser keys stay in fragments). Checked with convex-test's fetch, not curl: the live host is refused by this session's proxy. Reverse: `shareLink` in `web/src/util.ts`.
- **The copied message says "(the group doesn't see your answers)"**, not PRO-BAR's "(only you see your answers)": the operator can read answers, and B1 forbids that promise. Same reason the M3 skip line will say "The group doesn't see what you pick."

## Not done as worded

- **Step 5, "Pages run is green":** it is (runs 9 onward, except two transient deploy-step failures that the next push cleared). The published URL itself can't be opened from this session (the network proxy refuses `www.rding.dev` and `github.io`), so the live page was not loaded here; the same `site/` build is tested locally under `/defuse` by `scripts/e2e.mjs`.
- **IMESSAGE.md I6, relay:** the docs and pricing pages couldn't be fetched from this session (only search snippets), so the adapter is written against quoted field names, with the unconfirmed ones marked. A live sandbox send must confirm them.
- **IMESSAGE.md I6, Mac bridge:** ported to Node (`src/agent/transports/mac.ts`, `imessage/mac/run.ts`) instead of patching `imessage/bridge.py`, so it runs the shared agent (I3). Tested against a fake `chat.db`; only a real Mac can verify AppleScript sending, Full Disk Access and tapback guids. The Python bridge is left as it was.

- **Ryan's "prove the real flow end to end against the live site or backend":** not possible from the cloud session. Its network proxy refuses `calculating-dinosaur-33.convex.cloud`, `calculating-dinosaur-33.convex.site` and `www.rding.dev` (HTTP 403, `connect_rejected`), so neither the live site nor the backend could be opened. What is checked instead: the same functions on convex-test's mock backend, the browser flow in sample mode (same service code), and the live build's wording (no sample banner when `PUBLIC_CONVEX_URL` is set). **Needs Ryan:** create a plan on the live site, open the group link in a private window as a second person, answer, vote, lock, delete.
- **Step 6, real-flow test in a browser (earlier).** No Convex deployment existed then, and `npx convex dev` in local mode could not download its backend (GitHub's API is blocked from this session). The real backend functions are tested on convex-test's mock backend (`test/backend.test.ts`); the browser flow is tested in sample mode, which runs the same `src/core/service.ts`. The Convex client wiring in `web/src/backend.ts` has not run against a live deployment.

## Needs Ryan

- **Done (Ryan, 2026-11-28 morning):** Convex project `defuse`, production deployment `calculating-dinosaur-33`, deploy key and `PUBLIC_CONVEX_URL` set, `SITE_URL` set; every push to `finish` now deploys the backend and builds the site in live mode. The steps below are kept for anyone running their own copy.
- ~~**A Convex project** for the real multi-phone site.~~ On your machine, in the repo:
  ```
  npm ci
  npx convex login
  npx convex deploy            # first run creates the project; copy the deployment URL it prints (https://<name>.convex.cloud)
  ```
  Then in the Convex dashboard: Settings → Deploy keys → generate a **production deploy key**. On GitHub (repo Settings → Secrets and variables → Actions): add the secret `CONVEX_DEPLOY_KEY` with that key, and the variable `PUBLIC_CONVEX_URL` with the deployment URL. The next push to `finish` deploys the backend and builds the site in live mode.
- **A real test with a real group** of friends who agreed to it (web link first; then the group-chat agent).
- **For the group-chat agent:** a line (a relay account, see `docs/IMESSAGE-COSTS.md`, or a Mac and an Apple ID that can stay on), a model key in the backend environment if you want free-text reading beyond the plain parser, and the first real group test.
- **Paste the updated `bots/1-manager.md` and `bots/2-intake.md` into the published Grok Bot templates** (the links in the README), if you want the second front door to match.
- **Optional: run the tests in CI.** HANDOFF rule 6 kept me out of `.github/workflows/`. To fail a deploy when tests fail, in `.github/workflows/site.yml` change the build step's script so `npm ci` is followed by the tests:
  ```yaml
            npm ci
            npm run typecheck
            npm test
  ```
  (insert the last two lines right after the existing `npm ci` line inside `if … then`).
- **Venue facts:** check each place's current hours and a typical price, and Moffitt's status (`data/VENUES-SOURCES.md`). This session could not reach any venue site.
