**Verdict: no.** The finished product (web link + group-chat agent, Grok Bot optional) probably would not have won: roughly 1 in 10 for Best Student Use Case, under 1 in 20 for Best Overall.
It is a better product than the one you demoed and a worse entry: its best decision (no model in the core, the five templates kept "unchanged" as a side door) takes the sponsor's product out of everything a judge sees.
The version that serves both keeps members on the link and puts Grok Bot on the organiser's side and on the venue data, where a model helps and can't leak. Outside a hackathon nothing is proven: no real person has used it.

*Update 05:20 PST: the pick rule in section 3 has since changed: places are now taken in a per-plan order seeded from the organiser key's hash, not the three cheapest (`src/core/venues.ts` `chooseOptions`), so the shown list is no longer a lookup table for members. The rest stands.*

*Update 17:30 PST (lane D6 fact-check): what has changed since this was written. (1) "Plan the next one" with opt-in answers remembered on the phone is built, so section 3's "That isn't built (F7)" is out of date for remembering answers; recurring plans are still not built. (2) An independent reviewer ran the flow end to end on the live backend; it found a HIGH timing leak (update frames sent to the group page on every save), since fixed, plus rate limits and smaller fixes (`docs/DECISIONS.md`, "Live review"). Still no real group. (3) The test count is now in the 160s and the red team is larger; see `docs/AUDIT.md` for the current numbers. The verdict stands: a better product, a weaker entry for a sponsor's prize.*

*Private, not linked from the site. Written 2026-11-28 ~05:00 PST from `finish`; `npx vitest run`: 82 tests, all green.*

## 1. Would it have won?

No. The odds are judgment, not data. I found no public page for the Berkeley x Stanford event, so its rubric is unverified, and I'm taking your premise that judges reward Grok Bot use.

