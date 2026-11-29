VERDICT: CHANGES (1)

Psychologist review (mode: review) of two templates in `src/agent/words.ts`: `placePrice` and the `anyway` branch of `needMore`. Examples: `docs/reviews/AGENT-REPLIES-D1.md` blocks 47 and 91.

## MAJOR 1: `needMore`, `anyway` branch (block 47, Lee, group of 3)

**Who and when:** Lee organises brunch for three roommates. He has already been told "not yet" once (block 46). He hasn't answered his own question yet. He says "go anyway" because he wants the group to see something before brunch tomorrow.

**What he experiences:** "I'll post them once everyone has answered" sounds like the only way forward. He reads it as having to wait for every roommate, so he either chases them in the group (which puts pressure on whoever hasn't answered, the embarrassment Defuse exists to prevent) or gives up on the bot.

**What the code does:** in a group of 3 or fewer, a first showing needs 2 answers (`showOptions`: `need = size > 3 ? 3 : 2`). After that, "go anyway" posts (`confirmFew: confirmed`). Posting when everyone has answered is true, but it isn't the only route. Saying "go anyway" again later also works, and his own answer counts toward the 2. The line leaves that route out, so it misleads by omission. The plain `needMore` small-group branch already says "or you can say "go" again later". This branch dropped that clause. Label: **my inference** from the code, checked against the transcript.

**Rule check:** the replacement adds no count and no threshold. "Again later" stays true however many people have answered, so it reveals nothing in a group of 3 or fewer. "Still" also goes: it assumes an earlier refusal, and that isn't always true.

**Current:**
`Still not yet, even with "go anyway": with this few answers, the places could hint at what someone said. I'll post them once everyone has answered.`

**Replacement:**
`Not yet, even with "go anyway": with this few answers, the places could hint at what someone said. I'll post them once everyone has answered, or you can say "go anyway" again later.`

**Backfires for:** organisers who keep retrying every few minutes. Each retry gets the same calm reply, there's no nagging, and nothing leaks, so the cost is low.

**Test:** give 5 student organisers the block 46 to 47 transcript and ask "what can you do now?" Prediction: with the current line, 3 or more say "wait for everyone" or "message them". With the replacement, 3 or more say "try go anyway later". If they don't, the clause isn't doing its job.

## `placePrice` (block 91, Emi): fine as is

`Option 2 is marked $: under about $12 each, an estimate. Check the menu before you order.`

- **True to the code:** `optionPrices` only stores a mark that starts with "$" and only when the list showed prices. Groups of 3 or fewer and free places get the generic `placeQuestion`, so no mark the group didn't see is ever revealed. The thresholds match `priceLabel` (<12, <20, otherwise $$$). The footer defines $ and $$, and "about $20 or more" for $$$ follows the same scale.
- **How it feels:** someone who asks "is it cheap?" privately is often worried about money. The reply gives a number, doesn't judge whether that counts as "cheap" (which would hint that the bot knows her limit), and points to the menu. It's plain, calm and honest.
- The only small difference: it says "under about $12" where the footer says "under $12". That's harmless because both say they're estimates. No change.

---
Sidenote (outside scope): `confirmFew(n)` ("Only 2 people have answered") goes to the organiser in groups of 3 or fewer, which seems to break the rule against revealing counts in groups of 3 or fewer.
