VERDICT: CHANGES (13)

# Defuse: second security and privacy review (agent, relay, organiser API, Mac bridge)

Scope: surfaces added after `SECURITY-REVIEW.md`, at `b79a07a` on `finish`. `npx vitest run`: 84/84 pass. Probes R1-R9 were throwaway convex-test cases against the real `convex/` code, clock at noon Pacific (see the note at the end).

No BLOCKER. Four MAJOR findings. No findings for these: AppleScript injection, the private-link claim flow (`ClaimLink.tsx`), model-path injection, and stop deleting answers in every plan.

## MAJOR

**M1. Relay plans freeze the group size at whoever has spoken, so the organiser plus one other answer is enough to post.** Locations: `src/agent/agent.ts:226`, `:415`; `src/core/service.ts:231`.
- **Cause.** The relay reports people only as they speak, so `startPlan` usually sets `size = max(2, seen)` = 2. `showOptions` then needs 2 answers, and the agent always passes `confirmFew: true`.
- **No warning.** `words.ts` has no small-group warning, though PRIVACY I1 says rows 1-3 "apply the same way".
- **Attack.**
  A says "defuse plan dinner friday"; B, C, D say "hi"; B privately texts "up to $10, no dairy"; A texts "no limit", then "status" ("2 of 4 answered", so exactly one other), then "go". Three "$" places go up from A's and B's answers only; A reads B's cap and food by elimination.
- **Verified.** R1: `settings.size` = 2 with 4 members seen, status `voting`, all bubbles `$`. This undoes the SECURITY-REVIEW M2 fix on this path.
- **Fix.**
  1. When the transport can't list members, make the first showing need 3 answers, or keep `settings.size` updated as members are learned.
  2. Stop passing `confirmFew: true` when there are 3 or fewer answers. Hold the post and tell the organiser instead.
  3. Add the two-person and three-person warning to `privateFirst` when the known group has 3 or fewer people.

**M2. The agent keeps every key in plain text, next to the phone number it belongs to, in the same Convex database.** Locations: `convex/agent.ts:20` (`save`), `src/agent/agent.ts:287`, `AgentPlan.memberKeys/groupKey/organiserKey`.
- **Effect.** `agentState` holds `memberKeys[handle]`, `groupKey` and `organiserKey` per plan. A database copy (export, backup, leaked deploy key) opens every agent member's answers and ties each to a phone number, which web entries never are.
- **Claims this breaks.** The PRIVACY "Keys" row ("The server keeps only SHA-256"), row 7 ("a copy of the database alone does not open anyone's link") and the comment in `keys.ts`.
- **Verified.** R2: I took B's key from `agentState.state.plans[0].memberKeys["+15105550002"]`, called `plans:myEntry` with it, and got `{"avoid":["dairy"],"budget":10,…}` back.
- **Fix.** Derive keys instead of storing them: `memberKey = b64url(HMAC-SHA256(env AGENT_KEY_SECRET, plan.id + ":" + handle))[0..22]`, and likewise for the group and organiser keys. `crypto.subtle` already runs inside these mutations through `hashKey`. Store no keys. Until that is done, correct the PRIVACY rows.

**M3. The agent's state never expires, and it grows until the agent stops working.** Locations: `convex/agent.ts:18-22`, `src/agent/agent.ts:64`, `:238`, `imessage/mac/run.ts:116-118`.
- **Nothing is pruned.** `state.plans` keeps cancelled, final and expired plans (members, names, titles, keys); `lastInbound`, `stopped` and `seen` keep every handle, strangers included. The hourly purge skips the agent's copy. After "stop", B's number appears 9 times in the state (R5).
- **The Mac bridge never purges either.** `run.ts` never calls `purgeExpired`, so `store.json` keeps every answer on disk indefinitely.
- **The size limit.** R4 measured 310,772 bytes after 63 six-person plans, about 4.9 KB each. Convex rejects a document over 1 MiB: R9 got "Value is too large (1098920 > 1048576)" on `replace`, which is what `save` uses.
  - After about 200 plans in all, every webhook and tick throws and the agent is dead for everyone, permanently; the relay already had its 200, so nothing retries.
  - Convex also documents 1024 entries per object (`lastInbound`, `seen`); not tested live, convex-test doesn't enforce it.
- **Side effect.** A plan that expires before it is locked still counts as active in the agent. Its group gets "…is still going" forever, until the organiser cancels.
- **Claims this breaks.** Row 12 (7 days) and I7 ("deletes its copy on stop").
- **Fix.**
  1. In `tick`, drop agent plans that are cancelled, final or past `expiresAt`, and their `seen` entries.
  2. Expire `lastInbound` entries older than 24 hours.
  3. On stop, keep only `stopped[handle]`.
  4. Have the Mac loop call `purgeExpired` every hour.
  5. Better: move to one row per plan, which also fixes m6.

**M4. The relay webhook trusts the request body completely, and its only protection is a URL secret of any length.** Locations: `convex/http.ts:12`, `src/agent/transports/sendblue.ts:24-36`.
- **Attack.** With the secret (Sendblue dashboard, a log, a weak value), any `from_number` and `group_id` is believed. The attacker can rewrite or delete anyone's answers (R3: forged "free only" from B moved B's `budget` 10→0), cancel or lock as the organiser, vote, and make the line text strangers: 12 forged "yo" plus "defuse plan dinner" send "That's how I have your number" to 12 arbitrary numbers (R4: 39 POSTs reached 36 strangers). No per-group or per-hour cap, and each new `group_id` starts another plan. No answer is ever read back: replies go to the real number.
- **Weak secrets pass.** A 1-character secret is accepted (R6: `secret=x` returns 200). The comparison is `!==`, not constant-time.
- **Fix.**
  1. Refuse to start unless the secret is at least 32 characters, and compare it in constant time.
  2. Cap first private texts: at most 12 per group, and at most N new numbers per hour across the line.
  3. Before texting someone learned from a group, check them against Sendblue's group participants, if the API exposes that list.
  4. Add a PRIVACY row for the secret.

