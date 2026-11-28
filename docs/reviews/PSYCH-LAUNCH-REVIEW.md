VERDICT: CHANGES (12)

Audit of the launch deck, DEMO, QA and README. Report only. Test count re-run today (82 pass); the 41 browser checks were not re-run. Readers: A = judge on demo 40; B = skeptical student from a friend's link.

## BLOCKER

**B1. Hand-raise that outs the people the product protects.**
File: launch/DEMO.md, 3-minute table row 1 (and deck NOTES 2).
Current: "Raise your hand if you have gone along with a place you could not really afford. Keep it up if you did not say so."
Experience: a room of strangers, a student with a tight budget is asked to publicly show it, in a pitch whose whole point is that nobody should have to. The pitch performs the act it condemns. Evidence: my inference; consistent with PSYCH-RESEARCH's account of why people go quiet (the cost is being seen).
Fix, replace with: "Think of the last time a group picked a place and you went along. You do not have to say anything. That quiet is what Defuse is for." Deck NOTES 2: replace "Ask: who has gone along with a place they could not really afford?" with "Ask them to think of it, silently. No hands."
Test: five people watch both versions; predicted: nobody reports discomfort on the silent version, and at least one in five reports it on the hands version. Backfires for: judges who like participation.

**B2. "I can't eat that" is framed as something to stop saying, with no allergy instruction in the deck or README hero.**
Files: README.md line 5; deck slide 2; DEMO 90s opener.
Current: "Nobody has to say \"I can't afford that\" or \"I can't eat that\"." / "'I can't eat that' are sentences people swallow" / "Nobody wants to type 'I can't eat that.'"
Experience: a student with a serious allergy hears that not saying it is fine and that the tool handles it. The code cannot filter a hidden allergy; the form says "For a serious allergy, also tell the group or the place" (MemberForm.tsx:120), but neither the README's lead nor the deck says this. Health risk from a claim stronger than the code. Evidence: code (MemberForm.tsx); my inference on how it reads.
Fix, README hero last line: "Nobody has to announce their budget or their picky foods. If an allergy is serious, still tell the group or the restaurant; Defuse can only filter what you tell it." Deck slide 2 second line: "Nobody wants to type “I can't eat that.” (For a serious allergy, say it anyway; Defuse cannot promise.)" and the same sentence in DEMO 90s after the opener. Add the allergy instruction as its own bullet in README "Honest privacy limits".
Test: show the README top to three people with an allergy; ask "what do you still need to do yourself?" Pass: all three say tell the group/place.

## MAJOR

**M1. Slide 6 headline claims a capability that does not exist yet.**
Deck slide 6; DEMO 90s and 3-min. Current: "Or just add it to the group chat." / "You can also add Defuse to the group chat." Judge glancing for ten seconds reads "works in group chats"; only the status bar says otherwise. IMESSAGE.md allows only "runs in the simulator; iMessage hookup needs a line". Label: code/doc. Replace: slide h2 "The same planner, as a group-chat agent." with the status bar kept; script: "The same planner also runs as an agent in a group chat. Here it is in the simulator." Test: show slide 6 for 5 seconds, ask "does it work in iMessage today?"; pass: 0 of 5 say yes.

**M2. "It's live. Live sample." — contradiction.**
Deck slide 7 h2; DEMO "It's a live sample today"; README "Open the live sample". A student hears "live", opens it, finds fictional people and a plan that stays in their browser: looks fake. The README status note says so but sits below the images and after the link they already clicked. Replace slide h2 with "Try it on your phone. It's a sample." ; DEMO: "It is a sample today: fictional people, in your browser."; README link text "Open the sample". Move the Status note directly under the tagline. Test: 5 students open the link cold; pass if none expect real people's data.

**M3. Slide 8 stat cards show only the flattering numbers at large size; the 65% is small print.**
Current big numbers: "81 automated tests", "41 checks...", "300 random cases", "0 / 109 false alarms". Small: "first pass caught 86%, 65%, 67%". AUDIT.md says the 0/109 "probably means the check is not yet strict enough". Works only if the judge doesn't read. Also "81" is stale: tests now run 82. Fix: lead card "65% worst first-pass catch on text written to slip past the leak check" in the accent size; "0 / 109" gets the AUDIT caveat; change 81 to 82 (or drop counts that drift: "tests pass"). Test: 8 seconds of looking; at least 3 of 5 say "about two thirds".

**M4. "7 days, then it all deletes" is stronger than the source claim and untrue in sample mode.**
Deck slide 5 ("7 days, then it all deletes."), DEMO 3-min ("Plans and answers delete after seven days"). SPEC-WEB 8.4 allows "This plan deletes itself after 7 days. You can delete your answers any time."; PRIVACY row 12 notes backups follow the host's retention, and the live site has no backend. Replace: "7 days, then the plan deletes itself." and say once: "In the sample nothing leaves your browser."

**M5. Demo line pins "can't be pinned on one person" without the small-group hedge.**
DEMO 90s row 8 and deck slide 4 text. QA 3 hedges ("small groups can still guess"); the 90s and slide 4 do not, and the 90s version is the one a judge will remember. Replace 90s: "...so one answer can't be singled out, except in very small groups."

**M6. Eagerness and invented numbers.**
QA 7 "answers in about a minute" and "40-message thread" (also deck slide 9): untimed, unsourced. Replace with "a few quick questions" and "a long thread". Test: time 5 people; publish only a measured median.

**M7. Another product is named in the public README and deck.**
HANDOFF rule 9 and DEMO "Do not say" forbid naming other products in anything public. README (section heading, five link rows, hackathon lines), deck slide 11 and its NOTES, and QA 13 name the hackathon's bot platform. A student sees the rows of links as clutter and as a second, unrelated product. Replace with "the hackathon's bot templates" in deck/QA, and move the README templates section to docs/ or reduce it to one sentence without links. Test: grep -i for the platform name across README, launch/.

**M8. The feeling is told, not shown.**
Deck slides 2 and 4. Slide 2 is text only; slide 4 shows two screens differing only by a shorter list, and the green on-page note "nothing on the page says why" narrates the silence. A judge on demo 40 sees "fewer places" and no cost to anyone. Fix without redesign: in slide 4 captions name what disappeared ("the $$ place is gone") and in the demo say the one human line after the pause: "Blake never had to type a number in the chat." Test: 5 people, 10 seconds on slide 4; ask what just happened; pass: 4 say "someone's limit was respected without them saying it".

## MINOR

**m1. Slide 10 "Free to run: $0"** sits above a $100/month agent. Replace with "The web link costs $0 to run." and keep the $100 card. QA 11 likewise: "The web link costs $0 ..." Basis: README says free tiers "fit"; not exercised at scale.

**m2. Hackathon wording in NOTES 11** "..., Best Student Use Case, as five ..." reads as an award. Replace with "in the Best Student Use Case track". README already says "track".

Passes: slide 1 lands in ten seconds; slide 6's status bar and QA 12 use the allowed iMessage wording; no joke targets money or allergies.
