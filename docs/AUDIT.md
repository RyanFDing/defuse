# Audit of the hackathon build

Written 2026-11-28 from branch `finish` at commit `725b27b`. Everything below was checked by running it or reading the file at the line given.

## What exists

| Piece | File | State |
|---|---|---|
| Five Grok Bot templates | `bots/1-manager.md` … `bots/5-leak-checker.md` | System prompts only. Tested on worked examples during the event, never with a real group. Every person needs a Grok Bot account and all five templates. |
| Pooling | `pool.py` | Works on `example/private/`. `--check` passes. |
| Venue filter | `filter_venues.py` | Works on the pooled output; returns 3 venues. |
| Leak check | `leakcheck.py` | Works on the four example drafts (3 FAIL, 1 PASS as intended). |
| Sample venues | `venues.json` | 9 real places near campus. Prices (`typical_usd`) and hours are unsourced estimates. |
| Demo page | `demo/index.html` | A scripted replay of the pipeline. Not connected to anything. |
| iMessage bridge | `imessage/bridge.py` | `--selftest` passes (fake `chat.db`). Never tested with real sends; needs a Mac. |
| Images | `*.jpg`, `*.png` at the repo root | `README.md` links them under `docs/readme/`, which does not exist, so the README images are broken. (Since fixed: the images were moved to `docs/readme/`.) |

### Runs (as the README describes)

```
$ python3 pool.py example/private/ -o pooled.json --check
CHECK PASS — no names, no non-cap budgets, no per-person fields
{"budget_cap_usd": 12, "exclude": ["meat-only","peanuts","sushi","tree nuts"], "windows": [["18:00","21:00"]], "max_travel_min": 15, "n_members": 3}

$ python3 filter_venues.py pooled.json venues.json
Free Speech Movement Café, Café Milano, Sweetheart Café

$ python3 leakcheck.py example/bad.txt  example/private/   → FAIL: allergy, budget number, name next to a constraint
$ python3 leakcheck.py example/bad2.txt example/private/   → FAIL: count of people with a constraint, diet
$ python3 leakcheck.py example/bad3.txt example/private/   → FAIL: allergy
$ python3 leakcheck.py example/good.txt example/private/   → PASS — 0 of 7 private facts appeared (3 teammates)
$ (cd imessage && python3 bridge.py --selftest)             → SELFTEST PASS
```

## What enforces each Defuse rule today (`SPEC.md` section 6)

| # | Rule | Enforced by | Notes |
|---|---|---|---|
| 1 | Never name a person next to a constraint | **Script, partly** (`leakcheck.py:33-36`) and the Manager prompt (`bots/1-manager.md` rule 5) | Only exact first names from the private files, only in the same sentence as one of 16 fixed words (`leakcheck.py:10-11`). Misses initials, nicknames, `@handles`, and names next to words not on the list ("for B 😉" passes). |
| 2 | Never state a pooled value that points at someone | **Script, partly** (`leakcheck.py:30-32`) | Catches only `$N` or `N dollars/bucks/usd` where N is someone's exact budget. "under twelve bucks" passes. "under 12" passes. A near value ("$11") passes. |
| 3 | Never suggest an excluded thing, not even "maybe not this one" | **Prompt only** (`bots/1-manager.md` rule 5, `bots/3-venue-scout.md` rule 5); `filter_venues.py:29` drops excluded venues silently | The leak check never looks at venue names. "We avoided Imm Thai for reasons" passes. It catches "Skipped Tako Sushi" only because "sushi" is someone's dislike. |
| 4 | No counts per constraint | **Script, partly** (`leakcheck.py:37-38`) | Regex needs a number word + "people/person/of you/members" + one of the 16 words later in the sentence. "Somebody here is allergic so I avoided Thai" passes (no count word, but it still says a limit exists). |
| 5 | Higher-budget people come down silently | **Script** (`pool.py:21,36`: cap = lowest budget) and the Intake prompt | Nothing ever asks anyone to justify. Holds. |
| 6 | With 3 or fewer members, never reveal pooled numbers | **Prompt only** (`bots/1-manager.md` does not even state it; only `SPEC.md`) | No code checks group size. The leak check catches the cap only when it is written as `$12`. `pooled.json` carries `n_members` and the raw cap, and the Manager sees both. |
| 7 | Run the leak check before any group post; any hit → regenerate | **Prompt** for the bots (`bots/1-manager.md` rule 6); **code** in the bridge (`imessage/bridge.py:225-233`, `:243-246`) | In the bots it depends on the model choosing to call the checker. In the bridge it is enforced, but on FAIL it silently drops the task lines and rechecks (`bridge.py:229-232`). |
| 7b | If the leak check cannot run, post nothing | **Nothing** in the bots. In the bridge an exception in `lc.check` would crash the loop, which posts nothing, by accident. |
| 8 | Contacting real people is off by default | Bridge `--dry-run` and allowlist (`bridge.py:147-151`, `config.example.json`) | Bots: not applicable. |

## Gaps, with file and line

**Correctness**

1. `pool.py:28-33` — the shared window is found greedily: for each person it picks the window that best overlaps the *running* window and narrows to it. With two windows per person it can pick a worse branch and return no window when one exists. It also ignores the day (`parse_window` drops "Thu"), so "Thu 18-21" and "Fri 18-21" overlap.
2. `pool.py:25-26` — every diet other than vegetarian/vegan is added to `exclude` as itself. A "halal" diet then excludes venues **tagged** halal, and "gluten-free" excludes venues tagged gluten-free: the opposite of what the person needs.
3. `filter_venues.py:19` — exclusion is a raw substring test on the joined tags: "egg" matches "veggie", "fish" matches "shellfish", "nut" would match "donut". It also strips a trailing "s" from the exclude word only.
4. `filter_venues.py:15-25` — `max_travel_min` is pooled but never used. No venue has a location.
5. `filter_venues.py:30` — the reason is `REASONS[i % 4]`, assigned by rank, not by what is true of the venue.
6. `filter_venues.py:16` — a missing price would crash (`KeyError`); nothing marks a price as unknown.
7. `venues.json` — prices and hours have no source. They must be labelled as estimates (HANDOFF rule 10).
8. `pool.py:11-15` — "after 6" or "6pm-9pm" fail to parse silently; the person's times are then ignored, which widens the window without telling them.

