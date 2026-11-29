# Security and privacy review 5

Scope: `git diff ceac9a4..HEAD -- src convex web/src web/public scripts` on `finish` (through 25dd798). Threat model: `docs/PRIVACY.md`. Accepted risks in `docs/DECISIONS.md` and findings from reviews 1-4 are not repeated.

Probes were throwaway scripts outside the repo, run on the in-memory store the way `test/agent.test.ts` and `test/backend.test.ts` use it. Nothing in the repo changed except this file. `npx vitest run`: 108 passed.

Result: 0 BLOCKER, 1 MAJOR, 6 MINOR.

## MAJOR

### M1. Someone in two live plans has their private answer filed under the newest plan, and the reply doesn't say which plan
`src/agent/agent.ts:137-140` (`plansOf`), `:301` (`this.plansOf(who)[0]`), `src/agent/words.ts:33` (`privateAck`).

Verified. Blake is in a 4-person "Dinner" plan in one group chat and a 2-person "Lunch" plan with Drew in another, started a minute later. Blake texts the bot "allergic to shellfish, up to $10". The reply is `Got it: up to $10, no shellfish.` The answer is filed under **Lunch** (`answered: {Blake: true}`), and Dinner has no answers. Blake probably meant the bigger group, where the answer blends in. Instead it went to a group of two, where PRIVACY row 1 says the other person can read most of it from the places. Blake has no way to tell. The QA-PASS-3 M1 fix only changed which plan wins (oldest before, newest now). It is still a silent guess, and the private thread is shared by every plan.

Smallest fix: when `plansOf(who)` holds more than one plan that is collecting or voting, put the plan's name in the reply ("Got it for lunch: up to $10, no shellfish. Text \"dinner\" if you meant that one.") or ask which plan before saving. Add a test with two groups.

## MINOR

### m1. Names that are also everyday words skip the "only about yourself" check when typed in lower case
`src/agent/agent.ts:77` (`WORD_NAMES`), `:329`.

Verified. Blake writes about Drew, who is in the plan:
- "no nuts for drew" gives `Got it: no tree nuts.` and is saved as Blake's own limit.
- "no dairy, drew is lactose intolerant" gives `Got it: no dairy.` and is saved.
- "drew can't eat nuts" and "No dairy for Drew" are still refused, by the start-of-message pattern and the capital letter.

Before QA-PASS-3 m3 the name match ignored case, so all four were refused. PRIVACY I4 says "A private message that names another member is not used" and marks it Built. Chat texts are often typed in lower case, which is exactly where this check now gives way.

Smallest fix: for names in `WORD_NAMES`, keep the case-insensitive match when the name sits next to a limit cue. For example `\b(for|and|with|tell)\s+NAME\b` or `\bNAME('s|\s+(is|has|can't|cant|doesn't|won't|needs|hates))\b`, with the `i` flag. Add the two sentences above as tests.

### m2. `finish()` treats any lock error as "locked", so the plan can no longer be cancelled and its answers stay
`src/agent/agent.ts:528-537`.

Verified. I made the store throw once on the lock write. After that:
- On "lock 1", the agent marks the plan `final`. The server still has it `voting`, with 4 answers.
- Nothing is posted to the group.
- The organiser's "defuse cancel plan" gets the no-plan reply ("I don't have a plan going with you…"), because `activePlan` only finds plans that are collecting or voting. Nothing is deleted.
- Blake's next private text gets "The plan is already locked…", which is false.
- The tick's days-over close skips the plan too, because it only checks plans that are collecting or voting. The answers wait for the 7-day purge.

This also happens without any fault (reasoned, not run). The organiser says "lock", or the last vote triggers the automatic lock, in the minute after midnight before the next tick closes the plan. `lockPlan` then throws "days have passed", and the plan is never closed.

Smallest fix: in the catch, if `this.daysOver(p, now)`, call `close(p)` and send `W.daysOver`. Otherwise keep `voting` and move `voteClosesAt` an hour later, so it retries hourly instead of every tick.

### m3. A plan filled once and then emptied stays full, and the organiser gets no sign of it
`src/core/service.ts:234-238`, `organiserView` `:186-202`.

Verified. On a new plan, 180 throwaway `saveEntry` calls from the group link fill it (the hidden start was 20). Then the same caller deletes every one. The organiser's count is back to `answered = 0`, with 0 rows. Every real member is refused with "This plan is full… Ask whoever started it to make a new plan." Refusing later answers is accepted in PRIVACY row 6. What isn't covered is that, once the rows are deleted, the organiser sees a healthy, empty plan and has no reason to start a new one.

Also: plans made before this deploy have no `inserted` field, so they start at 0. For those, the fill gives the exact number of earlier answers instead of one within 29. This lasts at most 7 days.

