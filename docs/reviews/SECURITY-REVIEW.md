VERDICT: CHANGES (14)

# Defuse web product: adversarial privacy and security review

Reviewed at commit `5d0aeb8`. I checked the code against `docs/PRIVACY.md`, `docs/SPEC-WEB.md` section 8 and `SPEC.md` section 6. Throwaway tests: `/tmp/claude-0/review/review.test.ts` and `review2.test.ts` (convex-test, real `convex/plans.ts`). The browser check is `/tmp/claude-0/review/pw/crafted.cjs` (Playwright against `site/`, served by `scripts/serve-site.mjs 4190`).

## BLOCKER

**B1. A crafted "private link" lets anyone read and change a victim's answers.** `web/src/main.tsx:28-33`, `web/src/device.ts:101`.
- Attack: the organiser, a member or a stranger with the group link posts or DMs `…/defuse/#/me/<groupKey>.<K>`, where they chose K themselves. Any 22 base64url characters pass `KEY_RE`.
- `parse()` stores K as this phone's member key, silently replacing a key the phone already had, then rewrites the address bar to the ordinary `#/g/<groupKey>`, so nothing looks wrong.
- The victim answers, and the answers are saved under K. The attacker then calls `myEntry(K)` and reads the budget band, foods, diet, free hours, walk limit and note. With `saveEntry` or `deleteEntry` the attacker can also change or erase them.
- If one crafted link is posted to the whole chat, the first person to answer writes under K. Everyone who opens the link after that sees "Your answers are saved", and tapping Edit shows the first person's answers.
- Verified: Playwright opened `#/me/G.AttackerChosenKey00000`. The address bar became `#/g/G`, device storage held `{"memberKey":"AttackerChosenKey00000"}`, and the saved answer `{budget:10,…}` was stored under `SHA-256("defuse:AttackerChosenKey00000")`.
- This breaks claim 1 ("Nobody in the group sees what you type, not even {organiser}") and "Only you can see or change them". `#/o/G.X.M` plants a member key M the same way.
- Smallest fix:
  1. Never overwrite an existing key for a plan from a link; ask first.
  2. Adopt a `#/me/` key only if `myEntry(k)` returns an entry, and show "This link opens saved answers. Only continue if they're yours."
  3. Never create a new entry under a key that came from a link. Generate a fresh key on the first save.

## MAJOR

**M1. The group link can read the answered count, which PRIVACY.md says it cannot.** `src/core/service.ts:157`.
- Attack: anyone with the group link calls `saveEntry(groupKey, freshKey, {})` repeatedly until the error "This plan already has more answers than people." Then they delete the probe entries with `deleteEntry`, since they hold those keys.
- answered = size + 3 − successful inserts. The empty entries change nothing and, since `wouldChange`, do not even raise the organiser's flag.
- Repeated over time, this tells a stranger or member when each person answers. That is the signal row 3 relies on hiding.
- Verified: R1 inferred answered = 2 for 2 real answers, and left no trace.
- Smallest fix: remove the count-based cap, or replace it with something not derived from the count, such as a rate limit. Otherwise, correct rows 3 and 6 and the table row "Not the group link".

**M2. The organiser can tie limits to individuals, now silently.** `src/core/service.ts:132,189-197,201`.
- The organiser sees the count (Refresh button) and knows whom they just nudged. `showOptions({confirmFew:true})` publishes with 1 answer, and Update can be pressed after every single answer, so each diff is one person's limits. With 1 answer, the time shown is that person's earliest free block.
- New in `5d0aeb8`: `new_answers` is true only if Update *would change the places*. Reloading after each answer tells the organiser whether that person's answer constrains anything, with no publish and votes untouched.
  - Verified (R5b): Blake answered `{budget:30, avoid:[sushi]}` → `new_answers false`. Casey answered `{budget:0}` → `new_answers true` while the group stayed on round 1. The next Update showed only "Free".
