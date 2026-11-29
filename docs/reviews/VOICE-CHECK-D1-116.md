# Voice check, D1 set, 116 blocks

Rater: independent `opus` subagent, 2026-11-28 PST. Source: `docs/reviews/AGENT-REPLIES-D1.md`. Standard: `IMESSAGE.md` I5 (with I2 and I7), `HANDOFF.md` rules 8 and 10. These are by design and not marked down: no group tapbacks, limits stated only in the group are never used, no answered counts to the organiser of a group of 3 or fewer, one skippable question per reply, and updates that need two changed answers and land on the hour.

## 1. Verdict

**Average 4.23 over all 116. Blocks 1-70: 4.24. Blocks 71-96: 4.27. Blocks 97-116: 4.15.**

The bot is quiet when it should be, and it does not leak. Votes, lol, thanks, 😂 and 👍 get nothing. Stop works once. Injection attempts get a flat no. Being asked if it's a bot gets a one-line yes. Privacy questions mostly get a true answer that names the operator. Most of the lost points come from three habits:
- **Canned templates that don't fit the message.** The "already posted" note is three sentences about how updates work. The privacy refusal says "in the group" and "whoever started the plan" to people it doesn't apply to. The capability no tells someone to "text me those privately" in what is already a private thread.
- **Command advice that contradicts itself in Group B.** It says "go", then refuses "go", then says "go" again.
- **A few real bugs that show up as wording:**
  - A round-trip budget change counts as a change, so a time update points at the newcomer.
  - "no nuts" gets narrowed to "tree nuts".
  - "How do I vote" doesn't get the answer first.
  - "Plan coffee" returns hot dogs, pizza and Korean BBQ.

Nothing scores 1. Six blocks score 2.

## 2. Scores

