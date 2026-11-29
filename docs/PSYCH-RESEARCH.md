# Defuse: psychology research (research mode)

Date 2026-11-28. Scope: a student receives a Defuse link in a group chat and is asked for budget, allergies, diet, avoids, free times, walking distance.

**Evidence limits, stated up front.** Search returned no direct Reddit threads; the "own words" evidence is news rewrites of Reddit threads, advice articles and app reviews. No source measures under-reporting of allergies or budgets in a group-planning tool. Anything about Defuse's own screens is **my inference** until tested. Labels: **measured** (a number from a study or product), **reported** (what people say), **my inference**.

## 1. Arrival state

Maya, 20, junior at Berkeley, works 10 hrs/week at the library. She is in a 6-person group chat for a CS project. Between lectures, standing in line at a cafe, she gets a notification: "Sam: ok everyone fill this so we can pick a place for Saturday [link]". She has one thumb free and about 10 seconds of attention. She wants the group to stop bickering and pick somewhere. Her fears: that the place picked is $18 a plate when she has $9 to spend; that she will have to say so in front of people; that a link from a classmate leads to something that wants data. She has a mild shellfish allergy she normally manages quietly. She does not know the tool, and the group has two people she barely knows.

## 2. Evidence summary (by your four questions)

**Q1. What they fear when asked for budget and allergies by a link**
- Being seen as cheap or broke. Reported: friends reacted to a person who only paid for what they ate by calling them cheap and saying even-split was easier; threads and advice pieces say the real fix is agreeing rules before ordering. Reported (advice pieces: Student Beans, Refinery29, Zikoko, Savings Advice): people turn down plans with "I'm busy" instead of saying "I can't afford it", and friends then stop inviting them.
- Allergy disclosure to peers is socially costly. Measured (100 people aged 14-21, J Allergy Clin Immunol, via Healio Aug 2024): they were less comfortable managing their allergy around peers than family; 68% said educating peers would help. Measured (2006 study, 174 teens and young adults): about 60% told friends. Measured (Healio 2023, 193 college students): 40.9% felt limited in bonding with peers. Reported (FARE writers): minimising severity for fear of friends' disapproval; "camouflage" is exhausting. Measured: up to 20% of teens in one study felt teased or bullied by friends over allergy.
- The link itself. Measured (Yubico 2025): 62% of Gen Z respondents interacted with a phishing message in the past year. Measured (EY 2024, workplace): 72% of Gen Z workers had clicked suspicious links, but only 31% felt very confident spotting phishing. **My inference:** a form that asks about health and money, from a domain they have never seen, triggers the same "is this a scam?" check even for people who click.
- Who sees it. Reported (reviews of an invite app): RSVP signs you up for host text blasts; calendar add asked for wider calendar access; guests see who else is going. **My inference:** students will assume "the organiser can see my answers" unless told otherwise, because every comparable tool they know (free-time grids, scheduling polls, invite-app guest lists) shows names next to answers. Reported: a free-time grid tool participants can edit others' availability.

**Q2. What makes them trust it in five seconds on a phone**
No measured data on five-second trust for this category. **My inference**, from the fears above: they need, above the first field, (a) who sent it by name ("Sam started this plan"), (b) one plain sentence saying who sees what, (c) no sign-in, (d) a visible way to leave without answering. An invite app's reported draw is "no app needed, one link works on iPhone and Android" (reported); that low-friction promise is the bar.

**Q3. What makes them lie or skip, and what happens to the plan**
- Reported: excuse-giving and avoidance are the default coping for money (sources above). **My inference:** a budget field is the easiest place to lie. Direction matters: inflating a budget to avoid looking poor makes the pooled limit too high, so options include a place they cannot afford, then they skip the meetup with a fake excuse. This is the worst outcome for Defuse: the plan looks fine and the person is excluded anyway.
- Hiding an allergy: **my inference** that the same dynamic applies, with a safety cost. Defuse's rule "excluded = invisible" means a hidden allergy silently produces an unsafe option, and the group will trust it ("it already fits everyone").
- Skipping entirely: **my inference** that the most common failure is simply not answering, because the page is one more chore from a chat. Reported (reviews of a scheduling-poll tool): organisers cannot easily see who has not voted and reminders are the pain point. If one person never answers, the pooled result ignores them, with no signal to the group.
- What the plan does: the pool is only as honest as the least honest member. Defuse cannot detect a lie. The product must therefore make telling the truth cheaper than lying (see findings), not rely on it.

