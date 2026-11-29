# D1 code review: group-chat agent (today's D1 commits)

Scope: the D1 commits in `git log --oneline 3ebc3e4..HEAD -- src/agent` (2be4f34, bc075b5, 4879a5e, 79570e9, 59a20a4, 510cc30, 0ff5ae0, 82479e8), covering `src/agent/agent.ts`, `parse.ts`, `words.ts` and `model.ts`. I did not review the D2 transport commits.

Method: I read the code and ran throwaway scripts outside the repo. The scripts bundled `src/agent/parse.ts`, `src/core/leakcheck.ts` and the real `Agent` with `memoryStore`, and I compared the new `parseLimits` against the one at `3ebc3e4`. Every finding marked **[ran]** was reproduced that way. `npx vitest run test/agent-conversations.test.ts` passes (58/58). Line numbers are for HEAD.

Each finding says whether a D1 commit introduced it (**new in D1**) or whether it was already in `3ebc3e4` (**pre-existing**). I list a pre-existing bug only when it is in code D1 changed or in one of the areas I was asked to check.

## BLOCKER

None found. I found no group line that points at a person, reveals a pooled number in a small group, or skips the leak check. The new group texts (`NO_TIME_LINE` in the footer, `"…; agree on a time here"` in the plan line, `huhGroup`) pass `leakCheck` with a realistic context **[ran]**. Every new private send (`noTimeFound`, `lockedBeforeChange`, `couldNotStart`, `nothingToLock`, `nowIncluded`) goes through `deliver`, so quiet hours and `stopped` are respected.

## MAJOR

### M1. A price range is also read as free hours (new in D1, in the `hourOf` change) [ran]
`src/agent/parse.ts:178` (the `range && !money?.[0]?.includes(range[0])` guard), together with the new `hourOf` at `:112-118`.

| Input (10-22 plan) | Before D1 | Now |
|---|---|---|
| `"$10-15"` | `up to $10` | `up to $10, 10am–3pm`, slots 10–15 |
| `"10-20 bucks"` | `up to $20` | `up to $20, 10am–8pm` |
| `"$11-13"` | `up to $10` | `up to $10, 11am–1pm` |

Before D1, `hourOf(10, …, true)` gave 22, so the range came out empty. Now a start of 10 or 11 reads as daytime, so a spending answer quietly limits the person to daytime hours they never gave. That can make "no time fits" appear for the whole group. The same bug already existed for ranges starting at 12 or above (`"15-20 dollars"` gives `3pm–8pm` both before and after).

The guard does nothing in these cases: `money[0]` is `"$10"`, which never contains the range text `"10-15"`.

**Fix:** drop the range when a currency marker touches it:
```ts
const pre = range ? t.slice(0, range.index) : "", post = range ? t.slice(range.index + range[0].length) : "";
if (range && !/\$\s?$/.test(pre) && !/^\s?(?:\$|dollars?|bucks?|usd)/.test(post)) { … }
```

### M2. New money patterns read times and time edits as a budget (new in D1, 59a20a4 and 0ff5ae0) [ran]
`src/agent/parse.ts:127`. The alternatives `like N`, `(change|make|set|put) … to N` and `N-?ish | N max` have no time guard.

| Input | Read as |
|---|---|
| `"free after 12ish"` | `up to $10, after 12pm` (budget 10, never stated) |
| `"after 10ish"` | `up to $10, after 10am` |
| `"after like 11"` / `"free like 11"` | `up to $10`; the time is dropped |
| `"can we change the time to 12"` / `"change it to 11"` | `up to $10` |

The echo shows the wrong budget. The person has to notice it and correct it.

**Fix:** skip these three unmarked alternatives (groups 3 and 4) when a time word comes just before the number. One way is to add `(?<!\b(?:after|before|at|by|around|till|until|from)\s(?:like\s)?)` in front of `(\d{2,3})`. Also exclude `time` from the change/set gap, for example `(?:change|make|set|put)\b(?![^.!?\d]{0,20}\btime\b)[^.!?\d]{0,20}\bto`. Separately, let `after`/`before` accept `like`/`around` before the digit, so `"after like 11"` is read as a time.

### M3. "can't spend more than $20" is saved as free places only (pre-existing alternative inside a regex D1 rewrote) [ran]
`src/agent/parse.ts:129`. D1 added `can't spend anything` but kept the bare `can't spend|cant spend`. As a result, `"i can't spend more than $20"` and `"cant spend over 15"` both give `budget 0` and the reply "Got it: free spots only." That replaces a limit the person stated with a stricter one. It is a very common way to phrase a budget.

**Fix:** replace the bare alternatives with `can'?t spend(?=\s*(?:anything|any money|$|[.!?,]))`.

