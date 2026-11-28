# QA pass 3: the group-chat agent after the day's changes

Scope: `src/agent/agent.ts`, `words.ts`, `parse.ts`, `src/core/time.ts`, spec `docs/SPEC-IMESSAGE.md` (section 5 consent rules). Branch `finish`. Code read-only; nothing committed.

Method: throwaway drivers (esbuild-bundled, in the session scratchpad, not in the repo) that run `new Agent(...)` on the in-memory store at fixed clocks. `npx vitest run test/agent.test.ts`: 20 of 20 pass. `#/sim` played through with Playwright: no page errors, the sample conversation reaches "Most votes: ...", "Options updated." appears in the 4-person group, and the final plan link shows.

Clean checks (no finding):
- Update timing is right. A change at 12:55 is due at 14:00; one at 12:07 is due at 13:00.
- "Options updated." appears in groups of 4+ and not in groups of 3 or fewer.
- Groups of 2 and 3 get no `$` tiers and the short footer. Groups of 4 and 8 get `$`/`$$` and the full footer.
- Vote counting reads `organiserView`, and ties go to option 1.
- The plan-per-day cap (4) works. The first-text cap works (40 per hour).
- Under `keySecret` no key appears in the state, and the link key is derived.
- A weekday word said on a Thursday gives today. Said on a Friday it gives day +6, which `validateSettings` accepts. The backend expiry (+7 days) is after that meetup.
- An outsider's group vote and DM do nothing.
- Fuzz inputs (empty, 5000 characters, emoji, NUL) do not crash.

## BLOCKER

### B1. "cancel plan" does not cancel the queued first private texts
Input: group of 4, "defuse plan dinner thursday" at 12:00, then "cancel plan" 20 seconds later.
Happened: the group got "Cancelled the dinner. I deleted everyone's answers." At 12:03 all four people still got "Hi X, it's Defuse, the bot Alex added to your group chat to plan the dinner...". Done at 22:30 it is worse: the same texts go out at 8:00 AM the next day, about a plan that was cancelled hours before.
Should: section 5 rule 4 and the "cancelled (all answers deleted)" state mean nothing more goes out for that plan. Cancel (and the plan going final or being pruned) should drop that plan's queued outbox items. The outbox actions carry no plan id, so they need one.
File: `agent.ts:208-213` (cancel never touches `state.outbox`). The queue is filled at `agent.ts:283` and `:241`, and drained at `:561-562`. Only `stop` filters it (`:407`).
Same gap: held group bubbles, such as options queued overnight, are still sent at 8:00 after the plan is cancelled or final.

## MAJOR

### M1. Second plan in a group: private answers are routed to the old plan
Input: a group of 4 finishes plan 1 ("defuse plan dinner thursday", all answer, all vote "1", plan locked). Three hours later, "defuse plan lunch friday". Blake DMs "after 12".
Happened: Blake gets "The plan is already locked. If something doesn't work for you, tell Alex or the group." The new plan stays at 0 answers, so it never posts.
Cause: `plansOf` sorts newest first with `Number(id.split("-")[1])`. The id is `plan-<base36 time>-<n>`, so for any realistic time the value is `NaN`. The sort does nothing and the oldest plan comes first.
Should: the newest plan wins. Sort by `createdAt`.
File: `agent.ts:134`. Id built at `:265`.
Also affects `stop`, status and everyone with plans in two groups.

### M2. Plans for a day that is already over: posted, voted on, and then silently dropped
Input A: Thursday 23:30, "defuse plan dinner thursday" (day = today). Intro goes out (someone texted). Only the organiser is texted; the others are held to 8:00 Friday. At 8:00 Friday all answer. At 8:06 the options go up as "Time to pick in the chat. 1) ... Closes Sat at 9:00 AM." Two people vote. At the close time, nothing is posted.
Input B: "defuse plan dinner today" at 20:00. Answers at 21:50. At 21:56 the options post with "Closes Fri at 10:00 PM". Friday is after the plan's only day.
Happened: `lockPlan` throws "This plan's days have passed", `finish` sets the plan to `final` and logs only `plan-not-locked`. The group never sees a result, and nobody is told the plan is dead. Also, the held first text at 8:00 Friday says "what time works for you Thursday?" or "today" on Friday.
Should: per the day-range rule, never post or collect for a day that will be over before the vote closes. Either reject or roll the day at `startPlan` when it is nearly over (for example `today`/`tonight` after about 20:00), or cap `voteClosesAt` below the end of the last plan day. When a close cannot lock, tell the group once ("The plan's day has passed. Say defuse plan to start a new one") instead of going silent.
File: `agent.ts:259` (day choice), `closeTime` `:540-546`, `finish` catch `:513-518`, `dayWord` `:278`, `planIsOver` `time.ts:46`.

