# Defuse: the 15 hardest questions

Every answer is two sentences and matches what the code does (docs/PRIVACY.md, docs/SPEC-WEB.md, docs/AUDIT.md, docs/SPEC-IMESSAGE.md). The backend is deployed; the flow is tested on a mock backend, in the browser in sample mode, and in one independent reviewer's end-to-end run on the live backend. No real group has used it yet. The `#/sample` page is a fictional, in-browser run. The group-chat agent runs in the simulator.

**1. What can the group actually learn about me?**
The group page shows places that fit everyone, a vote and the final plan, with no names, budgets, reasons or vote counts (counts go to the organiser only). What it cannot hide is inference: which places are left can hint at a limit, and we say that before anyone types.

**2. A group of two or three: isn't it obvious who said what?**
Often, yes, and that is not protected. In a group of two or three, people are warned before any field that the places on the page can hint at what someone said.

**3. If the options change right after I answer, won't everyone know it was me?**
Saving never changes what the group sees. Places update only when the organiser taps Update, publish on the first full hour at least 10 minutes later, and only once at least two people's answers have changed, so a change can't be pinned on one person (small groups can still guess).

**4. What if someone lies about their budget or diet?**
We can't check and we don't try; a person who understates a limit just narrows the places for everyone, and nothing on the page says whose answer did it. Prices, hours and walk times are estimates, and we label them as estimates.

**5. What about allergies?**
We can only filter what people tell us, and a hidden allergy can't be filtered. The form says so and tells people with a serious allergy to also tell the group or the place; the product never makes a promise about allergies.

**6. Why not just a poll in the group chat?**
A poll makes everyone's choice public, and the person with the tightest limit has to say it out loud or go along. Defuse collects those limits privately and only shows places that already fit everyone.

**7. Why would anyone install another app?**
They don't: it's one link in the group chat, with no account and no app. Each person opens it on their phone, answers a few quick questions, and the organiser pastes one link instead of running a long thread.

**8. Can the operator read my answers?**
Yes, whoever runs the backend can read answers; they are stored as plain JSON, and the group key (not the member or organiser keys) passes through its request logs. We say so on the first screen and on About. What we built is that private links are 128-bit random keys, the server stores only SHA-256 hashes of them, and plans and answers delete after 7 days.

**9. The leak check caught only 65% on hard text. Why trust it?**
You shouldn't rely on it alone. On three held-out sets written to slip past it, first-pass catch rates were 86%, 65% and 67%, with no false alarms on 109 clean messages; after tuning each set is 100%, but that is tuning on the same sets, not a forecast.

**10. So where does the leak check matter?**
On the web page, group text is built only from place names and fixed labels, so the check is a second line of defence and nobody types free text to the group. It matters most for the group-chat agent, where wording is fixed templates and every group-bound message must pass the check or nothing is sent.

**11. What does it cost to run?**
The web link costs $0 to run: free hosting tiers (a custom domain, if you want one, is extra), and no model is needed for the core. An optional model key only reads free text in the group-chat agent.

**12. Does the iMessage agent actually work?**
It runs in the simulator; iMessage hookup needs a line. It has not sent a real iMessage; a Mac left on is free, and a relay line is about $100 a month, which is an estimate from search results.

**13. Judges at a Grok Bot hackathon reward using the Grok Bot platform. Doesn't a link that needs no bot lose points?**
Yes, on that criterion the finished product scores lower, because it no longer needs the platform. We built it as five Grok Bot templates in an afternoon, finished it as a web product and group-chat agent, and the templates remain as a second front door.

**14. How does it grow, and what data do you keep?**
Our expectation, not a measurement, is that the link spreads inside each group chat and the second plan is faster; we haven't tested it with real groups yet. We keep each person's answers only until deletion: anyone can delete their own, and plans and answers delete after 7 days.

**15. What's next?**
A real test with 3 to 5 friend groups who agreed to it, starting with the web link and then the group-chat agent. The backend is already deployed and one independent reviewer has tested it end to end; this would be the first time real friends use it. Then other campuses; today it covers near UC Berkeley campus only.