## MINOR

- **m1. The `onlyYou` rule does nothing on the relay** (`agent.ts:277`). It only fires on names of 2 or more letters. Relay names come from `AGENT_NAMES`, and without it they are all `""`. So "Casey is vegetarian" is saved as the sender's own diet. I4 says "Built". Fix: when no names are known, decline any third-person statement such as "X is/can't/doesn't …", or correct I4 to say it needs configured names.
- **m2. `counted` and "now included" reveal that others changed answers** (`service.ts:172`, `:242`; `agent.ts:439`). An unchanged update still moves `publishedAt`. R8: a stranger's empty probe entry went `counted:false`→`true` after two members changed and an update ran with round 1→1, so any group-link holder learns 2+ people changed while the page looks the same. `nowIncluded` tells a changer the same. Fix: if `samePlaces`, leave `publishedAt` alone and give `counted` its own `includedAt` per entry. Or document this in row 3.
- **m3. Quiet hours and the one-message rule bend for members learned from the group** (`agent.ts:121`, `:215`, `:209`).
  - Writing in the group sets `lastInbound[from]`. A member first seen at 11 PM ("lol") gets a private text at 11:01 PM.
  - `movedToPrivate` is a second unsolicited private text to someone who never replied privately.
  - Fix: count only private messages for the quiet-hours check, and fold `movedToPrivate` into the first private text.
- **m4. `needMore` gives the answered count in groups of 3 or fewer** (`agent.ts:419`): "Not yet: 1 of 3 have answered". The `status` command is refused there for exactly this reason (lines 178 and 273). Fix: in that case, say only "Not enough answers yet".
- **m5. Unsolicited replies.** A stranger gets `noPlan` for every message, not "one reply" (I8; `agent.ts:267`). On the Mac, allowlisted members get bot replies to 1:1 texts forever, since old plans never leave `plansOf` (M3). Fix: one `noPlan` per handle per day.
- **m6. Messages handled twice or lost.** Without `message_handle`, the dedupe id is `from-Date.now()` (`sendblue.ts:29`), so a retry runs twice. Every webhook and tick rewrite one ~0.3-1 MB row; under concurrent replies OCC retries can run out, and the 200 was already sent. Fix: without a handle or `date_sent`, use a hash of the body as the id. Use one row per plan.
- **m7. `/api/plans` has no authentication or rate limit, and accepts `text/plain`.** R7: a 200 with `content-type: text/plain`. Any web page can create plans from a visitor's browser as a cross-site "simple" POST, and scripts can create plans without limit. Wrong-key and malformed-key replies differ ("404 This plan has ended…" vs "400 bad key"), which is harmless. Fix: require `application/json`, and rate-limit by IP or by a per-deploy API token (also sent by `defuse_api.py`).
- **m8. Seeded order: fixed per plan, 32 bits of hidden state** (`venues.ts:113`). A fixed seed makes an update's diff exact (a vanished place stopped fitting: row 3, sharpened), and `fnv(seed + id)` reduces to a 32-bit state, so 2^32 orders are enumerable offline. No practical read beyond rows 3 and 18. Fix: seed with `organiserHash + round`, using SHA-256 per id.
- **m9. Mac state files use default permissions.** `run.ts` writes `store.json` (everyone's answers) and `agent.json` (phone numbers and keys) with the process umask, usually 0644, so any other account on the Mac can read them. `defuse_api.py` chmods only after writing. Fix: `mkdirSync(…, {mode: 0o700})` and `writeFileSync(…, {mode: 0o600})`.

Checked, no finding: AppleScript (`q()` escapes `\` and `"`; `execFile`, no shell); `ClaimLink` (reads only the link's own key, saves nothing before consent); the model path (one 600-character message in, `validateEntry` decides, output only goes back privately); group bubbles (published options and fixed words, leak-checked against every entry and name); the organiser API returns no entries; stop deletes entries and votes in every plan, final ones included.

## PRIVACY.md rows that are wrong or missing

- **Keys row and row 7:** wrong for agent plans (M2). Plain keys and handle→key maps sit in `agentState`.
- **Row 12:** wrong for the agent (M3). Agent state and Mac files never expire, and the Mac store is never purged.
- **I1:** "rows 1-3 apply the same way" is not true. The agent gives no small-group warning, and relay plans post with 2 answers (M1).
- **I4:** "Built" is true only when names are configured (m1).
- **I7:** "deletes its copy on stop" covers the answers only; the number, name, groups and times stay.
- **I8:** "one reply and nothing more" is wrong (m5). The relay also trusts any POST that has the secret (M4).
- **I9:** "unless that person texted first" currently counts a message in the group (m3).
- **I2:** add that an unchanged update still tells changers, and any group-link holder through `counted`, that someone else changed (m2).
- **15b:** add that `/api/plans` is unauthenticated and rate-unlimited (m7).
- **Missing rows:**
  - the relay webhook secret: who holds it, and what it lets them do (M4);
  - the agent's state as a store of phone numbers;
  - Mac state files on disk (m9).

## Note on the throwaway test

Another session's commit `590337a` swept in an early copy of `test/zz-review2.test.ts` (the branch looks pushed). I deleted it; the deletion is uncommitted (` D` in `git status`).
