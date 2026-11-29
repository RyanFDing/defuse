# Launch critic: deck, walkthrough, DEMO, QA (17:25 PST, `finish`, working tree)

**Verdict:** Honest and nearly clean on privacy, but it still reads as a team's notes, not a product launch. The stage script runs about 3:40, the deck's colours don't match the product, and four slides give a hedge the space a claim should have.
**Fix first:** cut the stage script to 3:00 (B1), then deck slides 3, 7, 8 and 9 and the QA gaps.

Method: deck at 1280x800 and 390x844, all 11 slides (no overflow, no console errors); walkthrough played and stepped through at both sizes; `npx vitest run` = 200 passed + 1 expected fail; claims checked against `src/core/service.ts`, `src/core/keys.ts`, `convex/`, `web/src/`, `docs/PRIVACY.md`. No competitor is named in any public file (Grok Bot is settled in DECISIONS line 34). This review skips what DECK-CRITIC already got fixed and what PSYCH-WALKTHROUGH covers (allergy cue, Sliver after "no dairy", "singled out", beat-7 cue, NOTES 7, tagline in DEMO).

## BLOCKER

**B1. `launch/DEMO.md` part B doesn't fit in 3 minutes, so the ask gets cut off.** The spoken lines come to 482 words (measured): about 3:13 at 150 wpm, plus 8 s of scripted silence and two tab switches, so about 3:40. The 51-word closing line with the QR codes is the part that gets dropped.
Cut these rows entirely:
- "Before anything reaches the group it goes through a leak check…" (40 words; QA 9-10 cover it).
- "It asks time first, then spending, then food…" (37).
- "Say 'stop' anywhere and it stops…" (23).

Then change "To be exact: this is a simulator. It runs in the simulator; iMessage hookup needs a line. It has not sent a real iMessage." to "It runs in the simulator; iMessage hookup needs a line. It has never sent a real text."
That brings it to about 370 words, which is 3:00 with the pauses. Why: a judge scores the last thing they saw, and right now that would be the timer.

## MAJOR

**M1. Deck: its colours and wordmark aren't the product's.** The deck uses orange `--acc:#c2410c` and "Defuse". Every screenshot, the walkthrough and the app use green `#2f6f5e` and the "defuse." wordmark. The orange headlines next to green phones look like two projects pasted together.
Fix: in `launch/deck/index.html` `:root`, set `--acc:#2f6f5e` (dark mode `#6cc3a8`), keep `--acc2` for links, and make slide 1's h1 `defuse<span class="k">.</span>`. Why: the PRO-BAR bar is "an actual product", and a product's pitch uses its own brand.

**M2. Deck slide 3: three phones about 165 px wide at 1280x800, with text about 5 px. Nobody past row 2 can read them.** The phones also show two different plans ("CS 61B study session · Sun, Nov 29" and "Study session · Thu, Dec 3").
Fix: show one phone, the group page (`phone-12`), at `max-height:70vh`. Below it, put the three steps as 28px text: "1. Each person answers alone. 2. The group sees only places that fit everyone. 3. Vote, lock, calendar." Re-shoot the final-plan image from the same sample plan, or drop it. Why: a picture the room can't read is clutter.

**M3. Deck slide 8: one number is out of date, the weakest number is the biggest thing on the slide, and the grid has a hole.**
Current: `<b>140</b><span>automated tests pass</span>`. `npx vitest run` now gives 200.
Current: the hero card `<b>65%</b><span>worst first-pass catch…</span>`, and the same 65% again in the right card.
Replace: drop the 65% card. Use two cards side by side: `<b>200+</b><span>automated tests pass</span>` and `<b>54</b><span>checks in a phone-size browser walk</span>`. Re-count the 54 with `scripts/e2e.mjs` on pitch day. Keep the red-team card as it is.
Why: a tired judge reads the biggest orange number as the headline, and "65%" reads as failure. The red-team card already says it honestly.

