# From hackathon build to product: what changed, and why

Written 2026-11-28 for Ryan, as a reusable checklist for the other unfinished projects. Each lesson points at where it happened in this repo.

## 1. The rules have to be code, not prompts
The hackathon version asked five bots, in prose, not to leak. A red team showed a word-list leak check catches about two thirds of leaks it hasn't seen, and after eight blind sets and many tuning rounds it stopped improving at about four in five (`docs/AUDIT.md`). The product fix wasn't a better checker; it was making sure no free text reaches the group at all: the group page is built only from place names and fixed labels, and the checker became a second line (`src/core/service.ts`).
**Reuse:** find the one property your demo promises, and make it structurally impossible to break, then test the structure.

## 2. "Nobody can tell" is rarely true in small groups
Pooling hides who, until the group is two or three people, or until one late answer changes the list (`docs/PRIVACY.md` rows 1-3). Three things helped: never showing numbers or reasons; changing the list only when the organiser updates and at least two answers changed; and telling people before they type. The honest wording ("someone could sometimes guess") cost nothing in the reviews and removed the worst failure, someone feeling tricked.
**Reuse:** for any privacy claim, ask "with two users, what can each infer?" and write the answer on the screen.

## 3. Every convenience leaks something
Each feature a reviewer attacked was a small helpful thing: an answer cap (made the count readable), an "updating would change the places" flag (told the organiser whose answer mattered), picking the three cheapest places (made the list a lookup table), a private link that silently replaced a key (let someone plant a key) (`docs/reviews/SECURITY-REVIEW.md`, `launch/VERDICT.md`). None was a crypto bug; all were product decisions.
**Reuse:** run an adversarial review after every "nice-to-have" lands, not just at the end.

## 4. Words are the product's privacy model
The first screen's one sentence ("Your answers stay private from the group, including Sam") did more for trust than any mechanism, and the riskiest bugs were words: "Only me" when an operator can read, "safe" near allergies, "nobody can tell", "live" for a sample (`docs/reviews/PSYCH-*.md`, `docs/reviews/CONSISTENCY.md`). A list of allowed claims, word for word (`docs/SPEC-WEB.md` section 8), made reviews fast.
**Reuse:** keep an allowed-claims list; grep for "secure", "safe", "anonymous", "only", "live" before publishing.

## 5. The moment that wins a demo can be the moment that hurts a user
The hackathon's best beat (a judge joins, options change instantly) is exactly the timing leak that points at the newest person. The product slowed it down (organiser update, two changes, a delay). The deck now shows the swap honestly instead of instantly (`launch/deck`).
**Reuse:** for each demo beat, ask what it reveals about a real user if it happens at real speed.

## 6. Consent and silence are features
In the group chat, one private text per person and then silence, "stop" anywhere, no texts at night, and no comments on anyone's silence (`docs/SPEC-IMESSAGE.md` section 5, tested). The organiser carries the social cost of a pushy bot, so the bot asks once, asks the easy question first, and never nudges.
**Reuse:** write consent rules as tests, not as prose.

## 7. Cheap to run is a design choice
No model in the core means $0 per plan (GitHub Pages + a free backend tier). A model is only allowed to read one person's text into a validated form; it never writes what people read. That also kept the leak surface small.
**Reuse:** put models where their mistakes are private and recoverable, not where they're public.

## 8. Ship the honest version of "done"
What's real tonight: the web flow, a deployed backend, an agent in a simulator. The flow is tested on a mock backend, in sample mode, and (late on the last day) in one independent reviewer's end-to-end run on the live backend, which found a real leak the mocks could not (section 11). What's not: a real user, a real group, a real iMessage. Saying so (README status block, deck slide 7) made every other claim more believable.
**Reuse:** a status line at the top of the README, in plain words, before the screenshots.