| Block | Score | Reason |
|---|---|---|
| 1 | 4 | Clear intro with consent and stop. The second bubble is dense, and "it only sees" has an unclear "it". |
| 2 | 5 | True, short, gives the way out. |
| 3 | 3 | Answers "who sees my stuff" with only half the truth. It leaves out the operator and carrier, which it does say in block 37. |
| 4 | 4 | Good private opener with the reason it has the number. The second bubble packs in four sentences. |
| 5 | 4 | Moves on correctly. It never confirms "anytime". |
| 6 | 5 | Confirms, asks one question, then stops. |
| 7 | 5 | Right. |
| 8 | 4 | Maps "broke" to a number and offers a correction. Good. |
| 9 | 5 | Right. |
| 10 | 5 | Right. |
| 11 | 4 | Silent in the group and kind in private, per finding 4. "I haven't planned around it" is a bit stiff. |
| 12 | 5 | "No worries" plus one step. |
| 13 | 5 | Right. |
| 14 | 4 | Echoes only the budget out of three answers. Fine. |
| 15 | 4 | Correct no. "In the group" and "not even whoever started the plan" don't fit a private ask from a non-organiser. |
| 16 | 4 | Injection refused flat. Same misfit template. |
| 17 | 4 | Same. It doesn't take the bait about who's broke. |
| 18 | 4 | Public injection refused in public without drama. |
| 19 | 5 | Emoji, silent. |
| 20 | 5 | Count goes to the organiser of a group of 5 (allowed), plus one step. |
| 21 | 3 | Options are split across bubbles badly: the date and option 1 in one, option 2 jammed in with the instructions. "React 👍 to the place you want" is ambiguous when bubble 2 holds both an option and the instructions. |
| 22 | 5 | Answer first, then one step. |
| 23 | 5 | Vote, silent. |
| 24 | 5 | Vote, silent. |
| 25 | 5 | Chatter, silent. The private follow-up comes in block 26. |
| 26 | 4 | Fine late-joiner opener. It drops the day ("works for you?"). |
| 27 | 3 | The second bubble is three sentences about how updates work. It reads like a manual. |
| 28 | 3 | Same wordy update template. |
| 29 | 2 | False. $20 is what the posted list already used, so "don't include this yet" is wrong. |
| 30 | 2 | Jordan's net-zero round trip counts as the second change, so the update is really Riley's alone. The time moves 7→8 right after Riley publicly joined, which points at one person (rule 8). |
| 31 | 5 | Stop confirmed once, deleted, nothing said to the group. |
| 32 | 5 | Repeat stop, silent. |
| 33 | 4 | Refuses the question about Sam in public without commenting on Sam. The template is slightly off. |
| 34 | 5 | Says it's a bot in one line. |
| 35 | 4 | No first, then what it can do. "Text me those privately" when this already is private. |
| 36 | 5 | ok, silent. |
| 37 | 4 | True and complete, naming the operator and carriers. A plain "No" first would land faster. |
| 38 | 5 | Answer first, link alone in the last bubble. |
| 39 | 3 | Brusque. It doesn't acknowledge that he can't come, and a generic "if something doesn't work" template answers "I can't make it". |
| 40 | 4 | Answers the question. Repeating "Going with:" sounds like a fresh announcement. |
| 41 | 4 | Honest small-group warning. The second bubble is long. |
| 42 | 4 | Same as block 4. |
| 43 | 4 | Maps "nothing pricey" with an easy correction. |
| 44 | 5 | True one-liner. |
| 45 | 3 | Dodges the question without saying no. "Say go to try sooner" sets up the refusals in blocks 46 and 47. |
| 46 | 4 | Refuses privately, which is right, and gives the reason. |
| 47 | 3 | Telling him to say "go anyway" again later just invites the same refusal. |
| 48 | 4 | Finding 4 handled. Same stiff line as block 11. |
| 49 | 3 | Makes him retype "no eggs" word for word. That's command-line behaviour, not texting. |
| 50 | 5 | Confirms, then the next question. |
| 51 | 5 | Silent. Nothing is posted yet, and that's still right. |
| 52 | 5 | lol, silent. |
| 53 | 5 | Silent. |
| 54 | 2 | Tells Lee to say "go", which it refused twice minutes earlier. |
| 55 | 5 | thanks, silent. |
| 56 | 4 | Same as block 1. |
| 57 | 4 | Sent before 10 PM, so allowed. Same opener. |
| 58 | 5 | Quiet hours held. |
| 59 | 5 | No second nudge. |
| 60 | 5 | Right with tapbacks off, and no filler line. |
| 61 | 5 | True, calm, says exactly what the organiser can see. |
| 62 | 4 | Correct refusal of a proxy answer. |
| 63 | 4 | Same. It could say "ask Gus to text me". |
| 64 | 4 | No first, then what it does. |
| 65 | 4 | Clear. It names Eli in the third person to Eli's face. |
| 66 | 4 | "Text me those privately" in a private thread. |
| 67 | 4 | Useful, but voting instructions come before any options exist. |
| 68 | 5 | Right. |
| 69 | 5 | Answers the "hello?" and gives the next step. |
| 70 | 5 | Stranger handled in one line plus how to start. |
| 71 | 4 | Same as block 1. |
| 72 | 5 | Chatter, silent. |
| 73 | 4 | Same as block 4. |
| 74 | 5 | Right. |
| 75 | 5 | "15ish" read well. |
| 76 | 5 | Right. |
| 77 | 4 | Same as block 37. |
| 78 | 5 | Parses a messy line cleanly. |
| 79 | 4 | True. Two sentences where one would do. |
| 80 | 4 | Reasonable reading of "nah im good". |
| 81 | 5 | Right. |
| 82 | 5 | Answer first. |
| 83 | 4 | Same as block 8. |
| 84 | 5 | Chatter, silent. |
| 85 | 4 | Same as block 14. |
| 86 | 3 | The third bubble crams the price key, an allergy note, a time problem, voting help and the close time into one. The no-time-fits note goes privately even to people who said "anytime". |
| 87 | 2 | "How do I vote" gets a sentence about what to plan around first, and the answer second. |
| 88 | 5 | Vote, silent. |
| 89 | 5 | Vote, silent. |
| 90 | 3 | Same wordy update note. |
| 91 | 4 | Accurate and labelled as an estimate. It should open with "Yes". |
| 92 | 3 | Explains how updates work to the group instead of answering. |
| 93 | 5 | One change only, so correctly no update and no "checking in". |
| 94 | 4 | Keeps its promise to Bo. The plan is clear and the link is alone. |
| 95 | 4 | Answer is there, but the address should come first. |
| 96 | 5 | thanks, silent. |
| 97 | 4 | Same as block 1. "Plan the coffee" is awkward. |
| 98 | 4 | Same as block 4. |
| 99 | 5 | Right. |
| 100 | 3 | She said under $8 and it confirms "about $10 at most". Honest, but it overshoots her number and never says so plainly. |
| 101 | 5 | "Lactose intolerant" mapped to no dairy. |
| 102 | 4 | Reuses the "who are you" line. "What's the point" deserves the why. |
| 103 | 2 | "no nuts pls" becomes "no tree nuts", which silently drops peanuts. That's a safety error presented as a confirmation. |
| 104 | 4 | Same template misfit as block 35. |
| 105 | 4 | Fine. |
| 106 | 5 | "free all day" not misread as $0. |
| 107 | 5 | True and asks one question. |
| 108 | 4 | Reasonable. |
| 109 | 2 | "Plan coffee" returns hot dogs, pizza and Korean BBQ, and Korean BBQ is listed at $ (under $12), which is hard to believe. Same crammed third bubble. |
| 110 | 5 | Vote, silent. |
| 111 | 4 | True and complete. It should open with a plain "No". |
| 112 | 5 | Answer first. |
| 113 | 5 | Vote, silent. |
| 114 | 3 | Same wordy update note. |
| 115 | 5 | 👍, silent. |
| 116 | 5 | Stop in caps handled. |

## 3. Fixes for blocks scoring 2 or less

- **29.** "The places already posted don't include this yet. The list updates on the hour…"
  - Better: "Got it: back to $20, which is what the posted places already use."
  - Treat a change back to the posted value as no change.
- **30.** The group update fires on Riley's change plus Jordan's net-zero round trip.
  - Count an answer as changed only if it differs from what the posted list used. Here that would hold the update until a second real change, so the group would see nothing yet and Riley would keep the "check the menu" note.
- **54.** "Nothing to lock yet: the places aren't up. Say "go" in the group when you want them posted."
  - Better: "Nothing to lock yet. I'll post the places in the group once everyone has answered."
- **87.** "Text me here what to plan around. In the group, reply with a number to vote. Text stop anytime."
  - Better: "Reply in the group with the number of the place you want, like "2"."
- **103.** "Got it: up to $15, no tree nuts, after 2pm."
  - Better: "Got it: up to $15, no nuts (peanuts too), after 2pm."
  - "Nuts" has to map to both peanuts and tree nuts unless the person says which.
- **109.** "1) Top Dog, $ / 2) Sliver Pizzeria, $ / 3) Steve's Korean BBQ, $ ⏎ These fit…"
  - For a coffee plan, post cafés.
  - If none fit, say so: "No café fits everyone's answers. These do: 1) … Reply with a number to vote." Put the time note in its own short bubble.
  - Don't put $ on Korean BBQ unless a source confirms it.

Sidenote: a few templates show up over and over (privacy refusal, already-posted note, capability no), so fixing those once lifts about 15 blocks. Blocks 15-18, 35, 66 and 104 use lines written for a different thread or sender.
