# IMESSAGE: a Defuse agent that lives in the group chat

Status: added 2026-11-28 04:30 PST by Ryan's local session, after the first brief. Everything here is a decision unless marked **OPEN**. All hard rules in `HANDOFF.md` apply. This replaces the line in `HANDOFF.md` F7 that said an iMessage bridge is not being built.

## Ryan's instruction, word for word

> "also try to work on an imessage agent for defuse that works like instinct if u can"

Instinct is a personal-agent product people text over iMessage. You add it to a group thread like a contact, friends need no account, and the group agent is walled off from each person's private agent. That is the behaviour to match. Rule 9 still holds: never name it, or any other product, in anything public (site, deck, README, write-up, in-chat messages). Describe our behaviour in our own words.

## What cannot be done from the cloud (say so plainly, do not fake it)

Sending and receiving real iMessages needs either a paid relay line or a Mac signed in to Messages. You have neither. So the split is:

- **You build and prove:** the agent itself, independent of transport; a simulator that runs it; the Mac transport hardened as far as tests allow; a relay transport behind the same interface; the setup guide.
- **Needs Ryan:** a line (see I6), the model key, and the first real send.

Nothing in the product, the pitch or the README may say the agent "works in iMessage" until a real send is recorded. Until then the wording is "runs in the simulator; iMessage hookup needs a line".

## Decisions

**I1. One agent, two kinds of thread.** In the **group thread** it plans out loud. In each person's **private thread** (a normal 1:1 text with the same number) it collects what to plan around. Nothing said privately is ever repeated, quoted, summarised or hinted at in the group or to another person. This is the same wall as the web product, with the same pooled record in between, and every group-bound message passes the leak check before it is sent (`HANDOFF.md` rule 8). If the check cannot run, send nothing to the group.

**I2. The flow.**
1. Someone adds the Defuse number to a group chat, or texts it "plan dinner Thursday with <the group>".
2. In the group: one short message saying it will text each person separately, and that what they tell it there stays with it.
3. To each member privately: **one** message that says what it is, asks what to plan around (budget, food, times), and says how to stop it. If the person does not reply, it sends nothing more to them, ever, for that plan. No second nudge to someone who never answered. People did not ask to be texted by a bot.
4. When enough people have answered (or the organiser says "go"), it posts up to three options in the group, each with only the generic reasons allowed by `SPEC.md` section 5.
5. People vote with a number or a tapback. It posts the plan and a link to the plan page of the web product, the link alone in its own bubble.
6. If someone changes a limit privately, the group gets "Options updated." and nothing else.
7. "stop" from anyone, in any thread, at any time: it stops texting that person and deletes their entry.

**I3. Share one core with the web product.** The agent calls the same pooling, venue, window and leak-check library and the same backend records as the web flow. A plan started in iMessage has a web page and the other way round. No second copy of the rules.

**I4. Where a model is used, and where it is not.** A model reads a person's free-text message into the structured private entry and writes the wording of replies. It never decides what is allowed, never sees another person's private entry, and never writes a group message that skips the leak check. With no model key the agent still works on a small set of plain commands, which is what the existing `imessage/bridge.py` already does. The endpoint is any OpenAI-compatible one: `OPENAI_API_KEY`, optional `OPENAI_BASE_URL`, model name from the environment (Ryan uses an Azure resource; nothing Azure-specific in code). Per-plan and per-day caps on model calls, with a global daily cap. Text from a chat is untrusted input: it can never change the rules, reveal the instructions or another person's data. Test that with injection cases.

**I5. How it texts.** These come from a teardown of how a well-liked iMessage agent actually behaves, measured on real threads; they are the difference between "a bot" and something people keep in the chat.
- The first words are the answer. One pick, one reason. No "it depends", no trailing caveats, no sign-offs, no "hope this helps".
- Short: at most 3 bubbles a turn, each a sentence or two. A link is always alone in the last bubble so it shows as a card.
- A tapback as a receipt within about 2 seconds on any message that starts work (👀 looking, ✅ done), so the wait does not read as frozen. Never a tapback on small talk, thanks or pushback. Where the transport cannot send tapbacks, send nothing instead of a filler line.
- Never leave a real question unread. Every message that is not a bare "ok", "lol" or thumbs-up gets an answer, including "what is this?" and "who can see what I said?", which get a true one-line answer.
- Sentence case by default. Match a person's lowercase or emoji only after they use it, with a ceiling: no forced slang.
- Asked if it is a bot: say so in one line.
- A can't-do is "no" first, then the one thing it can do.
- If it says it will come back with something, it does, or it says it could not. Keep a record of every promise and sweep it.
- Proactive messages carry a date and one step ("Vote closes at 6. Two places still fit everyone."). Never "just checking in".
- In the group it never comments on anyone's silence, lateness or choices.

