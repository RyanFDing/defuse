VERDICT: CHANGES (2)

Psychologist review of three private lines (Group E, AGENT-REPLIES-D1 blocks 100, 107, 112). Checked against src/core/service.ts `vote`, src/core/venues.ts `fits`, src/agent/agent.ts, src/agent/parse.ts.

**Arrival state (Luz, block 100):** a student, a bit embarrassed about money, texting the bot privately so the group never hears "under 8 bucks". She wants to know she won't be sent somewhere she can't afford, and she won't ask twice.

## MAJOR 1. Under-$10 echo tells her to text a word the rule reader doesn't take (src/agent/parse.ts line 148, block 100)

- **What she experiences:** she can't spend anything, so she does what the bot said and texts "free". `parseLimits("free")` returns nothing (only "free only", "only free", "no money", "zero dollars", "can't spend", "$0" set budget 0, at parse.ts line 137). That leaves it to the optional model reader (agent.ts line 478), which is off without `OPENAI_API_KEY` and stops after 40 calls per plan or 500 per day. When it isn't used she gets "Not sure what you mean…" right after doing exactly what she was told. On a money topic that feels like being caught out. It is also a claim the code doesn't keep. **Measured** (I ran the parser locally on "free", "it has to be free" and "free please": all return `{}`). The feeling is **my inference**.
- **Current:** `the cheapest places I have, about $10 at most (text "free" if it has to be free)`
- **Replacement:** `the cheapest places I have, about $10 at most (text "free only" if it has to be free)`
- **Rest of the line is true:** a $10 cap keeps only places with `typical_usd <= 10` (venues.ts line 76), so "about $10 at most" holds, and it doesn't echo back a number lower than what the planner can deliver.
- **Test:** text "free only" with no model key and expect "Got it: free spots only." Five students on the prototype: count how many reply with the suggested word, and how many of those get "Not sure". The target is 0.
- **Backfires for:** nobody. "free only" is a bit stiffer, but it can't fail.

## MINOR 2. `noMemory` says "keep", but the code means "carry over" (src/agent/words.ts line 82, block 107)

- **What Kai experiences:** the meaning lands and the next question moves him on (block 108). But the backend still holds an earlier plan's answers until that plan's 7-day expiry, so "I don't keep" claims more than the code does. What is true is that answers from one plan are never reused in another. **Measured** from the code (agent.ts lines 363 and 697-703). Also, the line always asks about time, even if Kai already gave a time in this plan. That needs a code change, not a word change (the planner's call).
- **Current:** `I don't keep answers from earlier plans, so tell me again here. What time works for you?`
- **Replacement:** `I don't carry answers over from earlier plans, so tell me again here. What time works for you?`
- **Test:** five people read both versions. Ask "Does Defuse still have your old answers?" and count how many say "deleted right away" (the old line invites that wrong belief).
- **Backfires for:** nobody. The new line is the same length and tone.

## `changeVote` (src/agent/words.ts line 83, block 112): fine as is

`Yes: reply in the group with a different number, and your newest vote is the one that counts.` This is true. Each person has one vote row, and a new vote replaces the old one (service.ts lines 341-343). The line is only sent while voting is open, and `privateUnclear` is sent otherwise (agent.ts line 364). Reacting 👍 also counts as a vote (agent.ts line 183), and leaving that out is fine: the line names one way that works.

Sidenote: `askSpend` (words.ts line 45) has the same issue as MAJOR 1 ("A number, \"free\" or \"no limit\" all work"), but it was outside this brief.