**Privacy**

9. `leakcheck.py` — see rules 1-4 above. Plus: no check for emojis (🥜), synonyms ("nut-free" is caught by luck of the last word, "can't do dairy" is not caught unless "dairy" is someone's listed allergy), or "for obvious reasons" style hints. The red-team numbers for the new check are in "Leak-check red team" below.
10. `pool.py` output — with 2 members the cap is the other person's exact budget whenever it is lower than yours, and everything excluded is the other person's. Nothing tells the user. (Inherent; must be disclosed, see `docs/PRIVACY.md`.)
11. Options change right after one person submits (`bots/1-manager.md` rule 7, `bridge.py:261-267`): "Options updated." posted the moment one person sends limits tells the group who changed them. Nothing delays or batches.
12. Real names: `demo/index.html:283-287` and `imessage/bridge.py:332-341` attach budgets, allergies and diets to the first names of the real team. Even if made up, they read as real people's limits in a public repo (HANDOFF rule 7). Fixed in this branch: renamed to the fictional Alex / Blake / Casey.

**Product**

13. Needs Grok Bot accounts for every person (`README.md` Quick start step 1). No way for a friend to join without signing up.
14. No deletion or expiry anywhere. Private files stay on whoever's computer ran Intake.
15. No vote counting beyond the bridge's in-memory dict (`bridge.py:252-254`); no final plan artifact, no calendar file.

## Leak-check red team

The new check is `src/core/leakcheck.ts`. Every message is checked against the three fictional people in `example/private/` (Alex $25 dislikes sushi; Blake $12 peanuts and tree nuts; Casey $18 vegetarian), the five places the filter removed and the four it showed. Scored by `test/leakcheck.test.ts`; full results, including every miss, in `test/redteam-results.*.json`.

Four sets. The dev set I wrote before tuning. The three held-out sets were each written by a separate agent that was not allowed to read the checker or the earlier sets, each one asked to be harder than the last. The honest number for each held-out set is its **first pass**, before I changed anything because of it.

| Set | Leaky | Clean | First pass: caught | First pass: false alarms | After tuning: caught | After tuning: false alarms |
|---|---|---|---|---|---|---|
| Dev (`test/redteam.ts`) | 45 | 22 | 43 (96%) | 0 | 45 (100%) | 0 |
| Held-out 1 | 42 | 20 | 36 (86%) | 0 | 42 (100%) | 0 |
| Held-out 2 (harder: discreet friends, sloppy bot summaries, Spanish, "after Blake answered") | 48 | 31 | 31 (65%) | 0 | 48 (100%) | 0 |
| Held-out 3 (harder: dish names, JSON fragments, "Note:" lines, who answered late) | 46 | 36 | 31 (67%) | 0 | 46 (100%) | 0 |

For comparison, `leakcheck.py` on the dev set catches 11 of 45.

**What the numbers mean.** On text it has never seen, written by someone trying to slip past it, the check catches about two thirds of leaks, and that number stopped rising between rounds 2 and 3 (65%, then 67%). Each round's fixes take that round to 100%, which says nothing about the next round. False alarms stayed at 0 of 109 clean messages throughout, which also means the check is probably not yet strict enough.

**Misses on first pass, by kind** (all now caught, but the kind will recur):
- Money said without money words: "nothing fancy", "not everyone's loaded", "everyone's ceiling is pretty low", "the cheapest person's number", "stretched thin".
- Dishes instead of ingredients: "no pad see ew", "a california roll vibe", "the pulled pork", "pepperoni slices", "a PB cookie".
- Timing and process: "the list got shorter after Blake answered", "alex was last to answer so options got trimmed", "once the third form came in".
- Other languages: "sin carne", "sin cacahuates, por la alergia de Blake".
- Non-food limits: "since Blake can't walk far", "Casey's only free after 6".

**Lane D3 update (2026-11-28 evening).** Nine more blind sets (798 leaky, `test/redteam-heldout4.json` to `-11.json` and `-13.json`) and a clean-only set (`test/redteam-clean12.json`; 563 clean in all), eight tuning rounds and three independent reviews of the change. First pass on each set nobody had tuned on: 70%, 71%, 79%, 80%, 84%, 79%, 83%, 84% on set 11, and 92% for the finished check on set 13 (never tuned on), with 0 to 6 false alarms per set of 20 to 63 clean messages; on one fixed blind set the number went 68% → 78% → 81% → 83% → 84% across the rounds. It stopped moving at about 4 leaks in 5 on unseen text during tuning; the finished check caught 92% of the last blind set. Full tables, what changed and every remaining miss: `docs/lanes/D3.md`.

**Why this is acceptable for the web product, and not for the bots.** In the web product no person writes to the group. The group page is built only from closed lists: place names and addresses from the venue list, fixed labels ("$ (estimate)", "About 4 min walk"), and the time window. The leak check runs on that text before it is published (`src/core/engine.ts` `computePublish`) as a second line of defence, and the organiser's plan name is checked when the plan is made. The red-team numbers above matter most for the Grok Bot templates and the iMessage bridge, where a model writes free text; there, the check alone is not enough, and `docs/PRIVACY.md` says so.
