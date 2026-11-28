**Verdict: no.** The finished product (web link + group-chat agent, Grok Bot optional) probably would not have won: roughly 1 in 10 for Best Student Use Case, under 1 in 20 for Best Overall.
It is a better product than the one you demoed and a worse entry: its best decision (no model in the core, the five templates kept "unchanged" as a side door) takes the sponsor's product out of everything a judge sees.
The version that serves both keeps members on the link and puts Grok Bot on the organiser's side and on the venue data, where a model helps and can't leak. Outside a hackathon nothing is proven: no real person has used it yet.

*Private analysis for Ryan. Not linked from the site. Written 2026-11-28 from branch `finish`; `npx vitest run`: 9 files, 81 tests, all green.*

## 1. Would the finished product have won?

Probably not. These odds are judgment, not data. I found no public page for the Berkeley x Stanford event, so its rubric is unverified. I'm taking your premise that judges reward Grok Bot use.

- **The sponsor is there to get students onto Grok Bot.** SpaceXAI runs campus Grok Bot build nights (Princeton: https://www.princeton.edu/events/2026/spacexai-x-hackprinceton-grok-bot-build-night; UC Davis, where attendees were offered a month of Cursor Pro with Grok Bot included: https://luma.com/bqjdbblj). A pitch that says "you don't need Grok Bot" works against the reason the event exists.
- **The strongest number in the repo argues against putting a model in the group path.** On leaky messages it had never seen, written by someone trying to slip past it, the leak check caught 86%, 65% and 67% on its first pass (`docs/AUDIT.md`). Its fixes then reached 100% on those sets, which says nothing about new text. A judge hears "free text from Grok gets past our checker about a third of the time, so we took Grok out." That is honest and correct. It doesn't win a Grok prize.
- **What it does better than the original:** members need no account, it is deterministic, it is tested, it deletes data, it publishes its threat model, and a judge could open it on a phone. That would play well on "real use case", and the original's weak point (every member needs Grok Bot, listed on xAI's $30/month Premium tier per https://x.ai/pricing) goes away.
- **Its demo moment is weaker than it was.** Your 15:31 judge's pick (a judge joins with secret limits and the options change) now waits for the organiser to tap Update, needs two changed answers, and holds 10 minutes in the agent. That is right for privacy and dead on stage.
- **The finished product does nothing in Berkeley today.** Shown live, it would fall back to sample mode (no Convex deployment), and the agent has never sent a real iMessage.

The original five-template version probably had better odds at that event than the finished one, because it was a multi-agent Grok Bot showcase with a social use case. Which version is the better product is a separate question.

## 2. The version that would have served both

Rule: **Grok Bot works where only the organiser or public data is involved. Code handles everything that touches a private limit.**

| Runs on Grok Bot | Does not run on Grok Bot |
|---|---|
| **Organiser bot** (one template, only the organiser needs Grok Bot): "plan a 61B session Thursday near Soda". It creates the plan through the backend's HTTP API from its computer, posts the link in the group, and posts the locked plan with the calendar file. | Members: the link only. No account, no install. |
| **Venue Scout** (offline, no private data): uses Grok Bot's browser to check hours and typical prices for Berkeley places and writes `data/venues.json` entries with `source_url` and a checked date. This fixes the biggest data hole (section 4). | Pooling, filtering, the time window, the leak check: `src/core`, unchanged. |
| **Private reader** (optional): reads one person's free text ("broke this week, no shellfish, after 6") into a structured entry, checked by the existing `validateEntry`. This is the `model` hook the agent already has. | Every word the group reads: closed lists and the `src/agent/words.ts` templates, never model text. |

**Demo (3 minutes):** (1) The organiser types one sentence to Grok Bot and the link lands in a phone group chat. (2) Split screen: a judge opens the link on their own phone and privately taps a budget band and "no dairy". (3) The organiser taps Update. A boba place drops off, a café appears, and nobody can say why. (4) Grok Bot's Venue Scout shows a live check of one place, with its source, which is why a price says "checked" and not "estimate". (5) One slide: "On leaky messages written to get past it, our checker caught about two thirds of the ones it had never seen, so Grok never writes to the group." That makes the red team a reason Grok is in the right place. Judges at a sponsor event reward responsible use of the sponsor's product.

## 3. What it would need to matter outside a hackathon

- **Distribution.** The loop is a link pasted into a group chat by an organiser, which is the loop Partiful grew on ("one link" for Apple and non-Apple guests: https://apps.apple.com/us/app/id1662982304). The difference is that every Partiful invite is a public page that recruits people, while every Defuse plan is meant to be invisible. Nobody screenshots it, so it won't spread itself. Growth has to come from organisers who use it again.
- **The first 50 groups.** You and three teammates are in maybe 10 to 15 real groups (project teams, clubs, house dinners). The other 35 come from people who organise for a living: TAs of big project courses (61B, 160, 169), club officers, RAs. Pitch the organiser ("stop the 40-message restaurant argument"), not privacy.
- **Retention.** Food meetups are occasional; study sessions are weekly. Week two needs recurring plans that remember answers on the device. That is not built (F7) and PSYCH-RESEARCH calls it "a certain cause of week-two drop". Without it, expect one use per group.
- **Small-group inference: the core problem.** Most real groups are 2 to 5 people, the range where the privacy is weakest, and the catalogue makes it worse. I ran `chooseOptions` on `data/venues.json`: with no limits the group always gets Top Dog, Café Milano and Sweetheart Café (the three cheapest). Budget bands of $10 or $15 change nothing. Vegetarian swaps Top Dog for Caffe Strada, dairy drops Sweetheart, vegan is the only way Chipotle shows up, and halal leaves only free spots. With 7 food places the shown list is a lookup table anyone in the group can learn in a week. Budget privacy comes from always picking the cheapest places, which also means a group with money never gets a real restaurant. You need 30 or more places per area, and a pick that doesn't always rank by cheapest (for example, random among places that fit, seeded per plan).
- **Trust in an unknown link or number.** `rding.dev/defuse` is a personal domain and the agent's first private text admits "that's how I have your number." The organiser's name is the only trust anchor. In a group the organiser barely knows, expect many people not to answer (the 60% reply target in SPEC-IMESSAGE is untested).
- **Cost.** The web product is $0 (Pages plus Convex free tier). The agent is about $100 a month for a Sendblue line, from search snippets only (`docs/IMESSAGE-COSTS.md`), or a Mac left on. That cost isn't justified before the web product shows people using it again.
- **Campus expansion.** The product depends on checked local venue data. That is manual work per campus, and it is where Grok Bot's Venue Scout earns its keep.
- **What kills it:** (a) a hidden allergy, the group trusts "works for everyone", someone reacts; (b) one "they figured out it was me" story in a group of three; (c) general text-message agents add private intake. Instinct already runs a group agent in iMessage that works for friends without an account and is walled off from each person's personal agent (https://techcrunch.com/2026/10/05/instinct-brings-its-ai-agent-to-group-chats-even-for-friends-without-an-account/), and TechCrunch keeps a running list of agents that live in text messages (https://techcrunch.com/2026/10/24/all-the-ai-agents-that-can-live-in-your-text-messages/). Defuse's edge has to be the verified no-leak rules and the measured red team, not "an agent in your chat"; (d) organisers find the Show/Update/two-change rules confusing and go back to arguing in the chat.

## 4. Three biggest weaknesses now, and the next three things

**Weaknesses**
1. **No real user and no live system.** No Convex deployment, so the site runs only in sample mode. `web/src/backend.ts` has never talked to a live backend. No iMessage has been sent. The 81 green tests run against mocks and a fake `chat.db`.
2. **The venue data can't carry the promise.** 9 places (7 food, 2 free), every price, hour and walk time an estimate, `source_url: null` on all nine. "Places that work for everyone" rests on unchecked numbers, and the small list makes the shown options readable (section 3).
3. **Privacy is weakest at the group sizes people actually have, and the operator sees everything.** Groups of 2 and 3 are disclosed as not or partly protected. Answers sit as plain JSON readable by whoever runs Convex. The fixes for timing leaks (organiser-gated updates, the two-change rule, delays) add friction that no real organiser has tried.

**Next, in order**
1. **Deploy and run one real plan this week** (commands in `docs/DECISIONS.md` "Needs Ryan"). Run it with your own friend group, web link only. Write down how many of the invited answered, minutes to lock, whether anyone asked "who can see this?", and in a private follow-up, whether anyone could guess someone's answer.
2. **Fix the catalogue with Grok Bot's Venue Scout:** 30 or more Berkeley places, each with a source link and a checked date, plus a non-cheapest pick rule. This one piece of work fixes weakness 2, lessens weakness 3, and is the Grok Bot part of the "both" version for your portfolio.
3. **One real iMessage send on a Mac ($0)** with the same group, before paying for any relay. Pay for Sendblue only if step 1's group runs a second plan unprompted.

*Sources note: techcrunch.com and x.ai don't resolve from this session, so the facts linked there come from search-result text for those exact URLs, not from reading the pages. Check them before quoting.*