### M3. A member who said stop can still tip the vote, and their vote re-creates their record
Input: group of 4, options posted. Drew DMs "stop". Drew then says "2" in the group, then Alex "2", then Blake "2".
Happened: the plan locks on 3 votes ("Most votes: ...") although Casey has not voted. `activeMembers` excludes Drew (length 3) but `organiserView.voted` still counts Drew's new vote, because `vote()` makes a fresh empty entry and key for him.
Should: after stop, nothing the agent holds should be re-created for that person (section 5 rule 2), and the "everyone voted" count should be the same population on both sides. Ignore votes and tapbacks from stopped handles, or delete their entry again.
File: `agent.ts:410-417`.

## MINOR

### m1. First-text cap hides the failure
Input: 6 groups of 8 start plans in one hour. Groups past the 40th person get no first text at all, including the organiser. The group intro still says "In a minute I'll text each of you separately". Nothing is logged except `first-text-cap`, and nobody is told.
Should: when the cap stops the organiser's text, say so privately, or phrase the intro so the promise is not made. At least the organiser should always be reached.
File: `agent.ts:280`, `takeFirstText` `:182-188`, intro `words.ts:73-76`.

### m2. Relay groups (membersComplete false): an unrequested private text to the organiser
Input: relay, 2 members seen (both answered), size floor 4. Everyone known has answered, so `postDueAt` is set (`agent.ts:353`) and the tick calls `postOptions` unconfirmed.
Happened: the organiser gets "Not yet: 2 of 4 have answered..." (or the "Only 2 people have answered..." confirm text) an hour later, unasked. The count is the real answered number.
Should: a proactive text carries a date and one step (see `voteCloseLabel`); this is a status ping nobody asked for. Skip the post when the group is not complete and the answered count is below the threshold.
File: `agent.ts:566`, `:348-354`.

### m3. A member named Will, Mark, Pat, Bill and similar blocks their own answers
Input: members "Will" and "Mark". Alex DMs "I will be vegan" or "mark me down for no dairy".
Happened: "No, I only plan around what you tell me about yourself." The answer is lost, and the reply is confusing.
Should: only treat a name as "about someone else" when it is not ordinary vocabulary, or when the sentence does not start with "I". The `\bname\b` test is run on any word, and the "I" exemption exists only for the pronoun rule.
File: `agent.ts:318-319`.

### m4. An update silently clears votes already cast
Input: group of 4, Alex and Blake vote 2; two late changes; at 13:08 "Options updated. ..." posts.
Happened: the earlier votes are gone, because `publish` removes them. Nobody is told. Alex and Blake think they voted.
Should: the update bubble, or a private line to each voter, should say votes restart. The spec update row says nothing about it.
File: `service.ts:327`, `agent.ts:469-474`, wording in `words.ts:122`.

### m5. "free" shows in groups of 3 or fewer
Input: group of 3 or 4 with one member "free only". The options show "1) Memorial Glade, free" and the short footer.
Result: groups of 3 or fewer get no `$` tiers, but a ", free" label still appears, so a list of only free places hints at someone's limit. This is the same inference the spec warns about (small-group note). Decide whether "free" counts as a price for the small footer.
File: `words.ts:115-117`.

### m6. "this weekend" on a Sunday returns today plus next Saturday
Input: Sunday 12:00, "defuse plan dinner this weekend".
Happened: days = [today (Sun), next Sat (+6)]. The group sees the options for today and next Saturday, though the plan was for the weekend that is almost over. It is valid (within 6 days), but the day order in the plan is Sun, Sat. Prefer today only on a Sunday, or label it.
File: `parse.ts:62-68`.

### m7. A short or empty `keySecret` is accepted, and the stopped member's record stays in `members`
`keySecret: "x"` runs normally; there is no minimum length. Separately, after stop, `p.members` keeps the handle and first name for up to 8 days (it is needed for the vote membership check), so the `stopped` map is not the only place the number lives, which differs from the comment at `agent.ts:400`.
File: `agent.ts:108-110`, `:400-407`.

### m8. Spec text is stale
`docs/SPEC-IMESSAGE.md` section 3 (Places row) shows only the full footer with `$` tiers, and says nothing about the short footer, no tiers for groups of 3 or fewer, or the on-the-hour update. The decision log mentions only the "Options updated." change. Also the bare-word reply to "defuse plan" in a DM is "Do you want me to plan around no defuse plan?".
File: `docs/SPEC-IMESSAGE.md:33`, `agent.ts:326-327`.
