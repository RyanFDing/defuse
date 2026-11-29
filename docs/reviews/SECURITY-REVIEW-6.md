# Security and privacy review 6

Scope: `git diff 565f0ab..HEAD -- src convex web/src test` on `finish` (6ced586 "Live review H1, M1, L1" through 756e1aa). Threat model: `docs/PRIVACY.md`. Findings from reviews 1-5 are not repeated.

Probes were throwaway test files outside the repo, run on the same mock backend harness that `test/backend.test.ts` uses. The read-set probe wraps `ctx.db` and records every `db.get` and every index range (`withIndex` conditions) that a query reads. It also records every insert, patch and delete a mutation makes, with the document before and after. A write counts as hitting a query when it changes a document the query read by id, or a document whose old or new index fields fall inside a range the query read. Nothing in the repo changed except this file. `npx vitest run test/backend.test.ts`: 38 passed.

Result: 0 BLOCKER, 4 MAJOR, 6 MINOR. The H1 fix itself holds: no save, delete, vote or update request by anyone else touches anything the group link can read. The remaining problems are in the new rate limiter and the self-queuing agent tick.

## What was checked and is fine

- **Read sets of group-link queries (verified).** `groupView` and `preview` read only one range: `plans.by_group` with `groupHash` equal to this plan's hash. `myStatus` and `myEntry` read `entries.by_member` for the caller's own hash, plus `db.get` of that plan. With a throwaway key that has no entry, they read only the empty `by_member` range. None of these queries reads `planState`, `entries.by_plan`, `votes`, `rateCounters` or `plans.by_expires`.
- **Writes against those read sets (verified).** None of the following hit any of the six read sets. Writes are listed in brackets.
  - Someone else's new answer [entries insert, planState patch, rateCounters patch].
  - Two edits [entries patch, planState patch].
  - A vote and a vote change [votes only].
  - A delete [entries delete, planState patch].
  - The organiser's update request [planState only]. Tapping it again writes nothing.
  - Another plan being created [plans insert with a different `groupHash`, planState insert].
  - `organiserView`.

  Only `addPlace` (m2) and `publish` (by design, plus m3) patch the plan document. `lockPlan` and `deletePlan` also patch or delete it, but the group sees that result anyway.
- **`plansExpiringAfter`.** It is read only inside `createPlan`, which is a mutation, so it creates no subscription. It is a cost and contention issue only (m6).
- **`myStatus` reading `publishedAt`.** That field changes only when something is published (an organiser action, on the hour). Do not move `publishedAt` or a "counted at" value into `planState`: `myStatus` would then read a row that changes on every save, and that would reopen H1 for anyone subscribed to `myStatus` with a throwaway entry.
- **Legacy plans (verified).** I inserted a plan with no `planState` row and legacy `inserted: 7`, then ran 4 saves, a show, an edit, a delete, a new save and an update request.
  - Exactly one state row was created.
  - `inserted` went 7 → 11 → 12, with no double count.
  - The plan document was byte-identical before and after the saves, the delete and the update request.
  - `publishScheduled` on a legacy plan clears `updateAt` correctly, because the `undefined` key is dropped before the insert.
  - Two concurrent first writes cannot create two state rows: both read the empty `planState.by_plan` range, and the first insert invalidates the other mutation's read, so it retries (reasoned from serializable transactions).
- **Counter correctness.** `bump` reads and then writes one row inside a serializable mutation. Concurrent bumps conflict and retry, so there are no lost updates and no overshoot. A refused `saveEntry` or `createPlan` throws, so it rolls back its own bump.
- **Agent fork (reasoned).** `keepTicking` checks and then schedules from an action, so this is not atomic. A webhook and a tick finishing within milliseconds of each other can both queue a tick. Such a fork merges by itself, though: whichever chain runs first sees the other one pending and stops queuing. While both run, the tick mutations serialize on the `agentState` row, so no text is sent twice. The hourly cron does not fork a chain either, because it sees the pending tick. The real risks in this area are M4 and m4.
- **Vote.** It writes only `votes`. Nothing the group can read changed.

## MAJOR

### M1. The global new-answer ceiling lets one script stop every plan from taking answers
`src/core/service.ts:217`, `:307` (and `:236` for plans).

Verified. In one minute window:
1. A victim plan took 3 real answers.
2. An attacker made two plans of their own and saved empty answers with fresh keys into them. 297 saves succeeded, then the attacker got "Defuse is busy right now".
3. A new answer to the victim plan then failed with the same "busy" message.
4. The victim's next new answer saved only in the next minute.

