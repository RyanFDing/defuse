# Defuse over iMessage: psychology research (research mode)

Date 2026-11-28. One question: a bot shows up in my group chat, then texts me privately asking for my budget. What makes me answer, what makes me mute, leave or block, and what makes the organiser look bad for adding it?

**Limits, up front.** No Reddit threads on this situation were retrievable; Apple's page could not be fetched (snippet only). No source measures reply rates to a first text from an unknown number. The closest evidence is vendor SMS opt-out benchmarks, one tiny academic smishing test, phishing-habit surveys, and complaints about bots in group chats. Labels: **measured**, **reported**, **my inference**. Almost every recommendation below is **my inference** until the cheap test is run.

## 1. Arrival state

Dani, 19, sophomore, iPhone, Tuesday 4:50 PM, walking to the bus with earbuds in. She is in "Thursday dinner", a 5-person chat of hallmates; Marcus (organiser) is the loud one, Leo is on Android, and she barely knows Aisha. She has about $12 to spend and has never said so in the chat; she usually answers "any is fine" and then skips plans that turn out to be $20. Her Messages setting screens unknown senders. A line appears in the group: "Marcus added a contact", then a bubble from a number she hasn't saved.  She fears three things: that this is a scam, that Marcus can read what she tells it, and that a botched message makes her look cheap or makes Marcus look dumb. She will give it one glance at the lock screen.

## 2. Evidence that bears on the question

- **Unknown senders are treated differently.** Reported (Apple support, snippet only): with Screen Unknown Senders on, messages from non-contacts go to a separate list, show notifications for about eight hours if allowed, and stay filtered until marked known. A group cannot be blocked, only left or muted. Not confirmed: whether a private text from a number also in a shared group is filtered. **My inference:** assume it may be, so the lock-screen preview (about 60 characters) may be all she sees.
- **Scam pattern-matching is trained.** Measured (Yubico 2025): 62% of Gen Z respondents interacted with a phishing message in a year; measured (EY 2024): only 31% felt very confident spotting one. Reported (Bitdefender, Panda, Malwarebytes): advice is not to reply to unknown texts, even "STOP", and scam texts copy "reply STOP". Measured, tiny (arXiv smishing test): 11 of 22 replies were "STOP". **My inference:** a first text from an unknown number with a link, a menu of questions, or all-caps "reply STOP" reads as marketing or scam.
- **Opt-out rates.** Measured by vendors (biased, per send, for opted-in lists): below 0.3% healthy, 0.5%+ a warning, sectors 0.2% to 0.9%; a Sunday-evening blast reportedly tripled opt-outs. **My inference:** a first text to someone who never signed up blocks at a higher, unknown rate.
- **Bots in group chats annoy people.** Reported (Axios 2025): many find it awkward to be expected to interact with bots in front of others. Reported (Discourse, Telegram threads): admins ask how to remove bots, which cannot leave on their own. **My inference:** the organiser carries the complaint.
- **Money shame and allergy disclosure** are in `docs/PSYCH-RESEARCH.md` (reported: people say "I'm busy" instead of "I can't afford it"). The private channel has value for that reason, and a budget can still be blurted or inflated.

## 3. Journey table

| Step | She thinks | Feels | Misreads | Drops because | Fix |
|---|---|---|---|---|---|
| "Marcus added a contact" | "What's that?" | Curious, wary | Thinks it's a spam contact | Mutes the group | Group bubble arrives at once and names who asked |
| Private text arrives (lock screen) | "Unknown number" | Suspicion | Scam, marketing | Deletes, blocks, never opens | Open with "Defuse, a bot" and how it got the number; no link; one question |
| Reply sent | "Did it work?" | Mild anxiety | Sees nothing, resends | Gives up | Private-only tapback or short ack (finding 4) |
| "Options updated." in group | "Someone just changed something" | Curiosity, then suspicion | Works out who | Mood shifts; Aisha jokes about it | Batch and delay (finding 5) |
| 11 PM text | "Why is it up at night?" | Annoyed | Bot is spammy | Mutes or blocks | Hold until 8 AM |

## 4. Five findings that should change I2

