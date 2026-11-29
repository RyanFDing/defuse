# Defuse: the 15 hardest questions

Every answer is two sentences and matches what the code does (docs/PRIVACY.md, docs/SPEC-WEB.md, docs/AUDIT.md, docs/SPEC-IMESSAGE.md). The backend is deployed; the flow is tested on a mock backend, in the browser in sample mode, and in one independent reviewer's end-to-end run on the live backend. No real group has used it yet. The `#/sample` page is a fictional, in-browser run. The group-chat agent runs in the simulator.

**1. What can the group actually learn about me?**
The group page shows places that fit everyone, a vote and the final plan, with no names, budgets, reasons or vote counts (counts go to the organiser only). What it cannot hide is inference: in a group of any size, which places are left can hint at a limit (the prices of what's left can hint at the lowest budget); the app warns groups of two or three before the first question, and About explains small groups and late answers.

**2. A group of two or three: isn't it obvious who said what?**
Often, yes, and that is not protected. In a group of two or three, people are warned before any field that the places on the page can hint at what someone said.

**3. If the options change right after I answer, won't everyone know it was me?**
Saving never changes what the group sees. Places update only when the organiser taps Update, publish on the first full hour at least 10 minutes later, and only once at least two people's answers have changed, so a change can't be pinned on one person (small groups can still guess).

**4. What if someone lies about their budget or diet?**
We can't check, and we don't try: anyone with the link can quietly rule out a place by overstating a limit, and unlike saying 'not there' in the chat, nobody can ask them why. That is the trade, because the privacy that hides a made-up limit is the same privacy that hides a real one; the list only shrinks, it opens nobody's answers, and nothing on the page says whose answer did it.

**5. What about allergies?**
We can only filter what people tell us, and a hidden allergy can't be filtered. The form says so and tells people with a serious allergy to also tell the group or the place; the product never makes a promise about allergies.

**6. Why not just a poll in the group chat?**
A poll makes everyone's choice public, and the person with the tightest limit has to say it out loud or go along. Defuse collects those limits privately and only shows places that already fit everyone.

**7. Why not just DM the organiser?**
Then the organiser knows your limit and has to act on it: filter places by hand, and explain why one was dropped. With Defuse, in a group of three or more your answers stay private from the group, including the organiser; with just two of you, the organiser may be able to guess, and the app says so before the first question.

**8. Can the operator read my answers?**
Yes, whoever runs the backend can read answers; they are stored as plain JSON, and the group key (not the member or organiser keys) passes through its request logs, and we say so on the first screen and on About. What we built is that private links are 128-bit random keys, the server stores only SHA-256 hashes of them, and plans and answers delete after 7 days.

**9. The leak check misses some leaks on new, hard text. Why trust it?**
You shouldn't rely on it alone: on the web page, group text is built only from place names and fixed labels, so the check is a second line of defence, and it matters most for the group-chat agent, where every group-bound message must pass it or nothing is sent. On eight blind sets written to slip past it (669 leaky and 352 clean messages in all), first-pass catch rates ran from 65% to 86%, and the newest five were 70% to 84% with 0 to 5 false alarms per set; tuning fixes each set afterwards, which is not a forecast for the next one.

**10. Why would anyone trust a link and type a budget into it?**
It comes from a friend in your own group chat, and it asks for no account, email or payment; the preview shows only the plan's title and days. Every question can be skipped, and the first screen says plainly that the site's operator can read answers.

**11. What does it cost to run?**
The web link costs $0 to run: free hosting tiers (a custom domain, if you want one, is extra), and no model is needed for the core. An optional model key only reads free text in the group-chat agent.

**12. Does the iMessage agent actually work?**
It runs in the simulator; iMessage hookup needs a line. It has not sent a real iMessage; a Mac you already own, left on, could work instead (untested; it can't start a new group chat), and a relay line is about $100 a month, which is an estimate from search results.

**13. Judges at a Grok Bot hackathon reward using the Grok Bot platform. Doesn't a link that needs no bot lose points?**
Yes, on that criterion the finished product scores lower, because it no longer needs the platform. We built it as five Grok Bot templates in an afternoon, finished it as a web product and group-chat agent, and the templates remain as a second front door.

**14. What if someone never answers?**
Their limits don't count yet, so the places may not fit them; only on their own phone does the page say "You haven't added yours. You still can." The group never sees who hasn't answered; only the organiser sees how many have.

**15. What's next?**
A real test with 3 to 5 friend groups who agreed to it, starting with the web link and then the group-chat agent. The backend is already deployed and one independent reviewer has tested it end to end; this would be the first time real friends use it.