The cost is about 300 mutations a minute, which is 2 new plans a minute (each plan takes at least 171 answers). That is well inside both plan ceilings, so the attacker can repeat it every minute. Plan creation is the same, only cheaper: 30 `createPlan` calls at the start of each minute stop everyone else from making a plan.

The new-answer ceiling also adds little protection. Database growth is already bounded by 300 plans an hour × 200 answers per plan. Edits, votes and queries have no limit, so the function-call budget can be burned without making a single new answer.

**Smallest fix:** remove `newAnswersPerMinute`, which also closes M2. If a global backstop is still wanted, set it far above what the plan ceilings already allow (for example 3,000 a minute) and give it a hidden random limit (M2). For plans, real use cannot be told apart from a script without identity. Two options:
- Route the web app's plan creation through the HTTP action, after M3 is fixed, and make `createPlan` internal, so the per-IP limit applies.
- Accept and document the 30-per-minute lockout.

### M2. The "busy" reply counts other people's new answers, minute by minute
`src/core/service.ts:221-224`, `:307`.

Verified. In the M1 probe, the attacker's 297 successful saves before "busy" give 300 − 297 = 3, which is exactly the number of real answers saved elsewhere that minute.

The attacker can also do this without locking anyone out. They wait until the last second of each window, then save throwaway answers into their own plans until they are refused. That yields the number of new answers saved across the deployment in each minute, at a cost of at most 300 writes a minute.

While only one or two plans are live, as now, that is the target plan's new answers counted and timed to the minute. This is the H1 leak at minute resolution, for first saves only. The window boundaries are on the wall clock, so the attacker knows where they fall.

