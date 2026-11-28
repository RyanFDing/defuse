VERDICT: CHANGES (19)

Scope: every template in `src/agent/words.ts` as seen in `docs/reviews/AGENT-REPLIES.md`. One template is not in `words.ts`: the refused plan name is hard-coded at `src/agent/agent.ts:227`; move it. Evidence is my inference unless labelled; nothing here has been tested on people yet.

Landed from `PSYCH-IMESSAGE.md`: group intro wording, time-first private text, no link, "no reply is fine", private stop, blurt moved to private, no group tapbacks, batched update (11 min), no "Options updated." in groups of 3 or fewer. Not landed: a one-line group answer to "what is this?" (#11), "skipping is fine" on the spend question.

## BLOCKER

**B1. Privacy overclaim.** `whoSees`: "Only me. The group never sees what you tell me privately, only places that work for everyone, with no names and no numbers." Also "Only I know that." (`privateAck`), "Only I see it." (`askSpend`), "Only I see your answer." (`privateFirst`).
- Casey asks who can see her budget and allergies and is told "Only me." SPEC-IMESSAGE section 6 says a model endpoint sees each message when a key is set; IMESSAGE I7 says the line operator can read threads. A false promise about money and health, and the organiser takes the blame when it breaks.
- Replace `whoSees`: "Not the group. They see places that work for everyone, with no names and no numbers. Your texts also pass through the service that carries my messages." Replace "Only I know that." with nothing: "Got it: up to $10. Text me anytime to change it." Replace the others with "The group won't see it."
- Test: five people read it and say who could read their text. Pass if none says "only the bot".

## MAJOR

**M1. `notOrganiser`** (group): "No, only Alex can do that. Anyone can vote with a number." Blake is corrected in public (#13), and no vote is open yet, so the second sentence is wrong. Send it privately to the sender: "Only Alex can post places early. I'll post them once enough people have answered." Test: five people see the group view; pass if nobody says Blake was told off.

**M2. Refused plan name** (group): "No, I can't use that as the plan's name: I keep food, money and other limits private. Try "plan study session Thursday"." After "cheap eats for casey" it publicly scolds Alex and names "money", pointing at Casey. Reply to Alex privately: "I can't use that as the plan's name, because the whole chat sees it. Try "defuse plan study session Thursday"." Post nothing in the group. Test: ask Casey and an observer; pass if neither says it was about Casey.

**M3. `nothingFits`** (group): "No places on my list work for everyone yet. Alex can pick a place here in the chat." In a chat of four, this makes people look for the hard one (the $0 member, the nut allergy). Replace: "I couldn't find places to suggest this time. Alex can pick a place here in the chat." Test: after a $0 answer, ask five people "who is the problem?"; pass if nobody names a person.

**M4. `privateAckLate`:** "The places already posted don't include this yet. I'll update them once another answer changes too, so nobody's answer stands out, and I won't say why." Blake adds "no dairy" (#26) and gets no date; "I won't say why" sounds sinister. For a food limit it is a safety gap: she may think it is handled. `alreadyUp` ("I'll update them when answers change.") contradicts it. Replace for food: "Got it. The places posted may not fit this, so please check the menu. I update the list in batches once two answers have changed, so a change can't be traced to one person." Other changes: "Got it. The posted places don't reflect this yet. I update them in batches once two answers have changed." `alreadyUp`: "The places are up. I update them in batches when answers change." Test: five people read #26 and say whether the allergy is handled; pass if fewer than two say yes. Backfires for people who want instant updates; that is the cost of the anonymity rule.

**M5. `options` bubbles:** "1) Café Milano, $, options for everyone" / "2) Sweetheart Café, $, within walking distance" / "3) Caffe Strada, $, open during your window." The reasons are assigned by position (`REASONS`), not by place, so they can be false (Strada's reason changes between #23 and #27). "options for everyone" is no reason and overclaims to an allergic person. `price_label.replace(" (estimate)", "")` strips "estimate", so a guess looks certain; "$" is never explained to someone who said "$10". Replace: drop per-place reasons; "1) Café Milano, about $ each (estimate)"; last bubble: "These fit the answers I have. Check menus for allergies. $ means about $10 each. Vote with a number or a tapback. Closes Wed at noon." Test: five people answer "is the menu safe?" and "what is $?"; pass if one or none gets either wrong.

**M6. `noPlan`** to a stranger (#42, "hi who is this"; the harness shows `to undefined`): "No plan going yet. Say "plan dinner Thursday" in the group and I'll set one up." The question is not answered; an unknown number that dodges looks like a scam. Replace: "I'm Defuse, a bot that helps a group plan a meetup. I don't have a plan going with you. To start one, add me to your group chat and say "defuse plan dinner Thursday"." Also fix the undefined name. Test: five people read it; pass if at most one would block.

**M7. `privateFirst`, question bubble:** "Quick one: what time works thursday, before 7, after 7, or either? Only I see your answer. No reply is fine, I won't nag. Say stop and I'm gone." No am/pm, lowercase day, and for "Lunch" on Saturday (#36) it asks about 7, which makes no sense. In the message that decides whether anyone answers, this reads as automated. Replace: "Quick one: does Thursday work before 7 PM, after 7 PM, or either? The group won't see your answer. No reply is fine. Say stop and I'm gone." (lunch: use the plan's own hours). Test: show the lock screen to five people, "scam or not?"; pass if at most one says scam.

**M8. `movedToPrivate`:** "Hey Drew, you can tell me things like that here instead. It stays with me, and the group only sees places that work for everyone. Want me to plan around it? Just tell me here." Drew said he is allergic to shellfish in the group (#12); "things like that" and "it" do not say it was not used. Replace: "Hey Drew, I saw your note in the group. I haven't planned around it yet. Tell me here what you want me to use; the group won't see it." Test: five who blurted say whether it is in the plan; pass if all say "not yet". Backfires for someone who said it publicly to be heard; the text invites them, it does not hide it.

**M9. Sim intro line** (`web/src/Sim.tsx`): the banner passes (says simulator, not connected to iMessage, people fictional, estimates). The line below the title overclaims: "Add Defuse to a group chat and it plans out loud there... Nothing said privately ever shows up in the group." IMESSAGE.md allows only "runs in the simulator; iMessage hookup needs a line". Replace: "In this simulator, Defuse plans out loud in a group thread while it asks each fictional person privately what to plan around." Test: five people read the page top; pass if none thinks they can add it to their chat today.

## MINOR

1. `askSpend`: "Roughly how much would you like to spend? Up to $10, $15, $20, $30, or no limit." The $10 floor makes "free" feel odd. Replace: "What's a comfortable budget each? A number is fine, "free" is fine, and skipping is fine."
2. `privateAck` echo ("Got it: no peanut, tree nut."): reassuring in private because she can check the parse; keep it. Risk is a lock-screen preview at dinner; watch for it in the five-person test.
3. After "nothing"/"nope" (#16, #37) a spend question follows at once. Prefix the second question with "Optional:".
4. `needMore`: "Not yet: I post places once at least one more person has answered, so nobody's answers stand out." Replace: "Not yet: 2 of 4 have answered. I post once 3 have, so no one's answer can be guessed."
5. Voting line "Vote with a number or a tapback. Closes Wed at 12:02 PM." Odd minute; "tapback" is unclear to Android members. Use "Closes Wed at noon" and say "or react 👍". Do not shorten the real deadline.
6. `plan`: "Plan: Café Milano, Thu, Dec 3 · 6:00 PM–8:00 PM. 2522 Bancroft Way, Berkeley, CA." A person who voted for another place sees a decree. Use "Most votes: Café Milano, ..."
7. `onePlanAtATime`: replace "No, one plan at a time..." with "Study session is still going, so I can't start another yet. Alex can say "cancel plan" to end it; that deletes everyone's answers."
8. `cantDo` for "mushrooms??" (#21) reads as a brush-off; route it to `privateUnclear`. For booking: "No, I can't book tables. I can plan this meetup: text me what to plan around."
9. Group "lol what is this" (#11) gets no reply though `whoSeesGroup` exists. Answer once per person: "I'm Defuse, a bot Alex asked to plan this. I'm texting each person separately. Say stop to be left out."

## Passes
Organiser's own first text, `stopDone` (and silence on a second stop), `bot`, `what`, `help`, `onlyYou`, `privateUnclear` (safe on the injection case #19), `cancelled`, `status`, `couldNot`. Nothing comments on anyone's silence; the only deadline is real.

Open: check that votes cast before an update are not silently renumbered to a different place.
