Psychologist review of landing, Start, About, sample, member form and final card, project Defuse, for making the link-to-plan flow read as a real product without breaking privacy promises.

VERDICT: CHANGES (10)

# PSYCH-PROBAR-2: landing, Start, About, sample, member form, final card against PRO-BAR Part 1

Person: a sophomore in a group chat with three floormates, about $40 left until Friday, half listening in lecture. She taps the link and fears two things: a plan at $25 a head, and a screen that marks her as the broke one. The organiser (Alex type) fears looking odd for asking about money. Evidence labels: measured, reported, my inference. This review has no measured or reported evidence of its own: every finding is my inference from the screenshots and code, each with a cheap test. PSYCH-PROBAR-1 findings 1 to 10 are applied and not repeated (Free hint, tier legend, "Locked by", late-arrival notice, lock wording all check out in code).

Checked against Part 1: items 1 to 9 are present (path link and preview not re-checked here; screens are sample mode). The two Part 1 items still not met in the screens are the sample narration (finding 1) and "Your answers stay private" being the only promise on the landing (finding 7).

## Findings

### 1. BLOCKER. Sample, group tab: the sample narrates what changed the list
Screen: phone-02-sample-group.png, "What the group sees" tab. Card "Later that day": "Two people add or change their answers privately. Alex taps Update places, and the list changes at the next full hour, so when it changes doesn't follow anyone's answer." After the button, in Sample.tsx: "The page doesn't say who changed an answer, what it was, or why a place came or went."
What she infers: this is the group view, and it says two answers changed and that the list moved because of them. That is the exact inference B2 forbids ("Rewrite the sample so it does not narrate whose answer changed the list"). It also teaches the "two answers" threshold to everyone who opens the sample, including the group members she is hiding from. (my inference)
Fix, Sample.tsx, two strings:
- Card: `Later, Alex updates the places. The list changes at the next full hour.` Button stays "Skip ahead to the hour".
- Notice: `The list changed on the hour. The page doesn't say why a place came or went. In a group this small, people can sometimes still guess.`
Also move the card out of the "What the group sees" tab body into the "Alex as organiser" tab, so the group tab holds only what a group sees.
Test: string check that Sample.tsx contains none of "Two people", "changed an answer", "follow anyone". Five people open the sample and are asked "what made the list change?" Pass if nobody names a person or an answer.
Backfires for: someone who wants to learn how the privacy trick works; About still explains it.

### 2. MAJOR. Member saved screen: the notice that matters most is vague on her fear
Screen: phone-05-member-saved.png, orange block (Plan.tsx line 157): "Saved. The places on the page may not include your answers yet. You never have to vote for a place that doesn't suit you, and for a serious allergy, check the menu."
What she feels: she just typed "$10 or less" and the list below still shows a place she can't afford. "May not include your answers yet" does not say that her budget is not applied, or when it will be. She reads the list as the group's choice, sees a $25-looking dinner and thinks the tool ignored her. Then her only exit is voting against it, in public. (my inference)
Fix: `Saved. The list below may still show places that don't fit your answers. They count the next time {org} updates the places. You never have to vote for a place that doesn't suit you. For a serious allergy, check the menu.` ({org} is already in scope as the organiser name.)
Test: five people who set a low budget on a prototype with a list containing a pricier place; ask "will this place be on the list after the update?" Aim for 4 of 5 saying it may go.
Backfires for: an organiser who updates rarely, so the promise "next time" feels empty; the update is hers to press.

### 3. MAJOR. Money step: "The group doesn't see what you pick" is half true in a small group
Screen: phone-04-member-form.png. Skip line under the chips: "Skip means any price is fine for you. The group doesn't see what you pick." MemberForm.tsx already has `p.smallGroup` and uses it only on the food step.
What she infers: a flat promise. In a group of 2 or 3 the list shrinks to places under her number and the other two can work it out (fact). She finds out after, which is worse than being told. (my inference)
Fix, MemberForm.tsx step 1 skip text: when `p.smallGroup`, `Skip means any price is fine for you. The group doesn't see what you pick, but with 3 or fewer of you they may guess from the places that show up.` Otherwise the current line.
Test: unit check for size 3 and size 4. Five people at size 3 asked "could they tell?" Expect "maybe" from most.
Backfires for: someone who then skips the money step to avoid the guess. That is her call and the line says what skip means.

### 4. MAJOR. "Remember these on this phone" does not say what is kept, and is pre-ticked after the first time
Screen: last step, MemberForm.tsx: "Remember these on this phone for next time (not your times). Anyone using this phone could see them." The box starts ticked if anything was saved before (`useState(!!lastAnswers())`).
What she infers: "these" is whatever she can see, which on the last screen is the walk chip. She does not connect it to her budget. A roommate borrowing her phone could read "$10 or less", the exact thing she is hiding. On a later plan the box arrives ticked without her choosing. (my inference)
Fix: `Keep my budget, food and distance on this phone for next time (not my times). Anyone who uses this phone could see them.` Under it, only when it is pre-ticked: `Ticked because you kept them last time.` The clear route already exists ("On a shared phone or computer?").
Test: five people, "what will be stored, and could your roommate see it?" Aim for 4 of 5 naming the budget.
Backfires for: the organiser who wants a higher repeat rate: fewer people will tick.