**Smallest fix:** remove the counter (M1). If one is kept, give each window a hidden random limit (for example 3,000 plus a random 0-500, drawn when the window's row is first inserted and stored on that row), the same idea as the hidden random start of `inserted`. Do not switch to a per-plan counter. Anyone with the group link could probe it directly, which would give the exact count for that plan.

### M3. The per-IP limit trusts the leftmost `x-forwarded-for` value, so one person can lock out another's address and slip past their own limit
`convex/http.ts:45`.

Verified in the harness, but the live platform's header behaviour is not verified. `overLimit` takes `x-forwarded-for.split(",")[0]`.
- 300 status requests sent with `x-forwarded-for: 9.9.9.9, 6.6.6.6` were all counted against 9.9.9.9.
- A request from 9.9.9.9 itself then got 429.
- 50 requests, each with a different made-up value, all passed and wrote 50 new `rateCounters` rows.

Proxies usually append the address they saw to any `x-forwarded-for` the client already sent. In that case the leftmost value is whatever the client wrote, and the attacker can:
- send 20 requests in an hour with the organiser bot's egress address to stop that bot from creating plans for the hour;
- get a fresh budget on every request;
- mint a counter row on every request (see m1).

If the platform overwrites the header instead, this is safe. If it sends no header at all, every client shares one "unknown" bucket of 20 plans an hour.

Separately, the per-IP limit is not a boundary. `createPlan`, `organiserView`, `showOptions` and `lockPlan` are public functions that anyone can call through the platform's own client, with no IP check at all.

**Smallest fix:**
1. On the live deployment, send one request with a fake `x-forwarded-for` and log which value arrives.
2. Use the entry the platform itself adds, usually the last one (`.split(",").at(-1)`), or a platform-set header if one exists.
3. Drop the `x-real-ip` fallback unless the platform is known to set it.

### M4. `tickQueued` reads the whole scheduled-functions table every minute; it grows by one row per tick and per webhook
`convex/agent.ts:81-85` (and `:92-96`).

Reasoned, not run. `ctx.db.system.query("_scheduled_functions").collect()` returns every retained scheduled function, not just pending ones. The system table's schema has completed, failed and cancelled states with a `completedTime`, so finished rows stay in it, and the platform keeps them for about a week.

With a relay on and any plan live, that table gains:
- one tick row a minute (about 10,000 a week);
- one `webhookAndSend` row for every message the relay receives, which carries the full webhook body as its args;
- one `publishScheduled` row for every update request.

`tickQueued` runs after every tick and every webhook, so each call reads all of those rows. The cost:
- On day one, about 1,440 small rows per read, twice a minute or more: hundreds of MB of database reads a day, growing for a week.
- Once the table passes the per-function read limit (tens of thousands of documents, which several busy group chats reach), `tickQueued` throws.
- After that, `keepTicking` fails on every tick, every webhook and every cron run. The agent then ticks only from the hourly cron. Held texts, updates on the hour and vote closing slip by up to an hour, permanently.

**Smallest fix:** keep the queued tick's id on the `agentState` row and do the check and the scheduling in one mutation. That mutation reads `ctx.db.system.get(storedId)`, does nothing if the stored tick is pending, and otherwise calls `ctx.scheduler.runAfter(60_000, …)` and stores the new id. It reads one row and also closes the fork race.

## MINOR

### m1. The counter purge removes at most 500 rows an hour and never reschedules for counters
`src/core/service.ts:456`, `convex/plans.ts:69-75`.

Verified. With 1,500 counter rows older than two hours, `plans:purgeExpired` deleted 500, returned 0 (it counts plans only) and scheduled nothing. 1,000 rows were left.

Normal use stays well under 500 rows an hour: at most 60 `plans:` rows and 60 `answers:` rows, plus one per route per IP per hour. Each spoofed value (M3) or rotated address (one IPv6 /64 holds a huge number of addresses) adds a row, though, and any rate above 500 an hour grows the table without limit. That is the "a script can fill the database" case the ceilings were added to stop.

**Smallest fix:** have `purgeExpired` reschedule itself at once when `purgeCounters` returns the full 500, the same way it already does for a full plan batch.

### m2. Adding a custom place patches the plan document, so every open group page learns when and how many places the organiser added
`src/core/service.ts:421`.

Verified. `addPlace` hits the read sets of `groupView`, `preview` and a member's `myStatus`/`myEntry`, and the group's live page gets a new frame each time. SECURITY-REVIEW m6 made option ids random so the group couldn't count added places. The frames count them now, along with when each was added, which can suggest an answer the organiser was reacting to.

**Smallest fix:** move `customVenues` into `planState`. Only `organiserView`, `addPlace` and `publish` read it.

### m3. An update at the hour that changes nothing still patches `publishedAt`, so the group gets a frame with identical content
`src/core/service.ts:405`.

Verified. After two people re-saved the same answers, the organiser asked for an update. At the hour, `publishScheduled` patched `plans.publishedAt`, and `groupView` returned the same result as before. A frame with identical content tells the group that at least two answers changed and that the organiser asked for an update, which it otherwise could not know. This is weak: it is only on the hour, and only when the organiser asked.

**Smallest fix:** document it in PRIVACY. To remove it, mark the folded-in entries as counted (patch each entry, which only its owner reads) instead of bumping `publishedAt`, and have `myStatus` read that flag. Do not move the value into `planState` (see "fine" above).

### m4. Any error before `keepTicking` ends the per-minute chain until the next cron or webhook
`convex/agent.ts:103-105`, `:115-117`.

Reasoned. If `runMutation(agent:tick)` throws (an exhausted write conflict against a webhook, "out of keys", a transient platform error), `keepTicking` never runs. If no texts come in, nothing queues the next tick until the cron at :37, so held texts, updates and vote closing can wait up to about an hour. (`sendAll` never throws.)

**Smallest fix:** `try { … } finally { await keepTicking(ctx); }` in both actions.

### m5. Legacy plans decide price tiers at their next update instead of keeping the first showing's choice
`src/core/service.ts:155`, `:397`.

Reasoned. A plan already shown before the deploy has no `priced`, so `publish` works it out again at the next update from the current answer count. Take a 4-person legacy plan first shown with 3 answers, which priced under the old rule. If one answer is deleted and two are edited before the update, the update shows no tiers. The group then learns that 3 or fewer answers are in, which is the M1 flip this change was meant to end. This lasts only until the plans made before the deploy expire (7 days).

**Smallest fix:** in the `readState` fallback, add `priced: p.settings.size > 3` when `p.published` is set (the old rule).

### m6. Hot rows: every new answer in the deployment writes one counter row, and every `createPlan` reads up to 300 whole plans
`src/core/service.ts:235`, `:307`, `convex/store.ts:29-35`, `:44-45`.

Reasoned.
- **New answers.** Every new answer on every plan reads and writes the same `answers:<minute>` row, so they all conflict and serialize. Under a flood, as in M1, real saves can run out of retries.
- **`createPlan`.** `plansExpiringAfter(...).take(300).length` loads up to 300 full plan documents (settings, published options, custom places) just to count them. Its read range includes every plan made in the last hour, so any publish, `addPlace`, lock or delete on those plans forces a concurrent `createPlan` to retry.

None of this is visible to the group.

**Smallest fix:** count plans an hour with a `plans:<hour>` counter row instead of the `by_expires` range read. Removing the new-answer counter (M1) also removes the first hot row.
