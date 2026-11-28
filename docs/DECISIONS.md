# Decisions

Defaults taken while Ryan was away. Each is built to be easy to reverse.

## For Ryan to review

- **Psychologist runs as a general-purpose subagent, not as `fable`.** `.claude/agents/psychologist.md` names `model: fable`, which HANDOFF rule 12 forbids, and the agent type is not registered in cloud sessions. Every psychologist run uses that file verbatim as the brief, on `sonnet` (research, review) or `opus` (final audits). The "vault copy" step is skipped: there is no `~/vault` in a cloud session.
- **Real first names removed from sample limits.** `demo/index.html:283-287`, `imessage/bridge.py` selftest and `imessage/config.example.json` put budgets, allergies and diets next to the team's real first names. Renamed to the fictional Alex / Blake / Casey (HANDOFF rule 7). The demo's narrative text is otherwise unchanged.

- **Venue data is the hackathon list, labelled as estimates.** This session's network reaches only package registries and GitHub, so no menu, hours page or map could be fetched (`data/VENUES-SOURCES.md`). `data/venues.json` keeps 7 of the 9 hackathon places plus 2 free campus spots; every price, hour and walk time shows "(estimate)" in the app. Free Speech Movement Café (Moffitt may be closed for renovation) and Tako Sushi (no street number) were left out. Reverse: edit `data/venues.json`.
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

## Not done as worded

- **Step 6, real-flow test in a browser.** No Convex deployment exists, and `npx convex dev` in local mode could not download its backend (GitHub's API is blocked from this session). The real backend functions are tested on convex-test's mock backend (`test/backend.test.ts`); the browser flow is tested in sample mode, which runs the same `src/core/service.ts`. The Convex client wiring in `web/src/backend.ts` has not run against a live deployment.

## Needs Ryan

(see below as it fills in)
