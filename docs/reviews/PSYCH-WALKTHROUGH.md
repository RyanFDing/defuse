VERDICT: CHANGES (13)

Psychologist review of `launch/walkthrough/index.html` (BEATS as of 9f39dfc, frames in `img/`) and the live-status wording in `launch/DEMO.md`, `launch/QA.md`, `launch/deck/index.html`. Two readers: a tired judge (one pass, sound off, judging if the team is honest), and a student who is the one typing "i can't really afford" (checking whether the page makes her look poor or tells her she's safe when she isn't). Pace = caption words / beat seconds (the test allows at most 3.3).

Arrival state: Priya, a second-year judge, on her 31st demo at 17:40. She lets it play once with no sound and reads the big caption, not the grey cue. What she wants to know: is the problem real, does the product work, and is this team overclaiming. A student watching the same page asks whether the page makes the broke person a punchline.

The chat illustration lands as written, without mocking: the typing happens in *your* compose box, nobody in the thread reacts, and the deleted text is lowercase and cut off mid-sentence. Three things weaken it: the order, the missing pause, and the place it names (M3, M4).

## BLOCKER

**B1. DEMO.md still says one answer "can't be singled out".** The walkthrough's organiser beat dropped this line in 9f39dfc, but the presenter script didn't.
- Current, `launch/DEMO.md` line 23: "…Places only change after two people's answers have changed, and then on the hour, so one answer can't be singled out, except in very small groups."
- Replace with: "A place changed. Nothing on the page says why, or whose answer did it. Places change only after two people's answers change, and only on the hour. In small groups, people can sometimes still guess."
- Current, line 44: "…and only once at least two people's answers have changed, so one answer can't be singled out, except in very small groups."
- Replace with: "One place changed. Nothing on the page says why. Places update only when the organiser taps Update, and only once at least two people's answers have changed, so it's harder to tell whose answer it was. In small groups, people can sometimes still guess."
- Why: `docs/PRIVACY.md` row 3 says "Partly protected. With exactly two changes, each of the two can be suspected." One real change plus one throwaway answer can also meet the two-change rule, in a group of any size (**measured**: the PRIVACY row and its code references). "Can't" is a promise the code doesn't keep. "Except in very small groups" also suggests larger groups are safe. On top of that, the sample's own note calls its group of 4 "this small".
- Test: grep the launch folder for `singled out`. It should return 0 hits, then add the phrase to the banned-words test.

## MAJOR

**M1. The allergy line is buried in the grey cue of the busiest beat.** This undoes the fix from PSYCH-LAUNCH-REVIEW B2.
- Current, beat 1 cue: "A group chat. Someone starts to reply and deletes it. (For a serious allergy, still tell the group or the restaurant: Defuse can only filter what you tell it.)" Caption plus cue is 50 words in 9 s (5.6 a second) while the chat animates. **Measured** by counting. In DEMO.md the same line is spoken; here it is the smallest text on the page.
- Replace, beat 1 cue: "A group chat. Someone starts to reply, then deletes it."
- Replace, beat 4 caption (24 words, pace 2.7): "Each person answers privately, on their own phone: free times, how much to spend, foods they can't or won't eat, how far they'll walk."
- Replace, beat 4 cue: "Blake's private view, with a nut allergy. “Defuse can only filter what you tell it. For a serious allergy, also tell the group or the place.”" This quotes the app word for word (`web/src`, so the quote test passes). It sits next to the frame that shows "Peanuts and tree nuts", and it drops the cue's "Nobody else in the group sees this", the "nobody" wording the brief flags.
- Why: a student with an allergy who watches with no sound must not leave thinking the group never needs to know. My inference about how people read; the code limit is **measured** (PRIVACY row 10).
- Backfire: none likely. The line costs no screen time.
- Test: 5 viewers, one silent play, then ask "if you had a serious allergy, what would you still do?" Pass if at least 4 say tell the group or the place.