Smallest fix: add `full: (p.inserted ?? 0) >= MAX_ENTRIES_PER_PLAN` to `OrganiserView` only, and show "This plan can't take more answers. Start a new one." It tells the organiser that the link was flooded, and nothing about anyone's limits.

### m4. `404.html` redirects to another site when the path starts with two slashes
`web/public/404.html:14-17`.

Verified for the redirect logic only (URL resolution in a script). The path `//evil.example/defuse/new` resolves to `https://evil.example/defuse/#/new`. The path `/\evil.example/defuse/x` does too, because browsers turn the backslash into `//`. Both regexes accept a prefix that starts with `//`, and `location.replace` reads that as a link to another host. No key leaks: the fragment is replaced and the page sets `no-referrer`. The risk is a phishing redirect from the site's own address. Not verified: whether the live static host serves this `404.html` for a path starting with `//`, because the proxy refuses the host.

Smallest fix: `location.replace(location.origin + m[1] + "/#/" + m[2])` (and the same for `base`), or return early when `/^\/\//.test(location.pathname)`.

### m5. The site shares its origin with whatever else is published at www.rding.dev (mostly pre-existing)
`web/index.html:10` (`https://www.rding.dev/defuse/`), `web/src/device.ts`, `web/src/MemberForm.tsx:51`.

Reasoned only. Browser storage is per origin, not per path. Any other page under `https://www.rding.dev/` can read `localStorage`, including any third-party script such a page loads. That storage holds member keys, organiser keys and remembered answers. In the same tab, such a page can also read the new `sessionStorage` form draft (`defuse.draft.<groupKey>`). PRIVACY rows 8 and 13c describe this storage as "this browser" or "this phone" only, and say nothing about other pages on the origin. I could not check what else is published there.

Smallest fix: serve the site from its own host name (for example `defuse.rding.dev`). Failing that, add a PRIVACY row and keep every page on that origin free of third-party scripts.

### m6. "Delete my answers" leaves a copy of the answers in the tab's form draft
`web/src/Plan.tsx:139-150` (`del`), `web/src/MemberForm.tsx:51`.

Reasoned, from the code. Opening Edit writes the full saved entry to `sessionStorage` as soon as the form mounts, before any change: budget, foods, diet, walk and hours. One sequence leaves that draft behind:
1. The plan locks, or its days pass, while the form is open.
2. The page is reloaded. `draftOk` is false, so the draft is never shown or cleared.
3. The member taps "Delete my answers".

`del` clears the server row, the remembered answers and the vote marks, but not the draft. The copy stays until the tab closes, readable by anyone who takes over the tab (PRIVACY row 8). That contradicts the promise that deleting clears what this phone kept.

Smallest fix: call `writeDraft(draftKey, null)` in `del`. Also clear the draft when `draftOk` is false on mount.

## Checked and sound

- **`vote_only` from `myEntry`:** returned only to the key's owner. `validateEntry` rebuilds entries field by field, so the flag can't be saved back, whether by the agent's `{ ...before, ...parsed }` or by a client. It never appears in the group or organiser views.
- **`voteOnly` only while voting:** an empty save before voting counts as an answer, so a throwaway can't hide from the organiser's count before the first showing. "Most votes" at the lock still counts only answerers.
- **Answer cap counter:** `inserted` is read and patched in the same mutation, so concurrent saves are serialized. It is never sent to a browser, because `groupViewOf` builds every field explicitly.
- **Purge batches:** 10 plans of at most 200 entries and 200 votes each is about 4,000 deletes per run. A full batch reruns at once.
- **Chat preview:** `locked` only reflects `status`, which the group view already shows. `dayRange` output and the title go through `esc`, and the script target is JSON-encoded with `<` escaped.
- **Organiser-only hints:** both "no hour block" lines show only when `window_label` is null. The whole group already sees that as "Pick a time in the chat.", so they add nothing. The window is shown at every group size (PRIVACY row 17).
- **Past hours and `sharedWindow(…, now)`:** these predate the range, and nothing new leaks. Hiding past plans on the page is backed by the server: `lockPlan` refuses a plan whose days are over.
- **Agent:**
  - `close()` deletes the plan and drops queued texts tagged with the plan, plus every queued group bubble for that group. The days-over line is queued after the drop and uses only the title.
  - Stopped members can't vote, and the check comes before any key or entry is made.
  - The first-text cap is checked before the intro.
  - A `keySecret` under 32 characters, including an empty one, makes the constructor throw, so the agent stops instead of running with weak keys.
  - Small groups get no ", free" and no prices.
  - Two harmless side notes. "busy" tells a group only that the bot is near its hourly limit across all groups, which says nothing about anyone's answers. `needed` isn't capped at 12, so a relay that reports more than 40 members would never start a plan.
- **Sample mode:** the store is re-read from `localStorage` on every call and on `storage` events. Only same-origin code can write it, which is covered by m5.