**Q4. Second use**
- Reported (an invite app): hosts reuse guest lists and reminders are automatic; seeing friends on the list pulls undecided guests. Reported (scheduling-poll reviews): organisers want to see who has not responded and send reminders.
- **My inference:** the organiser comes back if the plan got made faster than arguing in chat and nobody was awkward; they do not come back if (a) only 3 of 6 answered and they had to chase people, (b) a member complained about the link or privacy, or (c) the result was "no options fit" with no way forward. Returning members re-entering the same budget, allergies and diet each time is a certain cause of week-two drop; remembering on-device (not on the server) is the obvious fix but untested.

## 3. Journey table

| Step | They think | They feel | Misread | Drop reason | Fix |
|---|---|---|---|---|---|
| Link arrives in chat | "Another poll" | Mild annoyance, curiosity | Thinks it is a free-time grid where names show | Ignores it; the chat moves on | Link preview title names the sender: "Sam's plan for Saturday: answer privately" |
| First screen | "What is this site? Who sees my stuff?" | Wary | Thinks the organiser sees answers | Closes tab | One-sentence privacy line above the first field (section 5) |
| Budget field | "If I say $9 they will know it is me" | Shame, calculation | Thinks the number is shown | Types a higher number, or leaves | Show what happens to it before asking; pick-a-range buttons, include "Free / study room" and "Rather not say, keep it cheap" |
| Allergies/diet | "Is this a medical form? Do I have to?" | Exposure, guilt if hiding | Thinks "no allergy" is the safe default | Skips or under-reports | Say plainly what omitting does: "If you skip this, we cannot filter for it" |
| Group of two | "If options vanish, he knows" | Exposed | Thinks privacy still holds | Lies or leaves | Tell them before they enter anything (finding 3) |
| Submit | "Did it work? Can they see me?" | Relief or doubt | Thinks the submit is announced by name | Doubts, deletes | Confirmation with what the group sees: nothing about you; a delete button |
| Watching options change | "That place was there a second ago" | Alarm if noticed | Infers "someone just entered a limit" | Stops trusting | Do not show a live list while people are still answering (finding 4) |
| Vote | "Fine, any of these" | Relief | None | Low: relief | Short list, no reasons shown |
| Final plan + calendar | "Done. Whose idea was the cheap place?" | Satisfied, or suspicion if the place is oddly cheap | Reads "fits the group's budget" as a hint someone is poor | Quiet resentment | Plain, neutral plan words; show nothing about why (finding 5) |
| Next week | "Do I re-enter it all?" | Fatigue | None | Does not come back | Offer to remember on this phone only |

## 4. The five findings that should change the plan

### Finding 1. Answer "who sees this?" before the first field, in one sentence, not in a policy link
- Evidence: **reported** (reviews of an invite app: privacy complaints and text-blast surprise; a free-time grid tool: anyone with link can edit others) and **my inference** that students assume names sit next to answers because every tool they know shows them. **Measured** (Yubico 62%, EY 31% confidence) that unfamiliar links with sensitive asks are a live worry.
- Prediction that can fail: with the privacy sentence on top, at least 70% of people who open the link reach "submit", and at least 4 of 5 testers can answer "can Sam see your budget?" correctly with no prompting. If a tester says "yes" or "I do not know", the wording failed.
- Cheapest test: five students, phone, the first screen only, 10 seconds then close it; ask "who sees what you type?"
- Backfires for: people who read privacy lines as a sign something is being collected ("why are you telling me this?"). Keep it one sentence, no lock icons, no legal words.