**M2. The simulator posts Sliver Pizzeria right after Drew says "no dairy".**
- On screen, frame 08: "Options updated. … 1) Café Milano, $" and right under it "2) Sliver Pizzeria, $". Beat 12 then says: "Drew's private thread: “no dairy” stayed here."
- Why: `data/venues.json` lists Sliver as `serves: ["pizza"], prominent: []`, so the menu-word filter lets it through a dairy limit (**measured**; PRIVACY row 11, "listed menu words only"). A judge who has just been told the agent "posts only places that fit everyone" sees pizza after "no dairy" and decides the filter is broken. An allergic student decides it's unsafe. The same thing happens on the live `#/sim` that the QR code opens.
- Fix, proper (engineers, `web/src/Sim.tsx:42`): make Drew's late text a limit the data visibly enforces, e.g. "wait, actually no pizza for me". Then re-shoot frames, and beat 12's cue becomes "Drew's private thread: “no pizza” stayed here."
- Fix, walkthrough only: re-crop 08 so it ends above the "2) Sliver Pizzeria" bubble. Beat 11 cue becomes: "No words. The group thread just says “Options updated.” Nothing says why."
- Test: show frames 08 and 09 to 5 people and ask "did it work?" Pass if nobody says "it still suggested pizza".

**M3. The opening chat names Sliver as the place someone "can't afford". Two beats later, Sliver is listed as fitting everyone.**
- Current: `dinner after the midterm? thinking Sliver 🍕`
- Replace with: `dinner after the midterm? thinking that sushi place downtown 🍣`
- Why: frame 03 lists Sliver Pizzeria under "Places that work for everyone", next to Blake's "Up to $10" (Sliver's `typical_usd` is 10; **measured**). The hook says this person can't afford it, and the product then offers it to her. An attentive judge sees the logic break. It also casts a real $10 local business as the unaffordable one, which reads odd and slightly mocking to a student on a budget (my inference). Leaving the place unnamed keeps the illustration generic.
- Test: ask 5 viewers "did the person who couldn't afford it get a place they could afford?" Pass if at least 4 say yes without hesitating.

**M4. The hesitation doesn't read, so the deletion looks like a typo fix.**
- Current, `typeAndDelete()`: typing starts at 0 s, before "down" (1.6 s) and "sure 👍" (3.0 s) appear. The pause before deleting is one 120 ms tick (`back = "wait"`), and deleting runs at typing speed. With reduced motion, nothing shows at all.
- Fix: start typing at about 3.6 s, after Drew's reply. Type at 110 ms a character (about 2.3 s). Hold for 1.5 s with the caret blinking. Delete at 50 ms a character (about 1 s, like holding backspace). That finishes by about 8.4 s, inside the 9 s beat. With reduced motion, show the text statically and muted, struck through, with "(not sent)" after it.
- Why: the feeling is "everyone already agreed, I start to say it, I stare, I give up". That needs the agreement first and the stare second (my inference). As written, it neither mocks nor lands.
- Also change the header `<small>Alex, Blake, Casey, Drew</small>` to `<small>Alex, Casey, Drew, you</small>`. Today three named people speak, so the one typing must be Blake, and beat 4 then shows Blake's "Up to $10". The demo performs exactly the guess it says is hard. "You" puts the viewer in the seat instead.
- Backfire: a viewer who did say it out loud might read "you" as "you'd stay quiet". The caption "Neither wants to type it" describes; it doesn't prescribe, so the risk is low.
- Test: 5 silent viewers, then ask "what happened in the chat?" Pass if at least 4 say they wanted to say they couldn't afford it and didn't.

