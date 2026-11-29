VERDICT: CHANGES (15)

Psychologist review of the last hour's launch changes (66d0ddb deck, 3ff15a9 + 12ad8fe QA/DEMO). Arrival state: Maya, a judge on her 30th pitch. She scans slide 7 on her own phone, alone, sound off, with one question: is this team claiming more than it built? Next to her sits a student who would be the one saying "I can't afford that". She is listening for whether the deck calls her the problem. Claims were checked against `web/src`, `docs/PRIVACY.md` and SPEC-WEB §8. Tests were re-run at 17:32 PST. Not repeated here and still open: PSYCH-WALKTHROUGH M2 (`web/src/Sim.tsx:42` still says "no dairy", and DEMO B line 47 still cues it) and m8 (DEMO lines 17 and 36 still say "Keep the awkward part private").

## BLOCKER

**B1. QA 7 promises the organiser can't learn answers, at every group size.** `launch/QA.md` line 24.
- Current: "Then the organiser knows, and often they're the friend you least want to tell; Defuse keeps answers private from the group, including the organiser. The organiser also never has to filter places by hand or explain why one was dropped."
- Replace: "Then the organiser knows your limit and has to act on it: filter places by hand, and explain why one was dropped. With Defuse, in a group of three or more your answers stay private from the group, including the organiser; with just two of you, the organiser may be able to guess, and the app says so before the first question."
- Why: SPEC §8 claim 1 is allowed only for "members, groups of 3+". With two people, the app itself says "{org} may be able to guess your answers" (`web/src/Plan.tsx:268`; PRIVACY row 1, "Not protected"). **Measured.** "Often they're the friend you least want to tell" has no evidence behind it (my inference). It also insults the organiser, who is the person who has to send the link. Backfire: none; it is shorter on spin.
- Test: grep QA.md for "including the organiser" and confirm every hit carries the 3+ condition.

## MAJOR

**M1. QA 1 says About discloses inference "for everyone". It doesn't.** `launch/QA.md` line 6.
- Current: "What it cannot hide is inference: which places are left can hint at a limit; in groups of two or three we warn before the first question, and About says it for everyone."
- Replace: "What it cannot hide is inference: in a group of any size, which places are left can hint at a limit (the prices of what's left can hint at the lowest budget); the app warns groups of two or three before the first question, and About explains small groups and late answers."
- Why: About's "What Defuse can't hide" covers only small groups, late answers, hand-added places, the link, allergies and the phone (`web/src/About.tsx:30-35`). PRIVACY row 11 says that in groups of 4+ the shown places can narrow the lowest budget to about one step. **Measured.** A judge who opens About finds the claim false.

**M2. Slide 7 sends a lone judge to "Start a plan" first, and she can't reach the value from there.** `launch/deck/index.html` line 155.
- Current: `<h2>Try it now. <span class="k">Start a plan, or open the sample.</span></h2>`
- Replace: `<h2>Try it now. <span class="k">See the sample, then start one for your group.</span></h2>`. Also add to the line 160 small print: "On the site, “See how it works” opens the sample: a fictional group, in your browser."
- Why: a new plan shows no places until 2 answers are in, or 3 for groups bigger than 3 (PRIVACY row 4). **Measured.** Alone in the room, she gets a waiting page and concludes nothing happens. My inference. The sample reaches the swap in a couple of taps. The landing button is called "See how it works", not "sample" (`web/src/Landing.tsx:17`). The rework also dropped "fictional" from the slide.
- Test: 5 people scan slide 7 cold. Pass if at least 4 see a list of places within 60 s.

**M3. Slide 9: "Nobody has to be the awkward one again."** `launch/deck/index.html` line 192.
- Replace: `<li>Nobody has to type a budget in the chat, the first time or the next.</li>`
- Why:
  - It sits in a list of shipped features but is an outcome promise. Groups of two or three can still guess (PRIVACY rows 1-2). Slide 2 tells people with a serious allergy to "say it anyway". **Measured.**
  - "Again" assumes a first use that worked, but slide 7 says no real group has used it.
  - It makes the person the awkward one, where slide 1 has the moment be awkward ("the awkward part"). The student with the limit hears herself labelled. My inference.
- Backfire: someone who can't eat something could read the new line as "nobody mentions food either". It only says budget, so the risk is low.
- Test: 5 students read slide 9. Ask "what does this promise you?" Pass if nobody says "nobody will know".

