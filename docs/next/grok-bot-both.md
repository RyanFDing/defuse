# Next: the version that serves a Grok Bot hackathon and a real product

Status 2026-11-28: the organiser half is built (organiser HTTP API in `convex/http.ts`, `defuse_api.py`, `bots/6-organiser.md`, tested in `test/backend.test.ts`); the Venue Scout rewrite is not. From `launch/VERDICT.md` section 2.

## Rule
Grok Bot works only with the organiser and with public data. Code handles everything that touches a private limit. No model output ever reaches the group.

## Split
| On Grok Bot | Not on Grok Bot |
|---|---|
| **Organiser bot.** Only the organiser needs Grok Bot. "Plan a 61B session Thursday near Soda" → it creates the plan through the backend (a small HTTP endpoint over `src/core/service.ts` `createPlan`), posts the group link, and later posts the locked plan. It holds the organiser key, never a member key. | Members: the link only. No account, no install. |
| **Venue Scout.** Offline, sees no private data. Checks hours and typical prices in Grok Bot's browser and writes `data/venues.json` entries with `source_url` and a `checked` date, so labels can say "checked" instead of "estimate". | Pooling, filtering, the time window, the leak check: `src/core`, unchanged. |
| **Private reader** (optional, off by default). Turns one person's free text into an entry checked by `validateEntry`. The agent's `model` hook (`src/agent/model.ts`) already takes any OpenAI-compatible endpoint. If it's on, the person must be told before they type that their text goes to a model provider (the agent's "who can see" answer already says texts pass through the service). | Every word the group reads: closed lists and `src/agent/words.ts` templates. |

## Why the red team supports this
On leaks it had never seen, the leak check caught about two thirds on first pass (`docs/AUDIT.md`). So a model writing free text to the group is the risky part; a model reading one person's text into a validated form, or reading public venue pages, is not. That is the line this split draws.

## What to build
1. `convex/http.ts`: `POST /api/plans` (create, with keys made by the caller) and `POST /api/plans/lock`, authenticated by the organiser key. Reuse `svc.createPlan` and `svc.lockPlan`.
2. A Grok Bot "Defuse Organiser" template that calls them from its computer and posts the link.
3. The Venue Scout template rewritten to output the `data/venues.json` schema with sources.

## Demo (5 beats)
1. The organiser types one sentence to Grok Bot; the bot gives the organiser the link, and the organiser pastes it into the group chat (the bot never posts to the group).
2. A judge opens it on their phone and privately taps a budget band and a food.
3. Two answers change (the judge's and one teammate's); the organiser taps Update; a place is swapped and nothing says why. (Updates need two changed answers.)
4. The Venue Scout checks one place live, with its source.
5. One slide: our checker misses about a third of leaks it hasn't seen, so the model never writes to the group.
