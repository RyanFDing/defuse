# PRO-BAR: make Defuse read as a real product

Added 2026-11-28 by Ryan's local session. Everything here is a decision unless marked **OPEN**. All hard rules in `HANDOFF.md` still apply, including rule 9 (no other product is named in anything public, which is why references below are described and not named) and the Defuse rules.

## Ryan's instruction, word for word

> "ok try to make it better and more professional though, like an actual product not some vibecoded crap. like use reverse engineer anything skill on multiple top products (just look up top products and draw from them, or take it from a tier list ranking on x reddit any user based opinions to get some good refernces) and take features, like gui, inspiration, etc."

## How this was made, and how far to trust it

- His local session ran the reverse-engineering tool on the live site (captured about 05:00 to 05:30 PST on 2026-11-28, before the backend went live, so **recheck each row against the current build first**) and on the public, signed-out pages of well-rated invite, scheduling-poll, group-plans and bill-splitting products.
- Limits: the private-answer form and the real organiser view were not seen (those rows come from the app's own text); no reference's logged-in product was seen; user-opinion evidence is store ratings and review sites, and for scheduling polls only vendor blogs.
- Then Ryan's product psychologist audited the plan. **Part 1 is the result of that audit and wins wherever it disagrees with Part 2.**
- Take patterns and quality bars, never another product's assets, wording or look.

## Part 1: what to build, in this order

The person to build for: a sophomore in a group chat with three floormates, about $40 left until Friday, half paying attention in a lecture. Someone pastes a link. She fears two things: that the plan lands at $25 a head, and that saying so marks her as the broke one.

### Order

1. **A link opens on a friend's phone** (gap 1). The backend is live now; prove the real flow end to end and remove the "no server" wording.
2. **Fix the words that are false or that point at someone** (B1, B2 below, and gap 8).
3. **A link preview for each plan** with the corrected copy (gap 2, M5), and a ready-made message that is copied along with the link.
4. **The screen a member lands on, and private answers as sentences** (gap 6 with M3). This is the trust moment.
5. **One caption instead of the hedge pills**, prices shown the way M2 says (gap 9).
6. **Start as an editable preview**, day chips limited to 6 days (gap 5, M4).
7. **The sample card on the landing page**, no avatars (gaps 3 and 4, M1).
8. **"Plan the next one"** (the reason to come back).
9. **A "Who sees what" table** on the About page (gap 14).
10. Vote progress for the organiser only (gap 7). Then tabs, loaders, gutters, tokens and the simulator (gaps 10 to 13). Motion last, without the vanishing-card animation.

### Fixes to the plan (these override Part 2)

**B1. The preview must not say "Nobody sees your answers."** It is false: the About page says the site's operator can read answers and nothing is encrypted. The first sentence a member reads cannot be a promise the product breaks. Use "Your answers stay private from the group." everywhere that claim appears. Test: a string check that the false sentence appears nowhere in the build.

**B2. Nobody may be able to see what was left out, or when.** Three things together let a group watch a place disappear right after one person says "done" in the chat, which breaks "excluded things are invisible":
- No exit animation on removed places. Swap the list in place.
- The notice reads "The places changed, so votes were reset. Please vote again." If nobody had voted, "The places changed." It never names who changed them.
- After a late answer, re-publish the list at a fixed time, not the moment the answer arrives. The same for the group-chat agent's "Options updated." (`IMESSAGE.md` I2 step 6).
- Rewrite the sample so it does not narrate whose answer changed the list.
- Test: a late low-budget answer changes the list; the group-visible output contains no name, no reason, and its timing is independent of when the answer arrived.

**M1. No avatar circles on the landing card.** In real use circles read as "who has answered". Use the text "4 people".

**M2. Price bands must not reveal the pooled cap.** If every card says "under $10" and the chips are $10/$15/$20/$30, a group of three can work out the cap. In groups of 3 or fewer show no price band at all; use the caption "Every place here fits everyone's answers." In groups of 4 or more show the venue's own range ("Mains about $9–13"), never a chip value. Add a test for both sizes.

**M3. The money step must have an honest answer for someone who can spend nothing.** Chips: "I'd rather keep it to [Free] [Under $10] [Under $15] [Under $25] [Any price]". The skip line: "Skip means any price is fine for you. Nobody sees what you pick." Ask free times first, so the money step does not stand out.

**M4. A plan cannot be deleted before it happens.** Plans delete 7 days after they are made, so the day picker offers only the next 6 days. Keep "Gone 7 days after it's made."

**M5. The preview must not read as "the organiser wants your budget".** `og:title` "{title} · {day range}", `og:description` "Add your free times and anything to plan around. Takes about a minute." No organiser name, no "answer privately" as the headline.

**Minor.** Vote counts ("2 of 4 voted", "Picked by vote · 3 of 4") point at whoever stayed quiet: show vote progress to the organiser only, and on the final card in groups of 4 or fewer write "Picked by the group's vote." The lock check reads "1 of 4 has voted so far. Lock this place now?" with [Wait for votes] as the default and [Lock it] beside it.

### What the plan was missing (build these)

- **The organiser's fear of looking odd.** The copy button copies a message, not a bare link: "made a quick plan for {title}, add your times + anything to plan around (only you see your answers), takes a min → {link}".
- **The first 5 seconds after a member taps the link.** No landing page, no banner. Title, then "{day range} · near campus", one line "Tell Defuse your times and anything to plan around. The group only sees places that fit everyone.", and the button [Add mine (about a minute)].
- **The person who never answers.** Their limits do not count, so the plan can price them out in public. On their device only, above the list: "You haven't added yours. You still can." Never a count shown to the group.
- **A reason to come back.** On the final card, [Plan the next one] reuses the title and group size and offers "Use my answers from last time", stored on the device only.

### Feature shortlist, decided

| Feature (Part 2 shortlist) | Decision |
|---|---|
| 1. Link preview for each plan | Now, with the corrected copy |
| 2. Start as an editable preview | Now, with 6 days |
| 3. Sentence answers | Now, with the M3 chips |
| 4. Landing sample | Now, static, no avatars |
| 5. Vote progress and "Picked by vote" | Later, organiser only |
| 6. Use-case pages | Not until real groups use it |

Run your own psychologist review on each screen you change (`HANDOFF.md` rule 11); this audit judged the plan, not your implementation.

### Note on gap 2 in Part 2

The site is on GitHub Pages: there are no rewrites and no server rendering. A path such as `/defuse/p/<key>` needs a real file or it returns 404 through `404.html`, and a per-plan preview needs HTML that exists when the chat app fetches it. The Convex backend can serve HTTP, so one way is a Convex HTTP action at a short URL that returns the preview tags for that plan and then sends the browser to the site; decide the smallest thing that gives each plan its own title in a chat preview, record it in `docs/DECISIONS.md`, and check with `curl` what a preview fetcher actually receives. Member and organiser secrets stay in the fragment either way.

---

## Part 2: the teardown report (reference; Part 1 wins where they disagree)

File names like `defuse-390x2000-….png` refer to captures on Ryan's Mac that are not in this repo. Each row is written to be actionable without them.

### Verdict
1. The live site says first that it doesn't work. The home banner reads "Sample mode. This copy has no server yet… can't be opened on another phone." For a product whose whole job is a link sent to a group chat, that reads as unfinished before any styling does.
2. Every shared link looks the same in iMessage. The routes are hash routes (`#/g/…`), so the link preview can only show the static "Defuse: answer privately". There is no plan name, no organiser and no image.
3. There is no design system and no product picture. The page uses 15 font sizes (13.9–38.4px, mostly fractional rem), weights 600/650/700/800, off-grid spacing (3/6/9/10/14/18/22px), no motion at all, and a text-only landing page.
4. **Change 1:** turn the server on, path-route the group link and give each plan its own link preview.
5. **Change 2:** put the working sample on the landing page and rebuild Start as an editable preview with a sticky action bar. **Change 3:** ship the tokens below, plus motion for the moment the list of places shrinks and the moment the plan is locked.

### Gap list (most important first)

| # | Defuse now (evidence) | Best reference | Exact change |
|---|---|---|---|
| 1 | Banner on home: "no server yet… can't be opened on another phone"; the organiser card says "this link only works in this browser" (`defuse-390x2000-6dc07758-01-home.png`, `…c57407db-07-organiser.png`) | Well-rated invite and scheduling-poll products: a shared link opens on any phone | Deploy the server-backed build (the bundle already contains "This copy stores plans on Convex"). Remove the sample banner from `/` and `#/new`. Keep a sample label only inside the sample page. |
| 2 | Hash routes, no `og:image`; `/defuse/about` and `/new` return 404 (curl) | a well-rated invite app: the invite itself is the product people pass around (inferred; no event page captured) | Public group key in the path: `/defuse/p/<groupKey>`. Member and organiser secrets stay in the fragment (`#m=…`, `#o=…`) so servers never log them. The server renders `og:title` "{organiser} started a plan: {title}", `og:description` "Answer privately in about a minute. Nobody sees your answers." and a 1200×630 card (title, date chips, "Answer privately"). Add rewrites so every `/defuse/*` path returns 200. |
| 3 | Landing is text only; 336px empty on each side at 1280px (`…e459d8cb-01-home.png`) | an open-source scheduling poll: an interactive product frame in the hero ("Go ahead, try voting!"); a well-rated invite app: a group chat in the hero | Phone: H1, one line, then a static "Places that work for everyone" card (2 places, Vote buttons, 3 avatar circles with no names next to answers), then the buttons. ≥960px: two columns, copy at 440px max and the live sample card at 400px. The card is real components fed sample data. |
| 4 | "Start a plan" is 100% wide (52px) while "See a sample" is auto-width (~139px). The same sentence ("Near UC Berkeley campus only…") appears twice (`…01-home.png`) | Well-rated invite and scheduling-poll products: one filled button and one outlined button of equal width | Both buttons full width, 48px tall, stacked with an 8px gap: filled "Start a plan", outlined "See how it works". Delete the duplicate line under the buttons and keep it in the footer. |
| 5 | `#/new` is a plain form. The defaults are hidden in a 3-line green link "Change days and times (Sat, Nov 28, Sun, Nov 29, Mon, Nov 30, 10:00 AM–10:00 PM, 2 h)" (`…09-new.png`) | A well-rated invite app's create screen opens on the invite itself, with no account; an open-source scheduling poll has "+ Add …" chips, duration chips and a sticky "No times selected · Create poll" bar  | The top of the screen is the card friends will receive (title field inline, "from {name}"). Below it: day chips for the next 14 days (today ringed, month label where the month changes), length chips (1h · 2h · 3h), and a "+ Add a time window" chip. Under the days add "Not sure when? Everyone marks free times →". A sticky bottom bar shows "Sun, Mon · 2 h · 4 people" and a [Make the link] button. |
| 6 | Private answers (inferred from bundle strings: "How much would you like to spend? Per person. Skip = no limit…") are a stacked form | a bill-splitting app sign-up, which reads as a sentence: "Hi there! My name is [ ]"  | One question per step, written as a sentence with chips: "I'd rather spend up to [$10][$15][$20][$30][No limit]". "I can't eat [peanuts][dairy][gluten]…[+ other]". "I'm free [hour chips]". Each step has a "Skip" text button and a progress dot row. Never use the word "cheap". |
| 7 | Organiser sees "4 of 4 answered" but no vote count. "Lock this place…" is offered at 0–1 votes, and the final card doesn't say how the place was chosen (`…c57407db-07`, `-10-lock`, `-12-final`) | an open-source scheduling poll: the best option shows at a glance | Show "2 of 4 voted" above the list. Locking with fewer than half the votes asks "Only 1 of 4 has voted. Lock anyway?". The final card gets a caption "Picked by vote · 3 of 4". |
| 8 | "Alex updated the places. Please vote again." appears when nobody had voted (`…03-updated.png`) | — (correctness) | Show the message only if at least one vote existed. Otherwise show "Places updated." |
| 9 | Each place card carries 3 hedge pills plus a footnote: 12 "estimate" pills for 4 cards. Price shows as a bare "$" (`…6dc07758-03-sample-settled.png`) | an open-source scheduling poll: one state line per row | Put one caption at the top of the list: "Prices, walk times and hours are estimates. Check before you go." Card = name (17/24 600), one meta line "Café · under $10 · 2 min walk · Map", Vote button and count. Drop the pills. Show the price as a range ("under $10"), never as "$". |
| 10 | The sample tab strip is clipped at 390px ("Blake, p") and at 944px ("Alex") with no affordance (`…03-updated.png`) | — | Two levels: a segmented control [Group view] [A private view], then person chips. A 24px fade mask on the overflowing edge. ≥960px: group view and the selected private view side by side, like the simulator already does at ≥860px. |
| 11 | A local sample shows full-page loaders ("Opening the plan…" with the page empty, `…6dc07758-07-tab-organiser.png`) | — | In sample mode, render synchronously. Elsewhere, show a skeleton only after 300ms and keep the previous content visible. |
| 12 | Text buttons sit 5px right of the 16px gutter (`.btn.quiet{padding-left:4px}` + 1px border) | — | `.btn.quiet{padding-inline:0;border:0}`. Text buttons align to the gutter. |
| 13 | Simulator: "Play" stays disabled at opacity .55; votes arrive as bare "1" bubbles; the raw URL breaks mid-token; the chat is a 440px scroll box; `#2a7cf6` is hard-coded (`…d726d8fc-05-skipped.png`) | — | After play, the button becomes "Replay". Votes render as reaction chips on Defuse's option bubbles ("👍 3"). The plan link renders as a link-preview card (title, date, "Open the plan") with no visible URL. Chat height `min(60vh,560px)`. Add a `--chat-mine` token. |
| 14 | Privacy page is one card over 2,000px of prose (`…08-about.png`) | an open-source scheduling poll retention line; a phone maker's help page puts privacy in its second sentence | Start with a 4×3 table "Who sees what" (You / The group / The organiser / Whoever runs this copy × answers / places / votes), then "Deleted after 7 days", then the existing prose under h2s. Put the "operator can read answers" line in the table with the fix next to it: "Don't put anything in a note you wouldn't want a stranger to read." |
| 15 | No motion; the list goes from 4 to 2 places with a snap (`…03-updated.png`) | a well-rated invite app motion tokens (interaction .1s, default .3s, confirmation .6s with an overshoot curve) | Removed cards fade and collapse over 250ms (FLIP); "Your vote" fills in 150ms; "Plan locked" scales 0.96→1 over 500ms `cubic-bezier(.34,1.56,.64,1)`. Under reduced motion, a 150ms crossfade only. |

### Design tokens (keeps the system font stack, the colours #f7f5f0 / #2f6f5e, and dark mode)
- **Type (px, line-height, weight):** display 34/40 700 −0.02em (≥960px: 44/48); title 24/30 700 −0.01em; heading 19/24 600; body 17/24 400; body-strong 17/24 600; label 15/20 600 in sentence case (replaces the uppercase tracked eyebrows); caption 13/18 500 muted. The wordmark alone keeps 800. Retire 13.9, 14.45, 15.3, 16.15, 17.85, 18.7, 19.2, 22.1, 23.8, 25.5, 25.6, 32, 38.4 and weight 650.
- **Spacing:** 4 · 8 · 12 · 16 · 24 · 32 · 48. Card padding 16 on phone, 24 at ≥720px. Gap between cards 12; between sections 32. Retire 3, 6, 9, 10, 14, 18, 22, 28.
- **Radii:** 8 (tags) · 12 (buttons, inputs, place cards) · 16 (cards) · 999 (chips, tabs). Retire 10, 14, 18, 22.
- **Colour:** keep every current token. Rename `--chip` to `--surface-2`. Add `--chat-mine` (light #2f6f5e, text white; dark #6cc3a8). Retire the literal `#2a7cf6`.
- **Shadow:** low `0 1px 2px rgb(29 31 35/.06), 0 2px 8px rgb(29 31 35/.04)`; raised `0 8px 24px rgb(29 31 35/.10)` for the sticky bar and dialogs.
- **Motion:** press 100ms; fades 150ms; layout 250ms `cubic-bezier(.23,1,.32,1)`; confirmation 500ms `cubic-bezier(.34,1.56,.64,1)`, used only for "Plan locked".
- **Layout:** below 720px, one column 16px gutter. 720–959px, one column, max 640px. ≥960px, two columns (landing and sample), max 1040px.

### Feature shortlist (max 6)

| # | Feature | Evidence | Size |
|---|---|---|---|
| 1 | Per-plan link preview card | a well-rated invite app: Play ~4.9/~10k; "guests way more likely to see the invite than getting lost in an email inbox" | M |
| 2 | Start screen as an editable preview with a sticky summary bar | A well-rated invite app's create screen needs no account; an open-source scheduling poll sticky bar | M |
| 3 | Private answers as sentences with neutral money chips | a bill-splitting app mission: reduce "awkwardness money creates"; "payment-app math" quote | S |
| 4 | Interactive sample on the landing page | an open-source scheduling poll "Go ahead, try voting!" (weak evidence) | S |
| 5 | Vote progress and "Picked by vote · 3 of 4" | a well-rated invite app review: hosts want to know "which date/time works best" | S |
| 6 | Three use-case pages (Study group, Club social, Floor dinner) with the sample pre-filled | a group-plans app use-case pages; Play 4.7/13,337 | S |

**Do not build:** a visible guest or answer list (a well-rated invite app critics say it pressures RSVPs; for Defuse it would expose who answered), a grid-style heat map with names, phone-number or account sign-in, forced invites before use (a group-plans app's top complaint), live user counters, cookie banners, a party-poster theme gallery or a dark party look.

### Screen-by-screen notes
1. **Landing:** gap #3 and #4. No sample banner. Footer: "Free. No account. Gone after 7 days." (a bill-splitting app's "Free for…" line pattern).
2. **Start (`#/new`):** gap #5. The two-person warning stays, shown as a caption under the stepper when size = 2.
3. **Group view:** the plan header (organiser label 15/20, title 24/30, meta 13/18), the vote progress line, then the place list (#9). An empty list keeps the existing honest copy, plus a button "Add a place you know".
4. **Private answers:** gap #6. Confirmation card: "Saved. Only you can see these." and the [Edit] [Delete my answers] buttons. Hide the private link behind "Use on another device →".
5. **Organiser card:** a primary "Copy link for the group chat" button, "3 of 4 answered · 2 of 4 voted", then "Add a place" and "More" as text buttons on the gutter (#12).
6. **Final plan:** a 2px accent border stays. Add the "Picked by vote · 3 of 4" caption. Equal-width [Add to calendar] and [Google Calendar] buttons. Confirmation motion (#15).
7. **Simulator:** gap #13. Show desktop phones side by side as now.
8. **About:** gap #14.
9. **Error and empty states:** keep the "That link doesn't look complete" card (`…e459d8cb-07`). Add one muted illustration slot of 64px.

### Unknowns and limits
- The private-answer form and the real organiser view were not observed (permission refusal). Rows 6 and 4 are inferred from bundle strings.
- a well-rated invite app's event and RSVP page was not captured. The "Poll your guests" click hung REA for 30 minutes and was killed.
- The capture tool has no scroll action, so phone views used 390×2000 tall viewports. Dark mode was not captured.
- Scheduling-poll evidence is vendor blogs only. No privacy-first form product was searched separately; an open-source scheduling poll's "Hide participant names" stands in.
- User-opinion evidence: no Reddit thread came back for any search. a well-rated invite app and a group-plans app have strong app-store ratings; the scheduling-poll tools rest mostly on vendor blogs.