**M4. Slide 11 asks for something nobody can do: "this month", "with us".** `launch/deck/index.html` line 223.
- Current: `<li><b>3 to 5 groups:</b> plan one real meetup with us this month.</li>`
- Replace: `<li><b>3 to 5 groups:</b> use it for your next real meetup, then tell us how it went.</li>`
- Why: today is Nov 28 PST, so "this month" leaves two days. That is an ask nobody can meet, and it reads as fake urgency. **Measured** (the date). "With us" can read as the team coming to the dinner, which costs a friend group something. My inference.
- Test: ask 5 students "what would you be signing up for?" Fail if anyone says "they'd come" or "by Sunday".

**M5. QA 4 calls a hidden veto "the same" as a public one.** `launch/QA.md` line 15.
- Current: "…anyone can quietly rule out a place by overstating a limit, which is the same veto they have by saying 'not there' in the chat, without having to give a reason."
- Replace the whole answer: "We can't check, and we don't try: anyone with the link can quietly rule out a place by overstating a limit, and unlike saying 'not there' in the chat, nobody can ask them why. That is the trade, because the privacy that hides a made-up limit is the same privacy that hides a real one; the list only shrinks, it opens nobody's answers, and nothing on the page says whose answer did it."
- Why: a veto in the chat can be questioned; a private one can't. A judge who asks about lying is testing for spin, and "the same veto" is an equivalence she can knock down in one sentence. My inference. Naming the trade is the more credible answer.

## MINOR

- **m1. Slide 4 headline, line 112.** "Nothing says why." → "The page doesn't say why." This is SPEC §8's variant 2. The organiser's view does show that answers changed (PRIVACY row 4). **Measured.**
- **m2. Slide 5 bullet, line 125.** "Each person's answers stay private from the group." → "Your answers stay private from the group." This is claim 1's own wording. The small print below it already covers inference.
- **m3. Slide 8, line 171.** "233" is stale: `npx vitest run` at 17:32 gave "246 passed | 1 expected fail". **Measured.** Put 246 on the slide and in NOTES 8.
- **m4. Slide 8, line 177.** "669 leaky and 352 clean messages, written to slip past it." → "669 leaky messages written to slip past it, and 352 clean ones." The clean messages weren't written to slip past it.
- **m5. Slide 8, line 179.** "0 to 5 per set" → "0 to 5 per set of 40 to 63 clean messages". The denominators are in `docs/AUDIT.md:99`. Without them, 5 sounds like nothing; it is up to about 1 in 10.
- **m6. QA 9 question.** "The leak check misses some leaks on new, hard text." → "The leak check misses one leak in five, or more, on new text. Why trust it?" Rehearse against the judge's blunt version, not a softened one. The answer itself is good.
- **m7. QA 10.** People don't type a budget; they tap a spending band and can skip it (`MemberForm.tsx:101`). Add a first sentence: "You don't type a number: you tap a spending band, and every question can be skipped." Fold the old "Every question can be skipped" into it. This is the strongest reassurance, and it is missing.
- **m8. QA 14.** "Their limits don't count, so the list can leave them out" can be read as the person being left out of the plan. Replace with: "Their limits aren't counted, so the places may not fit them; if they open the link later, the page says “You haven't added yours. You still can.” and their answers count at the organiser's next update. The group never sees who hasn't answered; only the organiser sees how many have."
- **m9. DEMO B line 35.** "Say nothing." is an order to the room. The old "You don't have to say anything." gave permission, which is the product's whole stance. Restore it (my inference; it costs 3 words).
- **m10. DEMO B line 40.** The room never learns that the late answer was Drew's "no pizza", so the next line, "Drew never had to type 'no pizza'", lands cold. Change "A fourth person answers late and privately." to "Drew answers late and privately: no pizza."
- **m11. DEMO B pace.** 374 spoken words plus 8 s of planned silence leaves about 143 words a minute and no slack for tab switches. The first line to drop if a rehearsal runs long is the cost line, line 49, since slide 10 says it already.
- **m12. NOTES 11.** The notes say both "web link first, then the group-chat agent" and "the group-chat agent ... is not part of the ask". Keep the second. Also change "one reviewer" to "one independent reviewer".

## Checked, no change
- Slide 6 "Defuse can only filter what you tell it." matches claim 8 word for word. The slide 9 features match the code: `Plan.tsx:579` reuses the title and size, and the `MemberForm.tsx:168` checkbox shows on the last step, never pre-ticked. The slide 8 red-team totals add up (181+488 and 109+243; AUDIT:99).
- No competitor is named. Estimates are marked (slide 10, DEMO B line 49). QA 9 and 12 are honest as rewritten.