### M4. Telling the bot your own allergies is refused as asking for other people's answers, and the allergies are dropped (new in D1, `OTHERS` from 2be4f34) [ran]
The pattern is at `src/agent/parse.ts:37` (first `OTHERS` alternative). The early return is at `agent.ts:352`.

These all come out as `others`:
- `"ok let me list all my allergies: peanuts, shellfish"`
- `"let me tell you all my allergies, peanuts and sesame"`
- `"don't tell everyone but my budget is $15"`
- `"dont tell everyone but im allergic to shellfish"`

The bot replies "No, I don't tell anyone in the group what someone else told me…" and saves nothing (`privateEntryOf` is `null`). The allergy is lost, and the reply never says it wasn't saved.

**Fix:** in the target group, require a possessive and exclude "my": `every(one|body)'s\b` instead of `every(one|body)'?s?`, and `all( the)?(?! my\b)`.

### M5. A newer locked plan hides an older live plan, so that plan's answers are dropped (pre-existing, `onPrivate` order of checks) [ran]
`src/agent/agent.ts:330` (`let p = this.plansOf(who)[0]`) and `:385` (`if (p.status === "final") return …privateAckLocked`).

To reproduce:
1. Maya is in Lunch (group B, collecting, started first) and Dinner (group A, started later and locked).
2. She texts `"after 7, no pork"`.
3. She gets "The plan is already locked…" and nothing is saved for Lunch.

The two-live-plans check doesn't help: only one plan is live, so `p` stays the newest one, which is the final plan. Locked plans stay in state for up to 8 days, so this window is long.

**Fix:** pick a live plan first: `let p = this.plansOf(who).find((x) => this.active(x)) ?? this.plansOf(who)[0];`

### M6. Common ways of saying stop aren't read as stop, and they cancel an earlier stop (pre-existing regex; D1 moved the un-stop line) [ran]
`src/agent/parse.ts:49` and `agent.ts:344`.

- `"please stop"`, `"stop pls"`, `"stop it"`, `"pls stop texting me"` and `"stop texting me please"` all come out as `other`. Only `"stop"`, `"STOP!!"` and the exact phrases in the list match.
- Someone who already said `stop` and then sends `"stop texting me please"` is un-stopped (`stopped` becomes `false`) and gets "Not sure what you mean…". This goes against I7.

**Fix:**
- Allow polite wrappers in the stop pattern: `^(?:(?:pls|please|just|ok)\s+)?(stop|unsubscribe|stop texting me|leave me alone|opt out|quit)(?:\s+(?:it|now|pls|please|texting me|messaging me))*\W*$`.
- At `:344`, never un-stop when the text matches `/\bstop\b/i`.

## MINOR

### m1. "before 11" now means before 11am (new in D1, `hourOf`) [ran]
`src/agent/parse.ts:116-117`. On the agent's only window (10-22), the end reading 23 fails `h <= plan.to_hour`, so the code falls back to 11.
- `"before 11"` / `"anytime before 11"` now give slots 10–11 ("before 11am"). Before D1 they gave the whole window.
- One hour is shorter than `session_hours: 2`, so this person can't fit any session.

**Fix:** for an `end` with no am/pm, count `n+12` as inside when `h > from_hour && h <= to_hour + 1`. An end one hour after the window still means the evening. A brunch-style 8-12 window still reads 11 as 11am.

### m2. An am/pm mix where only the end says "pm" is dropped (pre-existing, in the reworked range code) [ran]
`src/agent/parse.ts:179-180`. The start is forced to pm through `range[2] ?? endPm`.
- `"11-2pm"`, `"10-1pm"` and `"11:30-1:30pm"` give lo 23 and hi 14, so nothing is saved and the reply is "Not sure what you mean".
- The start is also chosen without looking at the end. `"9-5"` gives nothing. `"9-12"` is newly read as `9pm–12am` (slot 21 only), where before D1 it gave nothing.

**Fix:**
```ts
lo = hourOf(n1, range[2], plan);
if (!range[2] && range[4] === "pm" && lo < 12 && lo + 12 < hi) lo += 12;
```
This keeps "6-9pm" at 18 and "10-11pm" at 22, and fixes "11-2pm".

### m3. A vague budget that starts with "nothing" skips the food question (new in D1, 59a20a4) [ran]
`src/agent/agent.ts:410`. The `^(nothing|none|…|i eat)` test has no end anchor, so `"nothing pricey"` (the new $15 phrase) and `"nothing over $20"` add `"food"` to `asked`. Confirmed: after `"nothing pricey"` and then `"after 6"`, the person only ever got acks. The allergy question was never asked.

