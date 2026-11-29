Psychologist review of the whichPlan private message (src/agent/words.ts:58), project defuse, for making a two-plan member's unlabelled answer land safely and calmly

VERDICT: CHANGES (3)

Person: the PRO-BAR sophomore, half-listening in a lecture, who has just texted "up to $10" or "no peanuts" and gets this back. She wants it to count, and she fears it reached the wrong group. Evidence below is my inference unless labelled; I measured nothing with real users.

## 1. MAJOR: it does not say whether to resend, and "Nothing is saved" is the scariest sentence in it
Experience: she reads "Start with its name and a colon... and I'll save it there". Two misreadings: (a) she sends only "dinner:" or "dinner", and code at src/agent/agent.ts:318 asks again, a loop; (b) "Nothing is saved until then" reads as "I threw away your allergy", and the question "did it go to the other group?" is never answered. The sentence is true (the code does drop the text) but it answers the bot's worry, not hers. Reported pattern, my inference: on a phone, people reply once, short, and don't reread.
Fix, exact text:
"You're in 2 plans with me: the dinner and the lunch. Which one is this for? Send it again with the plan's name and a colon first, like "dinner: after 6". I haven't saved that message, and nobody in either group can see it."
Test: five people, two plans, they text "no peanuts". Pass if at least four resend the full message with a prefix on the first try and none say they think it went to a group. Watch one number: share of whichPlan replies followed by another whichPlan within 10 minutes.
Backfires for: someone who truly wants the bot to remember the text. Then the resend costs one more message; the fix names that cost plainly instead of hiding it.

## 2. MAJOR: the matching can silently pick the wrong plan (code, not words)
Experience: agent.ts matches the prefix with `title.includes(key)` and takes the first hit. If the plans are "Dinner Fri" and "Dinner Sat", then "dinner: no peanuts" is saved to the first with no question, which is the wrong-group risk the comment above it says it prevents. The example in the message uses only the first word of titles[0], which teaches exactly that ambiguous prefix.
Fix: if the prefix matches more than one live plan, ask again and show a distinguishing example. Exact text when titles share a first word: `Send it again with the plan's name and a colon first, like "dinner fri: after 6".` Build the example from the shortest prefix that matches only titles[0].
Test: unit test with titles "Dinner Fri" and "Dinner Sat": "dinner: x" must trigger whichPlan, not save; the message example must match one plan only.
Backfires for: nobody except people who typed the shared word and now get one extra prompt.

## 3. MINOR: the example answer may not match what she just sent
"after 6" is a time; she may have sent an allergy or a budget, and the example then suggests the wrong kind of answer. Fix: use a neutral example, only the shape: `like "dinner: your answer"`. Keep the real example only if the bot can tell the answer type. Test: same five-person run; watch whether anyone resends only a time.
Backfires for: people who find a literal example easier to copy. Accept this; the sentence in finding 1 already says "send it again".
