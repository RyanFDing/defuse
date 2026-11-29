# Launch kit consistency review (2026-11-28 evening)

Checked: deck, DEMO, QA, walkthrough, LESSONS vs `web/src/`, `src/agent/words.ts`, `docs/AUDIT.md`, `docs/PRIVACY.md`, `docs/SPEC-WEB.md` s8. Tests run now: 269 passed + 1 expected fail (270). Venues: 38. Red team totals (669 / 352; 65-86%; newest five 70/71/79/80/84; 0-5 false alarms) match AUDIT. Timings in DEMO A match the BEATS array (sum 90). Quiet hours 10 PM to 8 AM, 7 days, 2-change rule, 10 min then next full hour, 30 days all match. All QA answers are two sentences. All LESSONS paths exist. All on-screen strings found verbatim except the rows below. No competitor named. Rate limits are not cited in any of the five files.

| file:line | current text | what the repo says (source) | exact fix |
|---|---|---|---|
| launch/deck/index.html:171 | `<b>246</b><span>automated tests pass</span>` | `npx vitest run`: "Tests 269 passed \| 1 expected fail (270)" | Change 246 to 269 |
| launch/deck/index.html:164 (NOTES 8) | "Tests: 246 pass (plus one expected failure ...)" | same: 269 pass + 1 expected fail | Change "246" to "269" |
| launch/deck/index.html:108 (slide 4) | "Gardner Stacks study rooms" (twice, lines 108 and 109) | `data/venues.json` and the sample page show "Gardner (Main) Stacks group study rooms" (`launch/walkthrough/img/05-after.jpg`) | Replace both with "Gardner (Main) Stacks group study rooms" |
| launch/deck/index.html:185 (NOTES 9) | checkbox quoted as "...for 30 days, so I don't retype them. Not my times." | `web/src/MemberForm.tsx:168` continues "Anyone holding this phone could see them." | Append " Anyone holding this phone could see them." inside the quote |
| docs/LESSONS.md:52 | "about 155 commits on `finish`" | `git rev-list --count finish` = 222, of which 23 are the hackathon, so about 199 since 2026-11-28 03:42 | "about 200 commits on `finish`" |
| docs/LESSONS.md:52 | "about 9,000 lines of TypeScript of which about 3,400 are tests" | `src`+`web/src`+`convex` = 5,799 lines; `test/*.ts` = 3,894 lines (about 9,700 total) | "about 9,700 lines of TypeScript, of which about 3,900 are tests" |
| docs/LESSONS.md:52 | "35 written reviews in `docs/reviews/`" | `ls docs/reviews/*.md` = 42 | "42 written reviews" |
| README.md:10 (outside the five files; LESSONS:34 and DEMO:9 cite the "status block") | "tested on a mock backend (140 tests ...), ... not yet end to end on the live site" | Deck/DEMO/QA/walkthrough/LESSONS say one independent reviewer ran the flow end to end on the live backend; tests are 269 | Replace with the status line used elsewhere: backend deployed, one independent reviewer ran the web flow on it end to end, no real group has used it yet; "269 tests" |

Judgment items (not mismatches, your call): deck slide 10 and LESSONS:30,53,60 name vendors/products (Apple ID, GitHub Pages, Convex, GitHub); none is a competitor. The "54 checks" on deck slide 8 matches README and SUMMARY but I did not re-run `npm run e2e` (needs a browser).
