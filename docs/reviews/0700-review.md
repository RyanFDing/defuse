FOR THE MAIN SESSION: read this and fix the BLOCKER and MAJOR findings.

# 0700 relay review: the first-time user

Relay session, 2026-11-28 07:04–07:15 PST, on `finish` at `276b728` (main session alive: last commit 34 minutes old).
Persona: someone got the link in a group chat and opened it on a phone with no context.

**How this was checked (by running, not reading):** `npm ci`, `npm run typecheck` (clean), `npm test` (93 passed), `npm run build:site` in sample mode, `npm run e2e` (all green, no console errors). Then my own Playwright walk at 390x844 under `/defuse/`: organiser creates a 4-person plan, copies the chat message, adds own answers; three more "phones" (device keys cleared, shared store kept) open the group link: one answers fully, one taps "Not now", one answers food only; organiser shows places with 3 of 4 (confirm dialog), a latecomer votes without answering, organiser locks, a newcomer opens the final plan; then a 2-person plan, About, a broken link, the simulator and the sample run. A second run froze the clock at 20:30 PST (`timezoneId: America/Los_Angeles`). A third used a live-mode build (`PUBLIC_CONVEX_URL` set to an unreachable host, requests aborted) to see what a phone on bad wifi sees. The real deployed site and backend could not be opened from here (proxy 403, same as noted in `docs/DECISIONS.md`).

## BLOCKER

