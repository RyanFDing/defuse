ATTACK SUMMARY: The problem lands in 10 seconds, but the demo slide claims "fewer places" while the sample now swaps one (3 before, 3 after) and its phone images don't show the list. Slide 8 is out of date (82 tests, not 81). The ask is the team's own to-do list. "$0" sits next to "$100 a month".

Deck images were being re-shot while I reviewed. Checked and fine: 41 browser checks, 181/109, 86/65/67%, 300 parity cases, both QR codes, no overflow at 1280x720 or 390x844.

## Lands hard

**1. Slide 4: the demo moment is wrong and invisible.**
Current: "Two private answers changed. The organiser tapped Update. The group sees fewer places."
Why: the sample now goes from Café Milano, Sliver Pizzeria, Memorial Glade to Café Milano, Sweetheart Café, Memorial Glade. That's a swap, not fewer places. Both phone images are cropped above the list, so nothing visibly changes. Notes 4 say Drew says "no dairy"; `web/src/sample.ts` says "No pizza for me."
Replace: h2 "A late answer swaps a place. Nothing says why." Body: "Two private answers changed. The organiser tapped Update. One place changed." Layout: instead of the phones, two cards showing only the places list at 28px or larger. Strike through Sliver Pizzeria on the left; highlight Sweetheart Café on the right. Fix the notes to match.

**2. Slide 8: a wrong number, a stat about the wrong code, and the most words in the deck (85).**
Current: "81 automated tests"; "300 random cases: TypeScript port matches the Python reference"; "0 / 109 false alarms".
Why: `npx vitest run` gives 82. The 300 cases test `legacy.ts`, which "keeps the Python bugs" (`docs/DECISIONS.md`); the web product doesn't use it. AUDIT reads 0 false alarms as "probably not yet strict enough", so it shouldn't be a headline. This is where I stopped reading.
Replace: two cards, "82 automated tests" and "41 browser checks at phone size". Red-team card: "On leaks written to slip past it, never seen before: caught about 2 in 3." Small print: "86%, 65%, 67% first pass; 0 false alarms on 109 clean." Drop the 300 card.

**3. Slide 6: the headline claims more than the code does.**
Current: "Or just add it to the group chat."
Why: it's an instruction, and it implies you can do it today. `IMESSAGE.md` bans that until a real send; DEMO.md was already reworded. The group-thread image shows a `localhost:4173/defuse/#/g/…` link bubble, and the re-shot image still has it.
Replace: h2 "The same planner, as a group-chat agent." Body: "In the simulator it asks each person privately, once, and posts only places that fit everyone." Re-shoot `phone-09` on the published site, or crop it above the link.

**4. Slide 10: "$0" next to "$100 a month".**
Current: "Free to run: $0" … "about $100 a month" … "Free option: a Mac left on."
Why: shown two prices, the judge believes neither. The $0 has never been measured (no backend is deployed). A Mac isn't free and can't start a group chat (`docs/IMESSAGE-COSTS.md`). QA.md #11 already says "The web link costs $0".
Replace: h2 "The web link: $0 to run." Card: "Group-chat agent: about $100 a month for a relay line (estimate, not a quote), or a Mac you already own, left on."

**5. Slide 11: the ask gives the room nothing to say yes to.**
Current: "A real test with 3 to 5 friend groups. / Turn on the free backend for real multi-phone plans. / Other campuses."
Why: judges can't hand over a backend or a campus. It invites the question the deck can't answer: "If it's free and one command, why isn't it on, and who has used it?"
Replace: h2 "The ask: 3 to 5 groups." Bullet: "Plan one real meetup with us this month. Scan, or find us after." Small print: "Today it's a sample. The backend is built and tested, not yet switched on." Move "Other campuses" to the notes.

## Lands

**6. Slides 7 and 11: "live" vs "sample".**
Current: "It's live. Live sample.", "Live sample" under the QR code, "Try the live sample".
Why: the 13:05 psych pass changed "live" to "sample" in DEMO.md, QA.md and README.md, but not in the deck. The screenshots on slides 3 and 5 also show "This copy of Defuse has no server yet, so plans only open on the phone that made them", which contradicts slide 1.
Replace: h2 "Try it now. It's a sample." QR captions: "Sample" and "Group-chat simulator".

**7. Slide order and slide 2.**
Why: "Keep the awkward part private" means nothing before slide 2, and stage demo B already opens on slide 2. Video script A points to an allergy line under slide 2's headline that doesn't exist.
Change: swap slides 1 and 2. On slide 2 add, in small print: "For a serious allergy, still tell the group or the place: Defuse can only filter what you tell it."

**8. Slide 9: a made-up number on a slide with no evidence.**
Current: "one link instead of a 40-message thread."
Why: the psych pass cut "40-message" from QA.md as invented. The whole slide is "Not a measured result", which is the slide a tired judge skips.
Replace: delete slide 9. If you keep it: "one link instead of a long thread."

**9. Slide 5: five labels that mean nothing yet (66 words).**
Current: "Pool … Filter … Leak check … Two changes … 7 days, then it all deletes."
Why: the labels make no sense before the demo. "It all deletes" is stronger than the code: Convex backups follow Convex's retention (PRIVACY row 12). The image captioned "First screen" is the late-member variant with the no-server banner.
Replace with three bullets: "Answers stay private. The group sees only places that fit everyone." / "Places change only when the organiser taps Update, after two answers change." / "Plans delete after 7 days." Keep the "Not protected" line. Crop the banner out of the image.

## Nitpicks

**10. Notes 2:** "Ask: who has gone along with a place…" The psych pass removed the hand-raise. Use DEMO's line: "Think of the last time a group picked a place and you went along. You don't have to say anything."

**11. Slide 3 at 390x844:** three phones at 110px wide, unreadable. Add `@media (max-width:899px){.phones.three .ph:not(:nth-child(2)){display:none}}`. Slide 6's images cut the heading off at the top; crop below it.

**12. Slide 11 small print:** "…Grok Bot Hackathon … as five Grok Bot templates" names a third-party product twice. Notes 11 say "Best Student Use Case", which README calls the track, not an award. If the team's rule covers the host platform: "Started at a Berkeley x Stanford hackathon on Nov 19, 2026. Finished as a web product and a group-chat agent."
## Judge answers in one line each
- Stopped listening at slide 5; gave up at slide 8.
- Too many words: slide 8.
- Problem felt in 10 seconds: yes, if slide 2 comes first.
- Demo moment obvious: no.
- The question the deck can't answer: "Why is it still a sample, and who has used it?"
- "$0" believable: only if it's scoped to the web link.
- The ask lands: no. It's a to-do list.