**M4. Deck slide 7, the call to action, leads with a disclaimer and ends with four sentences of hedging.**
Current h2: `Try it on your phone. <span class="k">Sample is fictional.</span>`. Small print: "The live site is up. One independent reviewer ran the web flow on it end to end and tried to break it; we fixed what they found. No real group has used it yet. The sample page has fictional people."
Replace h2: `Try it now. <span class="k">Start a plan, or open the sample.</span>`. Small print: "Live, and tested end to end by one independent reviewer. No real group has used it yet."
Why: the slide is there to get people scanning. One honest line is enough, and "fictional" is already on the sample's own banner.

**M5. Deck slide 9 is still the "expectation" slide, although the return feature is now built.**
Current: h2 "Why we expect students to come back", the bullets, and `<p class="status">Our expectation, to test. Not a measured result.</p>`.
Replace h2: "Built to be used twice". Bullets:
- "<b>Plan the next one</b>: one tap reuses the title and the group size."
- "<b>Remember my answers</b>, on this phone only, for 30 days. Off by default."
- "Nobody has to be the awkward one again."

Small print: "Whether groups come back is untested."
Why: this replaces an apology with two shipped features (`Plan.tsx:578`, `MemberForm.tsx:168`).

**M6. Deck slide 5 still uses the labels DECK-CRITIC #9 flagged ("Pool… Filter… Leak check… Two changes…"), and the image is still the late-member variant.**
Replace the list with three bullets:
- "Each person's answers stay private from the group."
- "The group sees only places that fit everyone."
- "Places change only after two people's answers change, on the hour."

Keep "7 days" and the "Not protected…" line. Swap the image for the normal first screen (not the "These places are already up" variant).
Why: jargon before the demo makes the room work. The labels belong in the notes.

**M7. `launch/walkthrough`: as a silent pitch it asks people to read three things at once.** Caption and cue together run 4.4 to 5.7 words a second on beats 1, 3, 5, 8 and 9 (measured). Silent beats show a big grey "(no words)" while the real message sits in the small cue. The quote marks make the captions read as a script.
Fix:
- Hide `.cue` by default and keep it only behind a "Show presenter notes" toggle.
- On silent beats, put a short label in the `.say` slot instead of "(no words)": beat 7 "Café Milano is in. Sliver Pizzeria is out.", beat 11 "The group just sees “Options updated.”", beat 12 "Drew's “no dairy” stays private."
- Drop the curly quotes around captions.

Why: a real product's demo page shows one line at a time. A production script shows stage directions.

**M8. `launch/QA.md` is missing the three questions judges ask most and spends three slots on soft ones.** Q7 is a softball, Q10 is a follow-up to Q9, and Q14 asks two questions at once and repeats Q8's deletion line.
- Replace Q7 with **"Why not just DM the organiser?"** "Then the organiser knows, and often they're the friend you least want to tell; Defuse keeps answers private from the group, including the organiser. The organiser also never has to filter places by hand or explain why one was dropped."
- Fold Q10's first sentence into Q9, then use Q10 for **"Why would anyone trust a link and type a budget into it?"** "It comes from a friend in your own group chat, and it asks for no account, email or payment; the preview shows only the plan's title and days. Every question can be skipped, and the first screen says plainly that the site's operator can read answers."
- Replace Q14 with **"What if someone never answers?"** "Their limits don't count, so the list can leave them out; only on their own phone does the page say 'You haven't added yours. You still can.' The group never sees who hasn't answered; only the organiser sees how many have."

Why: these are the first three questions a skeptical judge asks, and all three have true, strong answers in the code.

**M9. `launch/QA.md` Q1 and `DEMO.md` B claim a warning the app shows only in small groups.**
Current Q1: "…which places are left can hint at a limit, and we say that before anyone types." Current DEMO B: "We tell people this before they type anything."
Replace Q1: "…can hint at a limit; in groups of two or three we warn before the first question, and About says it for everyone."
Replace DEMO: "The app says all three: the operator line on the first screen, the small-group warning before the first question, and the allergy line on the food question."
Why: the inference warning exists only for groups of two or three (`Plan.tsx:268,276`, `Create.tsx:106`), and the allergy line appears during the form, not before it (HANDOFF rule 10).

