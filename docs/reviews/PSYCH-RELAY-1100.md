# Psychologist review (review mode): relay-1100 text changes

Scope: the six items in the brief (`git diff 48e8325 HEAD -- web/src`), read at the moment each appears on a phone. Written before the 19:00 PST 2026-11-28 deadline. Evidence labels: **my inference** throughout. I ran no tests with people, and no source I have measures these exact strings.

VERDICT: CHANGES (3 MAJOR, 6 MINOR). No BLOCKER. Nothing here shames, nags or invents urgency.

Person in mind: Maya, 20, thumb in a group chat, 10 seconds of attention. Organiser: Sam, who made the plan and has to look competent to friends.

## MAJOR

### M1. Caption says "fits everyone" when some people gave no answers
`web/src/Plan.tsx:520` (and `:521`, same lead-in).
- Person feels: a student with a food limit who skipped, or who only voted, reads "Every place here fits everyone's answers so far" as "I'm covered", then finds the place doesn't fit. Saying so at the table is the embarrassment the product exists to prevent. "Everyone" is read as every person, not every answer given. The README promises the product never implies safety.
- Why it matters now: this change put the sentence in front of the price caption, so bigger groups see it first. The no-price branch already had it. Voted-only people now exist as a counted state, so "everyone" is plainly untrue for them. (**my inference**)
- Replace both with:
  - `"Every place here fits the answers people have added so far. Prices, walk times and hours are estimates. Check before you go. $ is under $12 a person, $$ under $20."`
  - `"Every place here fits the answers people have added so far. Walk times and hours are estimates. Check before you go."`
- Test: show five people the caption and ask "does this place work for someone who didn't answer?" Watch for any "yes". Backfires for no one; slightly less warm.

### M2. Step 1 shows two contradicting lines once every time has passed
`web/src/MemberForm.tsx:109` with `:92` and `:152`.
- Person feels: Maya opens a link that sat in the chat for days. She sees "All of this plan's times have passed. Skip this one." and, under it, "Tap each hour you're free: 6 PM means 6 to 7. Skip if any time works for you." There is nothing to tap, and the second line says any time works. "Skip this one" can also read as "skip this plan". She probably leaves, or answers food questions for a plan that can never get a time.
- The ordinary skip means "any time works". Here it means "the plan is dead". The page doesn't say so, and the organiser's plan is the one that needs fixing.
- Fix: when `openDays.length === 0`, show only the first line below, and don't render `steps[0].skip`.
  - `"All of this plan's times have passed. Tap Skip, or ask {organiser} to start a new plan."`
  (`{organiser}` is `v.organiser_name`; the form has `v`.)
- Test: set the system clock past the last day; check one hint remains and the button reads "Skip".

### M3. Organiser's pasted message can contradict itself and promise a calendar that isn't there
`web/src/util.ts:20-22`, used at `web/src/Plan.tsx:319-320`.
- Person feels: when the place or time is missing, `finalMessage` produces "dinner is set: place to be decided, time to be decided. add it to your calendar → link". The "Add to calendar" buttons only render when both the option and the window exist (`Plan.tsx:481-482`, `:493`). Sam pastes "is set" and "calendar" to friends, who open a page with neither. That is Sam looking sloppy in front of the group.
- Fix: when `place` or `when` is null, don't offer the copy button as "the plan". Show instead: `"The place or time isn't set yet. Tell the group in the chat."`
  If you keep the button, make the text honest: `"{title}: still need {a place and time|a place|a time}. details → link"`.
- Test: lock a plan with no shared window; check the card and the copied text.

## MINOR

### m1. Final message reads clumsily with the real time label
`web/src/util.ts:21`. The real `window_label` is "Sat, Nov 28 · 6:00 PM–8:00 PM", so the paste is "dinner is set: Cafe X, Sat, Nov 28 · 6:00 PM–8:00 PM. add it to your calendar → link": three commas, then a bullet. Friends skim it in 2 seconds.
Replace the template with: `${title} is set: ${place}. ${when}. add it to your calendar → ${url}`.
The brief says to match the invite's casual lowercase voice; the title keeps whatever case the organiser typed, which I left alone.

### m2. "Tell the group where and when" is accurate and not a nag
`Plan.tsx:317`. It names a task Sam might not know exists, and it appears once. Keep. Optional shorter form: `"The plan is locked. Send it to the group."`

### m3. Empty-entry card (item 1): assertion plus one gap
`Plan.tsx:157-160`. The heading is a good mirror: a person who skipped by reflex sees the consequence. Two small things:
- "Saved. The group can't see your answers." when there are no answers makes the reader wonder what was saved. Use `"Saved. The group can't see anything you entered."`
- The body does not name the case that matters most. A person who tapped the big "Skip" by reflex on the food question (the same thumb spot as "Next") may not realise a food limit is unfiltered. Use `"You haven't added any times or limits. If something should be planned around, like a food you skip, add it. It counts the next time {org} updates the places."` (voting) and `"... like a food you skip, add it."` (collecting).
Backfires for: someone who really has nothing to add; "like a food you skip" is one clause, not a prompt to disclose.

### m4. Slow-load lines (item 3)
`web/src/ui.tsx:58`, `web/src/Create.tsx:107`. Right length and tone, and they stay out of the way. Two points:
- "Check your connection" gives an instruction the person often can't act on (a lecture hall's wifi). Softer: `"Still loading. Your connection may be slow. This page keeps trying."` and `"Still making the link. Keep this page open. It keeps trying."`
- "Keeps trying" is a promise. I did not verify that the backend client retries; if a request ends, the person sees the error instead (the Create `finally` clears the notice). Confirm that is true.
- On Create the notice sits above the sticky action bar and may be off screen while the person watches the button; put it in or next to the bar.

### m5. First-question hint (item 5)
`MemberForm.tsx:92`. "6 PM means 6 to 7" fixes a real ambiguity. It doesn't say that the plan needs a stretch (`session_hours`, default 2) of consecutive hours. A person who taps one hour and nothing else may get no shared time and not know why. (**my inference**, untested.) Use `"Tap each hour you're free: 6 PM means 6 to 7. The plan needs {n} hours in a row. Skip if any time works for you."` with `{n}` from the plan settings if the view carries it; otherwise leave as is.
Also: today's chips quietly lose past hours, and a day with none left vanishes with no explanation. A student who answered earlier and sees Saturday gone may think their answer was lost. Low risk; no text change proposed.

### m6. "Show places to the group" plain until 3 answers (item 6)
`Plan.tsx:337`. Good: no guilt, no lock. But the plain style has no stated reason, so Sam may read it as disabled or as "not for me yet". Add one quiet line under the count while below the threshold (`ov.answered < Math.min(3, view.size)`):
`"You can show places now. With fewer than 3 answers, the places can hint at what someone said."`
The existing confirm at `:356` already carries the second half.
Backfires for: groups of 2 (threshold is 2), where the line shouldn't say "3"; use `Math.min(3, view.size)`.

## Checked and fine
- Item 4's second half (estimates, "$ is under $12") unchanged. Three sentences on a phone is long but still skimmable.
- Item 1's "Add mine" is a plain button, not primary, and hidden when final: right.
- No finding rests on a bias name; all are traced to a specific string and screen.