## 9. Reviewers will disagree; decide the tie-break before they do
Today the psychologist asked to hide price tiers when every place was "$" (an all-cheap list points at someone); the security review then showed that hiding them made the absence itself a signal, and the place names gave prices away anyway (`docs/reviews/PSYCH-PROBAR-1.md` #3, `SECURITY-REVIEW-3.md` m1). The same happened with a "votes were reset" notice. The rule that settled both: when a privacy fact and a feeling conflict, the fact wins, and the wording is reworked until it carries no signal.
**Reuse:** write the tie-break order (safety, privacy facts, honesty, then feel) into the brief, and log every conflict and its outcome in the decisions file.

## 10. A convenience that guesses is a leak in waiting
The group-chat agent put a private answer into "the newest plan" when someone was in two. It was a guess, and the wrong guess could put an allergy into a group of two (`docs/reviews/SECURITY-REVIEW-5.md` M1). Asking cost one extra message.
**Reuse:** wherever the product routes private data, make it ask instead of guess, and test the two-of-everything case (two plans, two groups, two people with one name).

## 11. Mocks can't see the side channels; one live run found what a day of mock tests missed
The first independent run against the live backend (late on 2026-11-28) found a HIGH leak no mock test could: every private save rewrote the plan row the group page subscribes to, so anyone holding the group link received an empty update frame at the moment someone answered, and could count and time answers (`docs/DECISIONS.md`, "Live review H1"; `docs/PRIVACY.md` row 13e). The mock backend runs the same functions but doesn't model what a live subscription sends. The fix moved per-save state into a row the group page never reads, with a test that the plan row is byte-for-byte unchanged after a save.
**Reuse:** for any real-time product, test what each viewer's connection *receives*, not only what each query *returns*. Get one live run as early as there's a backend, even a scrappy one.

## What it cost
Counted from this repo on 2026-11-28 evening; no money or token figures are invented here.
- **Hackathon build:** one afternoon (2 to 6 PM, 2026-11-19), four people, 23 commits: five bot prompts, three Python scripts (about 160 lines), an iMessage bridge never tested with real sends (about 400 lines), a demo page.
- **Finishing it:** about one day of unattended agent sessions (from about 04:00 to 19:00 PST on 2026-11-28, several in parallel at the end), about 155 commits on `finish`, about 9,000 lines of TypeScript of which about 3,400 are tests, and 35 written reviews in `docs/reviews/` (psychologist, security, QA, consistency, deck critic, live). The ratio is the lesson: the demo was about 5% of the work.
- **Owner's time:** a few messages, plus the steps only he can do (`docs/DECISIONS.md`, "Needs Ryan"): make the Convex project and its deploy key, a domain, and a first live test with real friends.
- **Money to run:** $0 for the web link (free hosting tiers, no model in the core). The group-chat agent's relay line is an estimate of about $100 a month, unconfirmed (`docs/IMESSAGE-COSTS.md`). Agent usage for building it is not measured in this repo.
- **What it bought:** the rules moved from prose to tested code (the hackathon enforced several of them only by prompt, `docs/AUDIT.md` section on rules), and the product needs no account, no app and no paid subscription.

## What broke along the way
- **A real leak, found late:** the update-frame timing leak above (H1). Also the smaller ones every review found (lesson 3), each fixed with a test.
- **The live system was out of reach for most of the day:** the cloud session's network refused the backend and the site's domain, so "is it live?" stayed an honest "deployed, unverified" in every public text until an independent run (`docs/DECISIONS.md`). Plan for the build environment to be unable to see production.
- **Deploys under parallel sessions:** two Pages runs failed at GitHub's deploy step with the artifact uploaded (runs 113 and 114), and with many sessions pushing, cancel-in-progress threw away deploys; the fix (queue, don't cancel) had to come from the owner's own session, because the agents' tokens may not edit workflows. Pushes raced too ("cannot lock ref"): pull, rebase, retry.
- **Shared build output:** two processes building `site/` at once clobbered each other (one built without the `/defuse` base path, the other's browser test got 404s). Build into your own folder when sessions share a checkout.
- **Regressions from fixes:** a day of fixes broke the sample page when browser storage is blocked, and left delete missing on some cards; a review of the whole day's diff caught both (`docs/reviews/REGRESSION-REVIEW.md`). One browser-test run failed right after a server restart and never reproduced.
- **Words drifted from the screen:** demo scripts and docs quoted captions and buttons that had since changed (`docs/reviews/CONSISTENCY*.md`; the launch fact-check on the last evening found four more). Quote on-screen text from the code, and re-check before every recording.

## Process notes for the next project
- Psychologist research before the spec, an audit of the spec, a review of every screen's words; an adversarial security review by a fresh agent; a tired-judge critic on the deck; a docs-vs-code consistency pass. Each found something the others didn't.
- Several sessions in one repo work if each owns paths (`docs/lanes/`), commits small, and rebases before every push.
- Held-out test sets written by an agent that can't see the code give the only honest accuracy number; the tuned number is not a forecast.
- Small commits, pushed often, with a decisions log (`docs/DECISIONS.md`) so every call made without the owner is reversible.