### Finding 2. Give a way to say "cheap" without a number, and show what the number does
- Evidence: **reported** (money-shame, excuses, friends calling an even-split refuser "cheap") and **my inference** that a typed dollar amount is the point where people inflate.
- Prediction: when offered "up to $10 / $15 / $20 / $30 / no limit / I'd rather the cheapest options" buttons, fewer people pick the top band than when a free-number field is shown; and the share who choose a band at or below $15 stays at or above what testers say privately is true. Fails if testers still pick a higher band than their real one.
- Cheapest test: A/B on a prototype with five to eight students, afterward asking privately "was your answer true?" (they will not always say; compare to the number they would pick for themselves).
- Backfires for: people on a tight budget who feel a "cheapest" button is labelling them. Name it neutrally: "keep it easy on the wallet".

### Finding 3. In a group of two (or three or fewer), say the truth before they type
- Evidence: **my inference**, from the privacy rule itself: in a group of two, the other person sees which options appear and can read your limits from what is missing. No source measures this; it is a property of the design.
- Prediction: showing a "With just two of you, the other person may be able to guess your limits from what shows up" warning before the fields leads to a measurable change: some people choose "plan together" or "enter less". The test fails if no one reads it or if everyone proceeds unchanged AND later says they were surprised.
- Cheapest test: two-person prototype, ask each afterwards "what do you think the other person could work out?"
- Offer: continue anyway; enter fewer fields; or "just tell each other". Do not block, do not shame.
- Backfires for: a pair that is close friends and finds the warning cold; and for allergy holders who then skip the allergy field, which is the unsafe direction. Put the allergy line last, with an explicit safety sentence ("an allergy is the one thing worth telling them directly").

### Finding 4. Do not let options visibly change right after a person submits
- Evidence: **my inference**. The README itself notes that a new teammate joining makes "options update quietly", but a quiet update is only quiet if nobody is looking at the list at that moment. In a six-person group, a place vanishing the minute Maya submits is a signal to anyone watching.
- Prediction: if the group page is locked until the organiser closes intake (or until a set time passes), testers cannot name which person caused a change, while with live updates at least one of five can ("it changed after Maya answered").
- Cheapest test: prototype with two modes, five people, ask "who do you think changed it, and why?"
- Backfires for: the organiser, who wants to see progress. Show the organiser only a count of answers ("4 of 6 answered", which is not a private fact), never the options changing, and show the group the same count.

### Finding 5. The final plan must never explain itself
- Evidence: **reported** (even-split threads: a stated reason such as "it fits the group's budget" or a visibly cheap pick is the trigger for "ruined the vibe" and "you are being cheap"); **my inference** that "fits the group's budget" in the plan text works as a hint to the one person at the edge of it.
- Prediction: plan text with no reason lines ("Saturday 6pm, Place, here is the calendar file") draws no questions about why; text with a reason line draws at least one "why that place?" from some member. If no test group asks, the finding fails and reason lines can stay.
- Cheapest test: show two versions of the plan card to five students, ask "why did they pick this?" and "who do you think had the tightest budget?"
- Backfires for: people who want a reason to trust a surprising pick. Offer a neutral one-line choice ("chosen from what everyone can do") and an optional "Why this?" that says the same thing for all.

## 5. First screen: words and layout for a member

Assume a phone, one screen, no scroll for the key parts.