- **The sponsor wants students on Grok Bot.** SpaceXAI runs campus Grok Bot build nights (https://www.princeton.edu/events/2026/spacexai-x-hackprinceton-grok-bot-build-night; at UC Davis attendees were offered a month of Cursor Pro with Grok Bot included, https://luma.com/bqjdbblj). "You don't need Grok Bot" works against why the event exists.
- **Your best evidence argues against a model in the group path.** On adversarial leaks it had never seen, the leak check caught 86%, 65% and 67% on first pass (`docs/AUDIT.md`). Honest translation for a judge: "free text from a model gets past our checker about a third of the time, so we removed the model." That's correct engineering, and it doesn't win a Grok prize.
- **What's better than the original:** no member account, deterministic, tested, auto-delete, a published threat model, opens on a judge's phone. The original's fatal flaw, every member needing Grok Bot (a Premium feature at $30/month per https://x.ai/pricing), goes away.
- **The demo moment got weaker.** Your 15:31 judge's pick (a judge joins with secret limits and the options change) now waits for the organiser to tap Update, needs two changed answers, and holds 10 minutes in the agent. That's right for privacy and dead on stage.
- **Today: deployed, unproven.** (Updated 06:30 PST.) Ryan deployed the backend, so the live site is in live mode, but nobody has run a real multi-phone plan on it yet (17:00 update: an independent reviewer has now run the flow end to end on the live backend and found one HIGH leak, since fixed; still no real group), and the agent has never sent a real iMessage.

At that event the original five-bot version probably had better odds than this one.

## 2. The version that serves both

Rule: **Grok Bot works only with the organiser and public data. Code handles everything that touches a private limit.**

| On Grok Bot | Not on Grok Bot |
|---|---|
| **Organiser bot** (only the organiser needs Grok Bot): "plan a 61B session Thursday near Soda". From its computer it creates the plan through the backend's HTTP API, posts the link to the group, and later posts the locked plan and calendar file. | Members: the link only. No account, no install. |
| **Venue Scout** (offline, sees no private data): checks hours and typical prices in Grok Bot's browser and writes `data/venues.json` entries with `source_url` and a checked date. | Pooling, filtering, the time window, the leak check: `src/core`, as is. |
| **Private reader** (optional): turns one person's free text ("broke this week, no shellfish, after 6") into an entry checked by `validateEntry`. The agent's `model` hook already does this. | Every word the group reads: closed lists and the `src/agent/words.ts` templates, never model text. |

**Demo:** (1) The organiser types one sentence to Grok Bot and the link lands in a phone group chat. (2) A judge opens it on their own phone and privately taps a budget band and "no dairy". (3) The organiser taps Update; one place drops off, another appears, and nobody can say why. (4) The Venue Scout checks one place live, with its source, which is why the price says "checked" and not "estimate". (5) One slide: "Our checker misses about a third of leaks it hasn't seen, so Grok never writes to the group." The red team becomes the reason Grok sits where it does, which a sponsor's judges can reward as responsible use.

## 3. What it needs to matter outside a hackathon

- **Distribution.** An organiser pastes a link into a group chat, the same loop Partiful grew on: "one link" for Apple and non-Apple guests (https://apps.apple.com/us/app/id1662982304). But every Partiful invite is a page that shows other people the product, and a Defuse plan is meant to be invisible. Nobody screenshots it, so growth has to come from organisers coming back.
- **First 50 groups.** Your four teammates' own groups give maybe 10 to 15. The rest come from people who organise for a living: TAs and project leads in big project courses, club officers, RAs. Pitch them "end the 40-message restaurant argument", not privacy.
- **Retention.** Food meetups are occasional and study sessions are weekly. Week two needs recurring plans that remember answers on the phone. That isn't built (F7), and `docs/PSYCH-RESEARCH.md` calls re-entry a certain week-two drop. Without it, expect one use per group.
- **Small-group inference is the core problem.** Real groups are 2 to 5 people, where the privacy is weakest, and the pick rule makes it worse. I ran `chooseOptions` on the current `data/venues.json` (21 places, being expanded as I write). With no limits, or with a $10 or $15 band, the group always sees the same Top Dog, Café Milano and Sweetheart Café, because the rule always takes the three cheapest places that fit. Vegetarian or dairy swaps in Sliver, and halal leaves one burger place. The shown list is a lookup table any member can learn. Budget stays private only because the cheapest places always win, so a group with money never gets a real restaurant. Fix: many more places per area, and pick at random among the places that fit, seeded per plan.
- **Trust.** `rding.dev/defuse` is a personal domain, and the agent's first private text says "that's how I have your number." The organiser's name is the only trust anchor. The 60% reply target in `docs/SPEC-IMESSAGE.md` is untested.
- **Cost.** The web product costs $0 (Pages plus Convex free tier). The agent costs about $100 a month for a Sendblue line, a figure from search snippets only (`docs/IMESSAGE-COSTS.md`), or a Mac left on. That spend isn't justified until groups come back to the web product.
- **Campuses.** Each needs checked local venue data: the Venue Scout's job.
- **What kills it:** (a) someone hid an allergy, the group trusted "works for everyone", and that person reacts; (b) one "they figured out it was me" story in a group of three; (c) general text-message agents doing private intake. Instinct already runs an iMessage group agent that friends can use without an account, walled off from each person's own agent (https://techcrunch.com/2026/10/05/instinct-brings-its-ai-agent-to-group-chats-even-for-friends-without-an-account/), and TechCrunch keeps a running list of agents that live in your texts (https://techcrunch.com/2026/10/24/all-the-ai-agents-that-can-live-in-your-text-messages/). Defuse's edge has to be enforced no-leak rules with a measured red team, not "an agent in your chat"; (d) organisers find the Show/Update/two-change rules confusing and go back to arguing in the chat.

## 4. Weaknesses now, and what to do next

**Three biggest weaknesses**
1. **No real user, live system unproven.** The Convex backend is deployed (since the morning of 2026-11-28), but this session couldn't reach it, so `web/src/backend.ts` has not been seen talking to it. No iMessage has been sent. All 82 tests (140 when re-run 17:10 PST 28 Nov) run against mocks and a fake `chat.db`.
2. **Venue data can't yet carry the promise.** Of 21 places, 9 still have no source link and 14 prices are estimates. (Relay update, 15:20 PST: now 30 places, 9 without a source and 16 price estimates. Re-counted 17:10 PST: 38 places, 9 without a source, 21 price estimates.) The pick rule turns the list into a readable signal (section 3).
3. **Privacy is weakest at the group sizes people actually have, and the operator sees everything.** Groups of 2 and 3 are disclosed as unprotected or partly protected. Answers sit in Convex as plain JSON. The timing fixes (organiser-gated updates, the two-change rule, delays) add friction no real organiser has tried.

**Next, in order**
1. **Deploy and run one real plan this week** (the commands are under "Needs Ryan" in `docs/DECISIONS.md`): your own friend group, web link only. Record how many of the invited answered, minutes to lock, whether anyone asked "who can see this?", and, in a private follow-up, whether anyone guessed someone's answer.
2. **Catalogue and pick rule:** 30 or more Berkeley places, each with a source and a checked date, gathered with Grok Bot's Venue Scout, and a random pick among the places that fit. This addresses weaknesses 2 and 3 and gives your portfolio the Grok Bot half of the "both" version.
3. **One real iMessage send from a Mac ($0)** with the same group. Pay for a relay only if that group runs a second plan without being asked.

*Sources note: techcrunch.com and x.ai don't resolve from this session, so facts linked there come from search-result text for those exact URLs, not from reading the pages. Check them before you quote them.*