**Fix:** only count parts the `NOTHING` pattern already matched: `parts.some((x) => NOTHING.test(x) && /^(nothing|none|no (restr|aller|diet)|i eat)/i.test(x))`.

### m4. "huh?" and "?" get the bot's intro in the group every time, not once per plan (pre-existing regex shadows the new `huh` intent) [ran]
`src/agent/parse.ts:71`. `huh\??|\?+` in the `what` pattern catches these before the new `huh` check on line 72 can run. During any live plan, a friend's `"huh?"` or `"?"` in the group gets `whatGroup`. The new once-per-plan, 15-minute rule (`agent.ts:194-200`, whose comment names "huh?") only ever applies to `what`, `wut` and `wait what`.

**Fix:** move `huh\??|\?+` out of the `what` pattern and into the `huh` pattern.

### m5. A question about a place is saved as a $10 budget when it has no "?" (pre-existing, made more likely by the new place questions) [ran]
`src/agent/parse.ts:76` requires a trailing `?`. So `"is it cheap"`, `"is the second place cheap"` and `"is the first one cheap? also no pork"` fall through to `cheap`, giving `budget 10` ("about $10 at most…").

**Fix:** drop the `\?\s*$` requirement for the anchored `^(is|are|does|do) …` alternative, and check that alternative per clause.

### m6. `OTHERS` alternative 2 misfires on ordinary questions to the bot (new in D1) [ran]
`src/agent/parse.ts:38`. `"what do u need from me"` and `"what does it say"` come out as `others` and get the "No, I don't tell anyone…" reply.

**Fix:** extend the excluded words: `(?!i\b|you\b|u\b|ya\b|we\b|it\b|that\b|this\b)`.

### m7. `who-sees` matches inside other words and drops limits (pre-existing pattern on a line D1 extended) [ran]
`src/agent/parse.ts:68`. The pattern has no word boundaries. `"no whole wheat bread"` comes out as `who-sees` ("who" in "whole", "read" in "bread"), so the limit is dropped. `"who knows lol, after 6"` is also `who-sees`.

**Fix:** add `\b` on both sides: `\b(who|anyone|everyone|group|others?)\b.{0,20}\b(see|read|know)s?\b`.

### m8. The group can get 4 bubbles in one tick when an update and the vote close land on the same hour (pre-existing; `tick` is not in the D1 diff) [ran]
`src/agent/agent.ts:717-718`. `updateDueAt` (`nextFullHour`) and `voteClosesAt` are both on the hour. A late change made within an hour of the close puts both in the same tick. I reproduced it: "Options updated…" (2 bubbles), then "Going with…" and the link, all in one tick. That is 4 group bubbles, and the group sees a new list it can't vote on.

**Fix:** in `tick`, skip the update when `p.voteClosesAt !== null && p.voteClosesAt <= now`, or `continue` after an update that posted.

## Checked, no bug found
- **Older saved state:** the new fields are `huhAnswered?`, `finalLine?` and `noPlanReplies?` (`??=`), plus `changers ?? []` and `createdAt ?? 0`. All are optional and safe when missing. A plan with no `createdAt` is simply never "fresh" for `huh`.
- **Bubbles per private turn:** at most 3 (ack + question + `alsoSay`, or ack + `alsoSay` + late notice). The tapback is separate.
- **Hours that read correctly:** `"12-2"`, `"10-2"`, `"after 12"`, `"11-1"`, `"10-12"`, `"after 11"` (11am), `"6-9"`, `"9pm-12"` (ends at midnight) **[ran]**. A bare `"12"`, `"6pm"` or `"7 works"` saves nothing. That was already true before D1, but people will send these in answer to the first question.
- **Other windows:** windows other than 10-22 can't happen today, because `startPlan` hard-codes 10-22. If that changes, `"after 7"` on an 8-12 window saves nothing. `hourOf` picks 19 because 7 is outside the window, and 19 is then clipped away.
- **Model:** `model.ts` now offers 25 as a budget, and `validateEntry` and `BUDGETS` accept 25.

## Sidenote
- M3, M5, M6, m2, m5, m7 and m8 were already present at `3ebc3e4`. I included them because they sit in lines D1 rewrote or in the areas I was asked to check (order of checks in `onPrivate`, stop, the 3-bubble limit, am/pm mixes). You can take them out of D1's scope.
- Several findings (M1, M2, m1, m5) come from times and budgets sharing a number with no unit. One fix could cover them: each number in a message should be claimed by only one reader.
- I ran no tests other than `test/agent-conversations.test.ts`. I edited no repo files besides this review and made no commit. The throwaway scripts are in `/tmp/claude-0/-home-user-defuse/6d4f58a0-989e-58ac-b0d0-3318bff3565b/scratchpad/`.