### 5. MAJOR. "Use my answers from last time" does not say what it uses and hides the jump
Screen: MemberForm.tsx step 0, quiet button above the progress dots: "Use my answers from last time". Tap fills budget, food, distance, and moves to step 2 of 4 (money).
What she feels: she tapped it on the times screen and lands on a money screen with a chip already ticked and no explanation. She may think it filled her times too (it did not) or that it is about to save. It also applies to a new group of different people with the same old budget. (my inference)
Fix: label `Use my budget, food and distance from last time`. On the step it lands on, add above the chips `Filled in from last time. Change anything you like.` The next-step line on that screen stays.
Test: five returning users: "what did that button change?" Aim for none thinking it saved or filled times.
Backfires for: a person who wanted one-tap reuse of everything; they still tap Next through the filled steps.

### 6. MAJOR. About: the operator row is last, phrased as a double negative, and the title promises more than it does
Screens: phone-08-about.png. Title "How Defuse keeps answers private". Row "Whoever runs this copy" has "Yes, in the database. Nothing is encrypted so that only you can read it". On a 390px phone the table stacks into four blocks, so this row is about 1,700px down. The sentence about a stranger comes after it.
What she infers: she reads "private" in the title and the You and Group rows ("No") and stops. The truth for her, that the site's operator can read answers, is where nobody scrolls. "Nothing is encrypted so that only you can read it" needs two reads. (my inference)
Fix, About.tsx:
- Title `Who can see your answers`
- Lead `The group can't see your answers. Whoever runs Defuse can. The group page only shows places that work for everyone, a vote and the final plan.`
- Operator row, answers cell: `Yes. Stored as plain data, not locked so only you can read it.`
- Row label `Whoever runs Defuse`
Test: five people, 10 seconds on the page, "can the site's operator read your answers?" Aim for 4 of 5 yes without scrolling.
Backfires for: nobody found; it makes the page less comforting and more true.

### 7. MINOR. Landing headline says "private" with no "from whom"
Screen: phone-01-landing.png: "Plan the meetup. Keep the awkward part private." Lead: "...The group only sees places that work for everyone."
The headline is the first promise the organiser repeats to her friends. Part 1's own wording is "private from the group". Unqualified, it reads as "private from everyone", which the About page contradicts. (my inference)
Fix: `Plan the meetup. Keep the awkward part out of the group chat.` Lead unchanged. Landing footer small text stays.
Test: string check that "private." does not end the h1. Ask five people "who can't see your budget?"; the answer should be "the group".
Backfires for: copy that reads less crisp; low cost.

### 8. MINOR. "Plan the next one" opens a blank name and a duplicate title
Screen: phone-11-final-plan.png. The button links to `#/new?title=...&size=...` (Plan.tsx line 467). Create.tsx starts the name field empty.
What the organiser feels: the button promises "the next one" and then asks her name again. The title "Study session" comes back identical, so two plans in the chat share a name and a member tapping the new link may not know which. The button also shows to every member, not only the organiser. (my inference)
Fix: pass `&name=` when the viewer is the organiser and prefill from it in Create.tsx; when prefilling a title, select it on focus so one keystroke replaces it. Leave the button for everyone, since any member can host the next one.
Test: five organisers: time from tap to "Make the link"; aim under 20 seconds.
Backfires for: a member who feels asked to host. The button sits below the calendar buttons and is outlined, which is right.

### 9. MINOR. Start: a fourth day does nothing, and the bar and chips use different names
Screen: phone-13-start.png. Label "Which days? Up to three." Tapping a fourth chip changes nothing (Create.tsx toggleDay returns the same list). The sticky bar reads "Sat, Sun, Mon" while the chips read "Today", "Tomorrow", "Mon, Nov 30".
What she feels: the tap looks broken, and she wonders whether "Sat" is today. (my inference)
Fix: when three are selected, show under the chips `Three days is the most. Tap one to swap it out.` and, in toggleDay, replace the oldest pick instead of ignoring the tap. Use the same labels in the bar: `Today, Tomorrow, Mon`.
Test: five people choose four days; nobody should tap more than twice without noticing the cap.
Backfires for: an organiser who wants five days; the six-day limit is a Part 1 decision.

### 10. MINOR. Organiser "Add a place you know": the hint reveals the budget rule
Screen: Plan.tsx line 393 (add-place form): "A place with no price won't be shown if anyone set a spending limit."
What the organiser infers: if the place she adds does not appear, someone set a limit. About says the reply is the same either way; this sentence works against it. A priced place leaves the same trail, but this one hands her the rule. (my inference)
Fix: `Add a typical price if you know it, so Defuse can check the place against everyone's answers. Places are checked when you show options. {left} left.`
Test: string check that "spending limit" does not appear in organiser forms.
Backfires for: an organiser who adds a priceless place and is surprised it is missing; the new line tells her why a price helps.

## Where the team and the person pull apart
The team wants a trustworthy-looking product, and the easy way to look trustworthy is to say "private" loudly and put the comfort first (findings 6 and 7). She is better served by one sentence she can repeat to her friends and that stays true: the group can't see it, the site's operator can, and in a small group they may guess. The same tension sits under finding 4: more saved answers means more return visits, but a saved budget on a shared phone is the thing she fears most. Where a fix lowers a number (fewer ticked boxes, fewer sample plays), choose the true line.