- The same flag makes hand-added probes invisible to the group. Add a place, touch any entry (the organiser's own, or an empty one via the group link), then read the flag.
  - Verified (R5): a cheese probe gave `false` because someone avoids dairy; a coffee probe gave `true`; the group round stayed 1.
- This contradicts About ("how many people have answered, not who or what"), row 4 ("Protected from direct reads") and row 4b ("the published list still shows whether a probe survived").
- Smallest fix:
  1. Revert `new_answers` to the timestamp test only, with no `wouldChange`.
  2. On the server, refuse Update unless at least 2 entries changed since the last publish.
  3. When size > 3, refuse a first Show with fewer than 3 answers.
  4. Document the remaining differencing risk in row 4.

**M3. One free-text "avoid" word blocks or empties the plan for everyone.** `src/core/engine.ts:102-107`, `src/core/pool.ts:45-46`.
- The whole-text leak check also scans fixed labels, using every entry's avoid words.
- Avoiding `pm`, `am`, a day or month word such as `thu` or `dec`, or `sat`: the window label always fails, and `showOptions` returns "Couldn't show the options right now… Try again in a minute" forever.
- Avoiding `about`, `min`, `walk`, `sather` or `gate`: every curated option's walk label fails, so all are dropped and the group sees "No places match yet".
- Avoiding `__proto__`: `canonical` returns `ALIASES["__proto__"]`, which is `Object.prototype`. It is stored as `{}`, `esc()` then throws inside `computePublish`, and nothing can ever publish. `constructor` returns `Object`; Convex rejects it, and the error echoes the row (see m8).
- Any group-link holder, including the stranger in row 6, can do this through the normal form (the "Other" field) or the API.
- Verified: R2, R2b and R3. Every case ended in `ok:false` or `[]`.
- Smallest fix:
  1. In `canonical`, use `Object.hasOwn(ALIASES, s)`, or make `ALIASES` a `Map`.
  2. Have `validateEntry` drop avoid terms shorter than 3 letters and terms in a stoplist of the product's own label words (am, pm, day and month names, about, min, walk, sather, gate, free, estimate, price, listed, hours).
  3. Never let fixed labels decide a whole-plan failure. If only the window label fails, publish the options without the time.

## MINOR

**m1. Deleting answers never offers Update**, so the deleted limits keep shaping the group page. `service.ts:132` needs an entry with `updatedAt > publishedAt`, and `deleteEntry` (`:163`) leaves none, so the button is never offered. Verified (R9): after deleting the `budget:0` entry, `new_answers` stayed false and the page kept showing free spots only. Fix: store `lastChangeAt` on the plan in both `deleteEntry` and `saveEntry`, and compare against that.

**m2. The organiser's private link also opens the organiser's own answers.** `web/src/Plan.tsx:298-299` builds `/o/G.O.M`, which includes the organiser's member key. The warning says only "change or delete your plan", and row 15 says "Nothing private". By reading. Fix: add "and read your answers" to the warning, or leave M out.

**m3. `lockPlan` has no status check** (`service.ts:223-226`), so the organiser can switch the final place after locking. Verified (R7): the final changed from top-dog to cafe-milano. Fix: refuse when `status === "final"`.

**m4. Zero-width characters get past both the food filter and the leak check.** `engine.ts:74-79`, `pool.ts:45`.
- An organiser-added "Pea​nut Palace", serving "pea​nut noodles", is shown to someone who avoids peanut.
- A typed avoid word containing a zero-width space filters nothing.
- Verified (R10). Single Cyrillic homoglyphs are caught by the one-letter typo rule.
- Fix: strip `\p{Cf}` and default-ignorable code points in `canonical`, `validateCustomVenue` and `normalize`.

**m5. A hand-added place's address is leak-checked but not filtered, so a probe can test diets too.** A place at "1 Chicken Rd" fits a vegetarian, but the per-option check (`engine.ts:105`) drops it because meat words count as private for vegetarians. Verified (R6): shown for `{}`, hidden for `{diet:[vegetarian]}`. Row 4b only names "a spending cap or an avoided food". Fix: reject food and diet words in a custom address when the place is added, or include the address in `avoids`.

**m6. "Nothing about what was left out" claims more than the code does.** `web/src/About.tsx:12`.
- Option ids `custom-N` (`service.ts:218`) tell the group how many places the organiser added and which ones are missing.
- `data/venues.json` ships in the site bundle (`site/assets/index-*.js` contains it), and selection is deterministic (3 cheapest food places plus 1 free spot). Anyone can recompute which curated places were excluded.
- Fix: random option ids, and soften the About sentence.

**m7. `validateSettings` accepts impossible dates.** `engine.ts:57` lets "2026-13-45" through. The label becomes "undefined, undefined 45", and the opening-hours filter drops every venue with listed hours. Verified (R8). Fix: round-trip each date through `Date`, and require it to be within the next 14 days.

**m8. `run()` forwards any internal error text to the client.** `convex/plans.ts:16`. Verified (R3): Convex's validation error came back with `{"planId":…, "memberHash":…, "entry":…}`. Only the caller's own row here, but any internal message goes out verbatim. Fix: send only messages from a user-facing error class, and a generic message otherwise.

**m9. The purge deletes at most 50 plans per hourly run** (`service.ts:242`). Above about 1,200 expiries a day, rows outlive 7 days; reads hide them, but they are still stored. Fix: have the cron reschedule itself while a full batch came back.

**m10. The calendar file can carry injected lines.** `src/core/ics.ts:10-11` escapes `\r?\n` but not a lone `\r`. `validateCustomVenue` keeps internal CRs, so a place name can inject calendar properties into the downloaded file. By reading. Fix: escape `\r` too, and collapse whitespace in custom names and addresses.

**m11. The organiser's "answered" count is inflated.** Vote-only entries (the new "vote without answering" path in `Plan.tsx:372-376`) and stranger entries count as answered. By reading. Fix: count only entries that are not empty for the warning, or document it.

## Checked and holding

- Key isolation on the server: every call finds rows by its own key's hash.
- The group key and member keys cannot reach organiser calls, and `saveEntry` refuses the organiser key and the group key as member keys.
- No query returns another person's entry, a hash, a custom venue or a pooled value.
- `addPlace` gives the same reply either way.
- Delete removes entries, votes and the plan (`removePlan`), and expired plans read as gone.
- No `innerHTML`; map and calendar links are encoded.
- `no-referrer` is set, keys live only in the `#` part, and `replaceState` runs on private links.
- `showOptions` runs the leak check before every publish. `lockPlan` and the final plan reuse checked content, and the title and organiser name are checked when the plan is made.
- SPEC §6:
  - Rules 1, 4 and 5 hold.
  - Rules 2 and 6 hold for money. The shared time is a pooled value shown at every size, which `docs/DECISIONS.md` ("no pooled numbers at any size") should mention.
  - Rule 3 is weakened by m6.
  - Rule 7 holds, but M3 turns "post nothing" into a permanent block.

## PRIVACY.md rows that are wrong or missing

- **Table, "How many people have answered … Not the group link":** wrong (M1).
- **Row 3:**
  - "The group link has no answered count" is wrong (M1).
  - "Not pushed live" understates the risk: the Refresh button and the re-fetch after each action make the count pollable.
- **Row 4:**
  - The flag is now "Update would change the places", which is an oracle on each answer (M2).
  - "Protected from direct reads" leaves out differencing by publishing after each answer.
- **Row 4b:**
  - Probes no longer need to be published (M2).
  - Probes also reveal diets, through the address (m5).
- **Row 6:** missing that one entry can block or empty every publish (M3), and that the count is readable (M1).
- **Row 8:** missing key planting through a crafted private link (B1).
- **Row 12:**
  - The purge runs in batches of 50 (m9).
  - After a deletion, the organiser is never prompted to update (m1).
- **Row 14:** "validated" overstates it, given dates (m7), zero-width characters (m4) and `__proto__` (M3).
- **Row 15:** the organiser's link also opens the organiser's own answers (m2).
- **"Places the organiser added … never sent":** their `custom-N` ids are sent and reveal how many were added (m6).
- **Missing:** the shared time is derived from private free hours and is shown at every group size. In a group of 2 it tells each person where the other's earliest free block starts.
