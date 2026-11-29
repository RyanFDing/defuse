<h1 align="center">defuse.</h1>

<p align="center">
  <b>Plan the meetup. Keep the awkward part out of the group chat.</b><br>
  One link for your group chat. Everyone says privately what to plan around: budget, food, time.<br>
  The group only sees places that work for everyone. Nobody has to announce their budget or the foods they skip.<br>
  <i>If an allergy is serious, still tell the group or the restaurant: Defuse can only filter what you tell it.</i>
</p>

> **Status, honestly.** The backend is deployed on Convex, and every push to `finish` builds the site in live mode, so a plan made at rding.dev/defuse opens on other phones. The multi-phone flow is tested on a mock backend (140 tests, `npm test`) and in the browser in sample mode (`npm run e2e`, 54 checks), not yet end to end on the live site. The `#/sample` page is a fictional, in-browser run; its people are made up. To run your own copy, see [Run your own copy](#run-your-own-copy-for-free). The group-chat agent **runs in the simulator; iMessage hookup needs a line**. Venue prices, hours and walk times are estimates.

<p align="center">
  <a href="https://www.rding.dev/defuse/"><b>Open the site</b></a> ·
  <a href="https://www.rding.dev/defuse/#/sample">See a fictional group plan</a> ·
  <a href="https://www.rding.dev/defuse/#/sim">Try the group-chat agent (simulator)</a> ·
  <a href="https://www.rding.dev/defuse/launch/deck/">Pitch deck</a>
</p>

<p align="center">
  <img src="docs/screens/phone-03-member-first-screen.png" width="24%" alt="A member's first screen: answer privately">
  <img src="docs/screens/phone-04-member-form.png" width="24%" alt="The private form">
  <img src="docs/screens/phone-02-sample-group.png" width="24%" alt="What the group sees: places that work for everyone">
  <img src="docs/screens/phone-11-final-plan.png" width="24%" alt="The final plan with a calendar file">
</p>


## What it is

Every student group plans around food. Someone can't afford the place, can't eat half the menu, or would rather not explain. Nobody says it, the thread drags on, and someone ends up uncomfortable or quietly skips.

Defuse makes every limit count without anyone saying it:

1. **The organiser** starts a plan (three fields) and pastes one link into the group chat.
2. **Each person** opens it on their phone and privately enters what to plan around: when they're free, how much they'd like to spend (bands, not a number), anything they can't or won't eat, how far they'll walk. One question per screen. Everything is optional. No account, no app.
3. **The group** sees only places near UC Berkeley that fit everyone, votes, and gets the final plan with an **Add to calendar** file. No names next to answers, no budgets, no reasons, nothing about what was left out.

The same planner also works as a **bot you add to a group chat**: it posts in the group, asks each person privately (one question at a time), and posts places that fit everyone. Today that runs in the [simulator](https://www.rding.dev/defuse/#/sim); see [`docs/IMESSAGE-SETUP.md`](docs/IMESSAGE-SETUP.md) to connect a real line.

## How a group uses it

| Who | Does | Sees |
|---|---|---|
| Organiser | Starts a plan (days from today to 6 days ahead), copies a ready-made message with the group link, answers privately, taps **Show places to the group** when enough people have answered, later **Lock this place** | How many have answered (never who or what), the places, the vote counts |
| Member | Taps the link, reads one line about who sees what, answers one question per screen (times, money, food, walk), votes. Can tick "Remember my budget, food and distance on this phone" so their next plan reuses spending, food and walk from that phone only | Their own answers (editable, deletable), the places, the plan |
| Everyone | — | Places that fit everyone, the time, the final plan and calendar file (vote counts are the organiser's only) |

Places only change when the organiser taps **Update places**, and only once at least two people's answers have changed, so a change can't be pinned on one person. The update then publishes at the first full hour at least 10 minutes after the organiser taps **Update places**. The group sees "The places changed. Please vote on the new list." and never a name.

Prices: groups of 3 or fewer see no price tiers (free places still say Free). Groups of 4 or more always see $, $$ and $$$ tiers (hiding an all-$ list would itself be a signal). Money answers are Free, $10 or less, $15 or less, $25 or less, or Any price. All prices are estimates. The final card says "Most votes in the group." only when more than half the group voted for it, counting only people who answered, otherwise "Locked by {organiser}."

## Honest privacy limits

The full threat model, row by row with the code that enforces each line, is in [`docs/PRIVACY.md`](docs/PRIVACY.md). The short version:

- **Built:** nobody in the group can read anyone's answers; the group page has no names, numbers, reasons or vote counts (counts go to the organiser only); every group-visible text passes a leak check before it's published, and if the check can't run nothing is shown; plans and answers delete themselves after 7 days; anyone can delete their own answers; private links are 128-bit random keys and the server stores only their hashes.
- **Allergies:** Defuse can only filter what people tell it, and menus change. For a serious allergy, still tell the group or the restaurant. The product never says "safe".
- **Group link and logs:** with the backend, the link the organiser shares is the backend's `/p/<groupKey>` preview page (plan title and days show in the chat preview), which then opens the plan. So the group key passes through the backend's request logs. Member and organiser keys never do.
- **Remembered answers:** if a person ticks "Remember my budget, food and distance on this phone", spending, food and walk answers are kept in that browser only.
- **Not protected, and the interface says so:** with two people (and sometimes three) the places that show up can hint at the other person's answers; the site's operator can read answers in the database; Defuse can only filter what people tell it, so a hidden allergy can't be filtered and the product never says "safe"; venue data are estimates.

The leak check was red-teamed with 979 leaky and 672 clean messages across fourteen sets; on hard text it had never seen, it now catches 4 to 9 leaks in 10 on first pass, and wrongly blocks about 1 in 16 everyday chat messages (more when a message is built to look like a limit), which then just are not posted ([`docs/AUDIT.md`](docs/AUDIT.md), [`docs/lanes/D3.md`](docs/lanes/D3.md)). On the web page that's a second line of defence: group text is built only from place names and fixed labels.

## Run your own copy for free

You need Node 22 and a free [Convex](https://convex.dev) account.

```bash
git clone https://github.com/RyanFDing/defuse.git && cd defuse
npm ci                 # .npmrc sets legacy-peer-deps
npm test               # 140 tests: core, parity with the Python, red team, backend on a mock Convex, the agent
npm run dev            # the site at http://localhost:5173 in sample mode (no backend, nothing leaves the browser)
```

To run it for real:

```bash
npx convex login
npx convex deploy      # creates the backend; prints https://<name>.convex.cloud
PUBLIC_CONVEX_URL=https://<name>.convex.cloud npm run build:site   # static site in site/, host it anywhere
```

On GitHub Pages, `.github/workflows/site.yml` does this on every push: add the repo secret `CONVEX_DEPLOY_KEY` (Convex dashboard → Settings → Deploy keys) and the repo variable `PUBLIC_CONVEX_URL`. Hosting and the backend fit in free tiers; the core uses no AI model, so there is nothing to pay per plan.

Other commands: `npm run typecheck`, `npm run e2e` (a headless walk of every flow at phone size; start `npm run serve:site` first), `npm run build:mac` (the group-chat agent for a Mac; see [`docs/IMESSAGE-SETUP.md`](docs/IMESSAGE-SETUP.md)).

## How it's built

| Part | Where | Notes |
|---|---|---|
| Core rules | `src/core/` | Pooling, venue filter, shared time, leak check, publishing, calendar file. Plain functions, no model. The TypeScript port is proven equal to the original Python (`pool.py`, `filter_venues.py`, `leakcheck.py`) on `example/` and 300 random cases. |
| Backend | `convex/` over `src/core/service.ts` | Every call takes the caller's own key and finds rows by its hash. Hourly purge of expired plans. |
| Site | `web/` (Preact + Vite) → `site/` | Phone-first. Live mode talks to the backend; sample mode runs the same service in the browser. |
| Organiser API | `convex/http.ts`, `defuse_api.py` | Lets a script or a Grok Bot organiser start a plan, check the count, show places and lock one, with the organiser key only. |
| Group-chat agent | `src/agent/` | Text in, bubbles out. Transports: simulator, Mac (`imessage/mac/`), relay (`src/agent/transports/sendblue.ts` on Convex). |
| Venues | `data/venues.json` | A small curated list near campus plus free campus spots; organisers can add places. Unconfirmed values are labelled estimates ([`data/VENUES-SOURCES.md`](data/VENUES-SOURCES.md)). |

Decisions and what's waiting on a person are in [`docs/DECISIONS.md`](docs/DECISIONS.md). The product spec is [`docs/SPEC-WEB.md`](docs/SPEC-WEB.md); the agent's is [`docs/SPEC-IMESSAGE.md`](docs/SPEC-IMESSAGE.md).

## The Grok Bot templates (the hackathon version)

Defuse started at the Berkeley x Stanford Grok Bot Hackathon (Nov 19, 2026, track Best Student Use Case) as five Grok Bot templates: Manager, Intake, Venue Scout, Scheduler and Leak Checker. They still work as a second front door for people who use Grok Bot; the web product doesn't depend on them.

| Bot | Template |
|---|---|
| Defuse Manager | [x.ai/bot/7CjzM6TXBdIC9V3iGZtN2](https://x.ai/bot/7CjzM6TXBdIC9V3iGZtN2) |
| Defuse Intake | [x.ai/bot/AaJU8T-TamXRhTq5PPZhl](https://x.ai/bot/AaJU8T-TamXRhTq5PPZhl) |
| Defuse Venue Scout | [x.ai/bot/qHLhEyaXdHSSSVH-Ck0EC](https://x.ai/bot/qHLhEyaXdHSSSVH-Ck0EC) |
| Defuse Scheduler | [x.ai/bot/_ExVWIJd7JkV0F2JdZUhW](https://x.ai/bot/_ExVWIJd7JkV0F2JdZUhW) |
| Defuse Leak Checker | [x.ai/bot/uEsQrxJg7LTdtOZ8ZeQeQ](https://x.ai/bot/uEsQrxJg7LTdtOZ8ZeQeQ) |

New since the event: **Defuse Organiser** ([`bots/6-organiser.md`](bots/6-organiser.md), not yet published as a template). Only the organiser uses Grok Bot: it starts a web plan through the backend's organiser API with [`defuse_api.py`](defuse_api.py) and posts the link; members just use the link, and the bot never sees anyone's answers.

Setup: [`INSTALL.md`](INSTALL.md). Prompts: `bots/`. The hackathon demo page is [`demo/index.html`](demo/index.html) (a recorded sample run) and the video is [here](https://youtu.be/kzFrdj0pZvY). In that setting the bots write free text, so the leak check matters more and is weaker; see `docs/AUDIT.md`.

```bash
python3 pool.py example/private/ -o pooled.json --check   # pool limits, no names
python3 filter_venues.py pooled.json venues.json           # keep only places that fit
python3 leakcheck.py example/bad.txt example/private/      # → FAIL
python3 leakcheck.py example/good.txt example/private/     # → PASS
```

The people in `example/`, the sample run and the simulator are fictional.

## Team

Ryan Ding · Sriram Joshi · Tushar Mehta · Adi Dwivedi, UC Berkeley

<p align="center"><img src="docs/readme/mark.png" width="56" alt="Defuse mark"></p>