### B1. In the evening, the plan's time is already over
- **Where:** `src/core/pool.ts:101-112` (`sharedWindow` has no idea what time it is), `web/src/Create.tsx:15` (today is pre-selected, whatever the hour), `web/src/MemberForm.tsx:58` (today's hour chips include hours that have passed).
- **What a person sees:** reproduced with the clock at Sat 20:30 PST: organiser makes a plan with the defaults (Today, Tomorrow, Mon), three people tap "Skip" on times (the screen tells them to: "Skip if any time works for you"), organiser shows places. The group page headline reads **"Sat, Nov 28 · 10:00 AM–12:00 PM"**, ten hours in the past. That time goes into the final card and the calendar file. Members could also tap "10 AM" for today at 8:30 PM. Students plan in the evening, so this is a common case, and it's the first thing that makes the whole page look broken.
- **Smallest fix:** in `sharedWindow` (or `pool`), take `now` and skip hours on today's date that start before the next full hour, Pacific time (`pacific(now)` already exists in `src/core/time.ts`); pass `store.now()` from `service.ts`. In `MemberForm` hide today's past hours (and today's row entirely if none are left). In `Create`, don't pre-select today once `now` is past `to_hour - session_hours`. Add a test: entries with `slots: null`, plan days starting today, `now` = 20:30 → window is not today.

## MAJOR

### M1. Voting without answering says "Your answers are saved", and the organiser sees it as an answer
- **Where:** `web/src/Plan.tsx:433` (a vote with no key saves an empty entry), `web/src/Plan.tsx:156` (then the saved-answers card), `web/src/Plan.tsx:303` (`answered` counts that empty entry, `src/core/service.ts:186`).
- **What a person sees:** a latecomer who only tapped "Vote" on Café Milano is told **"Your answers are saved"** and **"The places on the page don't include your latest answers yet."** They gave no answers, so both lines read as a bug, or worse, as if something was recorded about them that they didn't enter. The organiser's count went to **"4 of 4 answered"** even though one person answered nothing, so the organiser thinks everyone was heard.
- **Smallest fix:** when the saved entry is empty (no slots, budget, avoid, diet, walk), show a different card: "You voted. You haven't added any times or limits. [Add mine]" and skip the "don't include your latest answers" line. Count only non-empty entries as `answered` in `organiserView` (keep the empty entry for the vote itself).

### M2. On a bad connection the group link spins forever, and "Make the link" never finishes
- **Where:** `web/src/Plan.tsx:32` (`watchGroup` error callback never fires while the Convex client keeps retrying), `web/src/Create.tsx:26-39` (no timeout on `createPlan`).
- **What a person sees:** live-mode build with the backend unreachable: the group link shows **"Opening the plan…"** with a spinner after 20 seconds and never changes; "Make the link" stays on **"Making the link…"** after 20 seconds with no message. Campus wifi with a login portal, or a phone that just switched networks, will hit this; a first-timer closes the tab and decides the link is broken. (Member saves already have an 8-second "Still saving…" notice; plan open and create don't.)
- **Smallest fix:** reuse the save pattern: after 8 seconds with `view === undefined`, show "Still loading… check your connection. This page keeps trying." under the spinner; in `Create`, after 8 seconds show the same kind of notice and keep the button disabled until the call settles.

### M3. After the plan is locked, the organiser is still handed the "add your times" message
- **Where:** `web/src/Plan.tsx:297-299` (the organiser card shows "Copy message for the group chat" with the invite text in every status).
- **What a person sees:** right after "Lock it", the top card still says **"Copy message for the group chat"** with *"made a quick plan for Bio midterm cram, add your times + anything to plan around…"*. The organiser's next job is telling the chat where and when; the only ready-made message invites people to answer a plan that's closed. Nobody in the chat learns it's decided unless they reopen the link.
- **Smallest fix:** when `view.status === "final"`, change the button to "Copy the plan for the group chat" with text like `"<title>: <place>, <window_label>. Add it to your calendar → <link>"`, and hide the invite preview line. (Run it past the psychologist agent: it's group-facing text.)

### M4. The link people actually tap in the chat is on an unfamiliar domain (unverified here, needs a look)
- **Where:** `web/src/util.ts:9-12` (`shareLink` returns `<deployment>.convex.site/p/<key>` whenever the backend is Convex).
- **What a person sees:** the message in the chat ends in a link to `calculating-dinosaur-33.convex.site/p/…`, not `rding.dev`. Under the preview card, iMessage and most chat apps print that domain. For "a link in the group chat that asks for my budget", a random two-word domain is the moment people stop trusting it. I could not open the live link from this session to see the real preview.
- **Smallest fix:** pick one and write it in `docs/DECISIONS.md` under "For Ryan to review": (a) share `https://www.rding.dev/defuse/#/g/<key>` (generic `og.png` preview, trusted-looking domain), keeping `/p/` for the iMessage agent only; or (b) keep `/p/` and note the domain as a known trust cost until a custom domain exists. My recommendation is (a) for the web share message.

## MINOR

### m1. The budget legend seems to contradict the budget someone just picked
- **Where:** `web/src/Plan.tsx:491`.
- **What a person sees:** a member who picked "$10 or less" sees places marked "$" and the caption **"$ is under $12 a person"**. To them that reads as "this might be $11, over what I said". The tier edges are deliberately not the answer bands (privacy), so keep the bands; just reassure.
- **Smallest fix:** start that caption with "Every place here fits everyone's answers so far." (the sentence the small-group caption already uses), then the estimates line.

### m2. "Show places to the group" is the biggest button on the organiser's page at 0 answers
- **Where:** `web/src/Plan.tsx:307-309`.
- **What a person sees:** right after "Make the link", the primary-styled "Show places to the group" sits above "Now add your own". A first-time organiser taps it and gets "Waiting for 3 more answers…". Not harmful, but it's the wrong next step.
- **Smallest fix:** render it as a plain (non-primary) button until `ov.answered >= 3`, or hide it until then and show "Places can be shown once 3 people have answered."

### m3. The hour chips don't say they're one-hour blocks
- **Where:** `web/src/MemberForm.tsx:104-113`.
- **What a person sees:** "I'm free" then chips "6 PM", "7 PM", "8 PM". Someone free 6 to 8 taps "6 PM" and "8 PM" only, or taps "8 PM" meaning "until 8". The aria label says "6 PM to 7 PM" but the visible text doesn't.
- **Smallest fix:** one hint line under the title on step 1: "Tap each hour you're free. 6 PM means 6 to 7."

### m4. Creating a plan from a phone outside Pacific time picks the wrong "Today"
- **Where:** `web/src/sample.ts:17-20` (`isoDay` uses the phone's local date), used by `web/src/Create.tsx:14`.
- **What a person sees:** with a UTC clock at 20:30 PST the chips read "Today, Tomorrow, Tue" but "Today" is Sunday. Only matters for someone travelling or with a mis-set phone; the server's day check is Pacific.
- **Smallest fix:** build `nextDays` from `pacific(Date.now()).date` (from `src/core/time.ts`) instead of the local date.

## What worked well for a first-timer
- The member's first screen is calm and clear: who started it, what it's for, one big button, "Not now", and the operator line is honest.
- The two-person warning shows before anyone answers, in plain words.
- One question per screen with Skip works; no horizontal scroll anywhere I went; no console errors in any flow.
- The final card (place, time, map, calendar file, Google Calendar) is exactly what someone wants at the end.
- The sample run's banner says it's fictional before anything else.