1. **Header (top, large):** "Sam started a plan for Saturday." Sender name is the trust anchor, because the link arrived in a chat with Sam.
2. **Line 2:** "Answer privately. Nobody in the group sees what you type, not even Sam."
3. **Line 3 (smaller):** "The group only sees places that work for everyone. No names, no numbers."
4. **Primary button:** "Start (about 1 minute)". Time promise is a **my inference** that needs checking: test it.
5. **Under the button, plain text:** "No account. We delete this plan after 7 days. You can delete your answers anytime." (Retention period is a placeholder; use the real value from the privacy doc.)
6. **Visible exit:** "Not now" next to the button. Do not hide it.
7. **If the group has two people:** replace line 3 with the group-of-two warning (finding 3) before any field.
8. **First field:** free times, not budget. **My inference:** a harmless question first lowers the cost of starting; money and allergies come after the person has invested a few taps. This is only acceptable because the privacy line is already above it; do not use it to hide the sensitive fields.
9. **Budget field wording:** "Roughly how much do you want to spend each?" with bands and "I'd rather keep it cheap". Never "What is your budget?"
10. **Allergy field wording:** "Anything you can't eat?" with chips, plus "We can only filter what you tell us. For a serious allergy, also tell the group." Never "Do you have any medical conditions?".
11. **Words to avoid:** "constraints", "pooled", "privacy-preserving", "secure", "leak". **Words to use:** "private", "only you", "places that work".
12. **No dark patterns:** no countdown, no "3 of 6 have answered, you're holding up the group" shaming. A neutral count to the organiser only.

## 6. Where what the team wants and what the person wants pull apart

- The team wants complete answers; the person's safe move is to give fewer or false ones. The product cannot detect this, so completeness must not be a goal in itself. The honest copy is "skip anything", paired with an honest line about what skipping costs.
- The team wants a clean "fits everyone" claim; for an allergy the person hid, that claim is false and the group will trust it. Never say "safe" or "allergy-safe" anywhere in the plan.
- The organiser wants live progress; privacy wants it hidden (finding 4).

## 7. Open questions

1. Do students trust a link from a named classmate enough to open it, with no brand? Test link preview text and domain name.
2. Does a typed number produce more lying than bands? (Finding 2.) Needs private follow-up, which is hard to get honestly.
3. How many members must answer before the organiser can close? With 3 of 6, are the results trustworthy or misleading?
4. What does the group see when no option fits? That empty state can leak that someone's limit is tight.
5. Is a 7-day delete window long enough for the plan to finish and short enough to reassure?
6. Does the group-of-two warning cause people to leave, and is leaving a worse outcome than proceeding?
7. Do students re-enter limits next week, or will remembering them on-device feel creepy? Untested.
8. Direct Reddit and campus-forum evidence was not retrievable here; a human should read r/college, r/Frugal and r/foodallergies threads on the topics above before the next design pass.

## Sources

- Fox News, AOL, BuzzFeed and Yahoo write-ups of Reddit split-the-bill threads (reported): foxnews.com/food-drink/reddit-user-refusing-split-dinner-bill-evenly-sparks-drama-group-chat-ruined-vibe; aol.com/lifestyle/one-person-refuses-split-bill-153000474.html; buzzfeed.com/kristatorres/how-to-politely-decline-paying-for-a-group-dinner-reddit
- Student Beans, Refinery29, Zikoko, MoneySense, Savings Advice on declining plans you cannot afford (reported): studentbeans.com/blog/us/how-to-say-no-without-saying-youre-broke-us; zikoko.com ("My Friends Think I'm Stingy, but I'm Just Broke")
- Healio, Aug 2024, peers vs family allergy comfort (measured): cm.healio.com/news/allergy-asthma/20240827/young-people-feel-uneasy-managing-their-allergy-around-peers-prefer-family
- Healio, Mar 2023, college students and food allergy (measured): cm.healio.com/news/allergy-asthma/20230328/students-report-lack-of-food-allergy-awareness-on-college-campuses
- Risk-taking and coping strategies of adolescents and young adults with food allergy, 2006 (measured): pubmed.ncbi.nlm.nih.gov/16751011
- FARE, Allergic Living on minimising and camouflage (reported): foodallergy.org/resources/how-talk-your-friends-about-food-allergies; allergicliving.com/2023/08/28/are-you-wearing-food-allergy-camouflage
- Reviews and help pages of a scheduling-poll tool, a free-time grid tool and an invite app (reported). Product names and links are left out of this public file (HANDOFF rule 9); they are in this file's git history.
- Yubico 2025 and EY 2024 Gen Z phishing surveys (measured): betanews.com/2025/09/30/gen-z-most-likely-to-fall-for-phishing-attacks; ey.com cybersecurity insights