### Finding 1. The group bubble carries the permission: who asked, what's coming, how little it asks of you, and that it can see everyone's number because of the chat
- **Evidence:** reported (Axios: awkward to be expected to interact with a bot publicly), reported (admin threads: bots can't leave on their own, so people ask the adder to remove them), my inference that the adder is blamed.
- **Prediction that can fail:** with the bubble wording below, at most 1 of 5 testers says they would mute or leave the chat on seeing it, and at least 4 of 5 can say "who asked it to come" and "who sees my answer". Fails if two or more say "why is it texting me".
- **Cheapest test:** five students, a screenshot of the group chat with the bubble, ask the two questions and "would you mute this?".
- **Backfires for:** an organiser who didn't want to be named, and for someone who finds "I'll text each of you" threatening. For the first, name the organiser only if they asked; otherwise "someone in this chat asked me".
- **Change:** I2 step 2 gets the exact wording in section 5; the group message goes first, and private texts start at least 60 seconds later and are staggered, not sent in one burst.

### Finding 2. The first private text asks one easy question, names where it got her number, has no link, and says "no reply is fine"
- **Evidence:** reported (security advice: replies to unknown texts flag you; "reply STOP" copied by scams), measured (62% and 72% phishing exposure among Gen Z), measured by vendors (opt-out rates per send are low when messages are expected and relevant). **My inference** that a budget ask from an unknown number is the sharpest version of "scam wants my money info".
- **Prediction:** asking time first (not budget) and naming Marcus and the chat gets a higher reply rate than a first text asking for budget. Target: at least 60% of members reply within a day; block or "report junk" rate under 2%. Fails if reply rate equals the budget-first version.
- **Cheapest test:** a pilot of 3 real groups of 4 to 6 friends who agreed, same plan, two orderings; count replies, mutes and blocks. Failing that, five students see the lock-screen preview and say "scam / not scam".
- **Backfires for:** hurried organisers who want budget first; people who dislike multi-step threads.
- **Change:** I2 step 3: first private text = who it is, how it got the number, who asked, one question (time, not budget), "no reply is fine", "say stop". Budget, food, avoids go in later turns, one each, only after a reply. No link ever in the first text.

### Finding 3. Keep one-message-then-silence, but make silence safe: the plan goes on, late answers count, and only the organiser sees a count
- **Evidence:** my inference that unknown-sender filtering means silence often means "never saw it", not "refused".
- **Prediction:** with the group bubble saying "skip it and I'll plan with what I have" and a private "4 of 6 answered" to Marcus, no more than 1 in 5 testers say they felt pressure or guilt, and Marcus does not ask in the group "who hasn't answered". Fails if Marcus chases people in the chat anyway.
- **Cheapest test:** five organiser-role testers see the private note and are asked what they'd do next; watch for "I'll tell them to check their texts".
- **Backfires for:** an organiser who wants to chase; the count tells them who is missing by elimination in a group of two or three. With 3 members or fewer the count is not sent (consistent with SPEC rule 6).
- **Change:** I2 step 3 keeps "sends nothing more"; add: a reply at any time before the post is accepted; the organiser receives a private count (never names); the group is never told who hasn't answered (already I5).

### Finding 4. Speak privately about private things, and never acknowledge in the group: no group tapback or reply for a blurted limit; receipts only in the private thread
- **Evidence:** my inference. The group sees the whole thread; any group reaction to a message that triggers a private action tells the group something happened. In reported money-shame threads, being called out for a limit is what makes people lie next time.
- **Prediction:** after a blurted "i can only do like $10", a private text that does not repeat it, plus no group reply, leads at least 3 of 5 testers to say "fine" or "kind" rather than "that was weird" or "it ignored me", and she answers the private ask. Fails if she says it feels like being told off.
- **Cheapest test:** five students in a scripted chat where one blurts; ask the blurter and an observer how it felt.
- **Backfires for:** someone who said it publicly on purpose to be heard; the private text asks "want me to plan around that?" so it never looks dismissed.
- **Change:** add to I2 a step: if a member states a limit in the group, the agent does nothing in the group (no reply, no tapback), sends one private text in section 5, and treats the limit as unconfirmed until she confirms privately. Tapbacks from I5 apply only in private threads; Android members get no tapbacks, only a short text ack for a reply that starts work.

### Finding 5. "Options updated." must never appear within seconds of a private reply, and must arrive as content, not as an event
- **Evidence:** my inference (PSYCH-RESEARCH finding 4 said the same about the web page). In a 5-person chat the bubble is a message about nobody, but it lands right after a private ✅ on one phone; people notice timing in group chats.
- **Prediction:** with updates held and batched (at the organiser's "go", at a stated vote close, or a fixed interval of at least 10 minutes, whichever is first) and always followed immediately by the new list, no test group can name who triggered it; with instant posting at least one of five guesses a person.
- **Cheapest test:** simulator at `/sim`: two versions, five people watching the group view, ask "who changed it?".
- **Backfires for:** an organiser who wants it to feel responsive; and for someone who changed a limit and wants the list to match at once. The private reply tells her "it'll be in the next update".
- **Change:** I2 step 6: delay and batch; with 3 members or fewer, post options only, never an "updated" notice; the notice is the leader of a message that includes the new list, not a standalone bubble.

## 5. Recommended exact wording

**Group intro bubble** (one bubble, after Marcus asks):
> Hi, I'm Defuse, a bot. Marcus asked me to help plan Thursday dinner. In a minute I'll text each of you separately to ask what to plan around. What you tell me stays with me, and this chat only sees places that work for everyone. Skip it if you like and I'll plan with what I have. Say stop and I'll leave you out.

**First private text** (about 60 seconds later; no link):
> Hi Dani, it's Defuse, a bot. Marcus added me to "Thursday dinner", which is how I have your number. Quick one: what time works Thursday, before 7, after 7, or either? Only I see your answer. No reply is fine, I won't nag. Say stop and I'm gone.

After a reply (second turn, one question): "Got it. Roughly what do you want to spend each? A number or 'cheap' is fine. Skip it if you'd rather."

**Stop confirmation** (always private, even if said in the group; nothing posted in the group):
> Done. I won't text you again and I've deleted what you told me. The group won't hear anything about it.

**"Moved you to private" reply** (private text after someone states a limit in the group; no group reply, no tapback; does not repeat the number):
> Hey Dani, you can tell me things like that here instead. It stays with me, and the group only sees places that work for everyone. Want me to plan around what you said? Reply yes, or send a different number.

**"Options updated." moment** (group, batched, never right after a private reply; two bubbles):
> Options updated.
>
> 1. [place]
> 2. [place]
> 3. [place]
>
> Vote with a number or a tapback. Closes at 6.

(For groups of 3 or fewer: post only the list, with no "Options updated." line.)

**Late night.** Nothing from the agent between 10 PM and 8 AM local time, held until 8 AM, unless the person texted first; if time zone is unknown use the organiser's. Applies to group posts too. My inference: a first text at night is the quickest route to a block.

**Green bubbles.** SMS/Android members get the same words as plain text, no tapbacks (they arrive on Android as a text line like `Liked "..."`; my inference, not checked this run).

**Tapbacks.** Private threads only, within about 2 seconds of a reply that starts work. Never in the group: a tick on a message that causes a private change is a signal.

**Group or private.** Questions anyone could ask ("what is this?", "who sees my answers?") get a one-line true answer in the group. Anything about a person's own limits goes private.

## 6. Open questions

1. Is a private message from a number that is also in a shared group filtered as unknown on current iOS? Test on a real iPhone with Screen Unknown Senders on.
3. What is the real block and mute rate for an expected first text? No benchmark exists; the pilot has to produce one.
4. Does asking time first actually raise budget answers later, or only delay the drop-off?
6. How long should the "Options updated." delay be so that the update isn't stale but not traceable? Starting at 10 minutes is a guess.
8. A human should read r/college, r/GroupChat and r/privacy threads before the first real send; none were retrievable here.

## Sources

- Apple support, unknown senders (snippet only): support.apple.com/en-us/125068; Messages guide for Mac: support.apple.com/guide/messages/icht1019/mac
- Vendor SMS opt-out benchmarks: omnisend.com/blog/sms-frequency; textus.com/sms-benchmarks; iterable.com; sendhub.com
- arXiv 2212.13312, "Users really do respond to smishing"
- Bitdefender, Panda Security, Malwarebytes, KnowBe4 on replying STOP: bitdefender.com/en-us/blog/hotforsecurity/can-you-get-scammed-just-by-replying-stop-to-a-text
- Axios, "AI bots enter the group chat": axios.com/2025/02/06/bots-group-chat-meetings-uncanny-valley
- Discourse and Telegram threads on removing bots: meta.discourse.org/t/how-to-remove-ai-persona-from-a-multiple-person-dm/330438; bugs.telegram.org/c/61699/15
- Yubico 2025 and EY 2024 Gen Z phishing surveys: see `docs/PSYCH-RESEARCH.md`