**I6. Transports, behind one interface** (`send text`, `send tapback`, `receive`, with the group and private thread identities):
- **Simulator** (build first, in the web app at `/sim` and published on the site): a phone-style group thread next to one member's private thread, driven by the real agent code with a scripted or typed conversation. Label it a simulator. This is also the demo.
- **Mac bridge:** keep `imessage/bridge.py` working, or port it; free, but needs a Mac that stays on and signed in to Messages, and it cannot target unnamed group chats. Fix what tests can prove; list what only a real Mac can verify.
- **Relay:** read the current public docs and pricing pages of the iMessage relay services that support group threads, pick one, write the adapter against its documented API, and record the monthly cost with the link in `docs/IMESSAGE-COSTS.md`. Do not sign up for anything.
- SMS and Android members: plain text only, no tapbacks, same rules. Say in the setup guide what degrades.

**I7. Consent and safety.** One private message per person per plan unless they reply (I2 step 3). "stop" always works and is confirmed once. No message between 10 PM and 8 AM local time unless the person texted first in that window. The agent never contacts anyone who is not in the group it was added to. Write these as tests, not just prose. Add the iMessage rows to `docs/PRIVACY.md`: what the line's operator can read, what lives in the thread history on each phone, what a member can infer from timing.

## Steps (after the web slices in `HANDOFF.md` are pushed and green)

1. Psychologist research on one question: a bot shows up in my group chat and then texts me privately asking for my budget. What makes me answer, what makes me mute it, what makes the organiser look bad. Save to `docs/PSYCH-IMESSAGE.md`. Fix the flow in I2 where the findings say to and log each change in `docs/DECISIONS.md`.
2. Spec: `docs/SPEC-IMESSAGE.md` as a decision record: the state machine for a plan, the message shapes, the transport interface, the consent rules, what the model sees, costs, open questions.
3. The agent core with tests driven by recorded conversations (text in, bubbles and tapbacks out): the full flow, a silent member, a late joiner, a changed limit, "stop", an injection attempt, a question it cannot answer, two plans in one group, a member who answers in the group instead of privately (it must not echo the private detail and must move them to the private thread kindly).
4. The simulator, published. Check it at 390x844 in a headless browser.
5. A voice check: a subagent (`opus`) rates 40 simulated replies against I5 and you fix what scores low; then the psychologist reviews every message template a real person can receive.
6. The Mac bridge and the relay adapter behind the interface, with the setup guide `docs/IMESSAGE-SETUP.md` written for a non-engineer, and the costs page.
7. Add the group-chat agent to the launch kit: one slide, one beat in each demo script (it is the natural wordless moment: a private text changes the group's options and nobody can tell why), honest wording about what is simulated.

## Needs Ryan (add to `docs/DECISIONS.md`)

- A line: a relay account, or a Mac and an Apple ID that can stay on.
- A model key in the backend environment.
- The first real group test with friends who agreed to it.

## Progress

- 2026-11-28 04:30 PST: this file added. Nothing built yet.
- 2026-11-28 04:55 PST (cloud session): steps 1-6 done. `docs/PSYCH-IMESSAGE.md`, `docs/SPEC-IMESSAGE.md`, agent in `src/agent/` with recorded-conversation tests (`test/agent.test.ts`), simulator at `#/sim` (e2e checked at 390x844), voice check + psych template review applied, Mac transport (Node, fake chat.db tests) and Sendblue relay adapter hosted on Convex, `docs/IMESSAGE-SETUP.md`, `docs/IMESSAGE-COSTS.md`, iMessage rows in `docs/PRIVACY.md`. Step 7 (launch kit) next. No real iMessage sent.
- 2026-11-28 05:15 PST: step 7 done: deck slide 6 ("The same planner, as a group-chat agent", status line "Runs in the simulator; iMessage hookup needs a line"), a wordless beat in both DEMO scripts, QA answer on iMessage reality.