**M10. `launch/QA.md` Q4 (lying) dodges the real attack.**
Current: "We can't check and we don't try; a person who understates a limit just narrows the places for everyone, and nothing on the page says whose answer did it. Prices, hours and walk times are estimates, and we label them as estimates."
Replace: "We can't check, and we don't try: anyone can quietly rule out a place by overstating a limit, which is the same veto they have by saying 'not there' in the chat, without having to give a reason. The list only shrinks, nobody gains access to anyone's answers, and nothing on the page says whose answer did it."
Why: the second sentence currently answers a different question.

## MINOR

- **QA two-sentence rule.** Q8 and Q15 have three sentences. In Q8, merge "We say so on the first screen and on About." into the first sentence with a semicolon. In Q15, drop "Then other campuses; today it covers near UC Berkeley campus only." and put it in the notes.
- **QA 12.** Current: "a Mac left on is free". Replace with: "a Mac you already own, left on, could work instead (untested; it can't start a new group chat)". Why: `docs/IMESSAGE-COSTS.md` "Free option", and DECISIONS line 106 (the Mac bridge was tested only against a fake `chat.db`).
- **DEMO B cost line.** Current: "It costs nothing to run, because the core needs no model." Replace with: "The web link costs nothing to run: free hosting, and the core needs no model." Why: "It" also covers the agent, and the next clause prices the agent at $100.
- **DEMO A and B, closing line, and walkthrough beat 14.** Current: "The sample is fictional people, in your browser." Replace with: "The sample's people are made up, and it runs in your browser." Why: it's ungrammatical, and it is the last thing judges hear.
- **DEMO A.** Current: "That is a simulator. It runs in the simulator; iMessage hookup needs a line." Replace with: "It runs in the simulator; iMessage hookup needs a line." Why: it says "simulator" twice in nine words, which reads as stacked hedging.
- **Deck slide 4.** Current h2: "Late answers swap a place, on the hour." Replace with: "Two private answers change. One place swaps." Also widen `.swap` cards (`grid-template-columns:1.3fr 1fr` on `.in.two.rev`) so "Gardner Stacks study rooms" doesn't wrap onto four lines. Why: "on the hour" means nothing before slide 5.
- **Deck slide 11.** Current: "Then we try the group-chat agent with the groups that want it." Replace with: "Scan, or find us after. We'll set it up with you." Why: the second bullet is the team's roadmap, and it's not part of the ask.
- **Deck at 390x844, slide 3.** DECK-CRITIC #11 is still open (three phones about 110 px wide). M2 fixes it.
- **Walkthrough at 390x844.** The phone is `46vh` tall, so screen text is about 5 px and the caption falls below the fold (the page is 999 px tall). Under 760 px, put the caption above the phone and let the phone take the full width (`width:100%;height:auto;max-height:none`).
- **Walkthrough end card.** QR codes drawn inside a phone frame tell people to scan a phone with a phone. Render the end card full width outside `.phone`, or drop the frame for that scene.
- **Red-team numbers.** Lane D3 has sets 4-7 (408 more leaky messages) with no first-pass scores in `docs/AUDIT.md`. When AUDIT records them, update slide 8, NOTES 8 and QA 9 in the same commit, or the deck will cite a smaller red team than the repo has.
- **Deck slide 6 private thread.** "allergic to peanuts and tree nuts" → "Got it: no peanuts or tree nuts." sits on the slide with no allergy caveat. Add it to the h2 block's small print: "Defuse can only filter what you tell it."

## Checked, holds

- 128-bit keys stored only as SHA-256 (`src/core/keys.ts`).
- 7-day purge, run hourly (`convex/crons.ts`).
- Two-change rule and next full hour at least 10 minutes out (`service.ts:372-378`).
- Vote counts shown to the organiser only.
- `og` copy matches PRO-BAR M5 (`src/core/preview.ts`).
- The group page is built from closed lists (PRIVACY row 9).
- "Nothing on the page says why" is used consistently.
- None of the banned words ("secure", "encrypted", "anonymous", "safe") appear in any launch file.