**M5. The live-status line (item 2) is honest in substance but reads like a clean pass.**
- Basis: HANDOFF 17:00 and DECISIONS lines 91-97 say the run found one HIGH leak plus mediums, all fixed (**reported**). Fix commit 6ced586 is in `origin/finish`, and `site.yml` runs `npx convex deploy` on every push (**measured**). Whether that deploy succeeded: not checked.
- Current, deck slide 7 small print: "The backend is deployed and a reviewer has run the flow end to end on it. No real group has used it yet." The walkthrough end card says the same, and DEMO line 52 says "a reviewer".
- Three gaps:
  - "a reviewer" sounds like any person, and is "a" here but "one" elsewhere.
  - "the flow" sits next to the simulator QR, but the agent has never run live.
  - It hides that the run found a leak. Saying so helps a judge's trust (my inference).
- Replace (slide 7, end card): "The live site is up. One independent reviewer ran the web flow on it end to end and tried to break it; we fixed what they found. No real group has used it yet."
- Replace (DEMO lines 26 and 52, spoken): "The live site is up and one independent reviewer has tested it, but no real group has used it yet."
- Condition: if the reviewer was an AI agent and not a person, write "One independent review agent ran…". A judge will ask "who?".
- Only say "we fixed" once the 17:00 deploy is confirmed green. Otherwise say "we fixed what they found in the code".

## MINOR

- **m1, beat 9.** Current caption: "…In very small groups, people can still guess." Replace with: "Places change only after two people's answers change, and only on the hour. In small groups, people can sometimes still guess." (20 words, pace 2.9). This matches the note on screen ("In a group this small…", a group of 4). The ring also circles "Copy message for the group chat", which the caption doesn't mention. Move it to "4 of 4 answered" (`left:6%;top:80%;width:88%;height:5%`). New cue: "Alex as organiser: only how many have answered, not anyone's answers." (That matches About: "No. Only how many have answered".)
- **m2, beat 5.** Current: "The group only ever sees places that fit everyone." Replace with: "The group only sees places that work for everyone. No names. No budgets. No reasons." This is SPEC §8 claim 2's wording. Dropping "ever" also squares with the frame's "fits the answers people have added so far".
- **m3, beat 7.** Current cue: "Three seconds, no words. One place has been swapped for another." The beat is 4 s, there is no ring, and the swap is invisible unless you remember the old list. Replace with: "No words. Sliver Pizzeria is gone; Café Milano is new." Add a ring on the Café Milano card in 05-after (`left:4%;top:42.8%;width:92%;height:19.7%`).
- **m4, page header.** Current: "Sample run: the people are fictional and the screens come from the sample page and the simulator." The chat is neither. Replace with: "Sample run: the people are fictional. The opening chat is an illustration; the other screens come from the sample page and the simulator." Also raise `.illus` from 11px to 13px.
- **m5, end card.** Current caption: "The sample is fictional people, in your browser. The backend is deployed, but no real group has used it yet. Try it: scan the code." There are two codes, and "The site" opens the live site, not the sample. Replace with: "The sample's people are fictional. The live site is up, but no real group has used it yet. Scan to try it." (21 words, pace 2.6.)
- **m6, `launch/DEMO.md` line 57.** Current: "One reviewer ran the live flow; nobody else has." "Nobody else" is likely false, since the team opened it (my inference). Replace with: "One independent reviewer ran the live flow; no real group has used it."
- **m7, deck NOTES 7.** Current: "Left QR: the sample." The left QR is "The site" (rding.dev/defuse). Replace with: "Left QR: the live site. Right QR: the group-chat simulator."
- **m8, DEMO line 17.** Current: "Keep the awkward part private." The walkthrough says "Keep the awkward part out of the group chat.", which is more exact because the operator can read answers (SPEC §8 claim 9). Use the walkthrough's line in DEMO A and B.

## Checked, no change
- Pace: every caption is at or under 3.3 words a second. Beat 1 is too dense only once the cue is counted (fixed by M1).
- Nothing names a competitor. Estimates are marked (footer and frames). The fictional labels are visible on every real frame.
- `launch/QA.md` lines 3, 45 and 48 are honest and well worded as they stand. Line 48's "one reviewer" should become "one independent reviewer" to match M5.
