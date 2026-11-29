# Final fresh-eyes review

2026-11-28, about 16:00 PST, branch `finish` at `f2cd8d6`. Read-only review; nothing else changed or committed.

**What I checked:** PRO-BAR Part 1, README, SUMMARY, the deck (all 11 slides at 1280x800 and 390x844), PRIVACY and DECISIONS. I rebuilt the local site (`BASE_PATH=/defuse npm run build:site`), because the served copy was older and still said "105" tests on the deck. Then I used it at both sizes as an organiser (4 people, 3 answers, show, vote, lock), as a member (all four questions, saved, voted, final card), as someone who never answered and opened the plan after the lock, on `#/sample` (every tab and "Skip ahead") and on `#/sim` (the full replay plus all four private threads), and on About.

**Checks:** `npm test` passes 107 of 107, and `npm run e2e` passes 53 checks. Neither browser walk logged a console error, and nothing scrolled sideways at 390 px. The test numbers in README, SUMMARY and the deck agree.

**What I did not check:** the live site and the backend can't be reached from this session, so the link preview, the share link and the multi-phone flow are judged from the code only.

Anything DECISIONS lists as accepted is left out. That covers the share link's unfamiliar domain, price tiers in groups of 4 or more, the 3-of-4 "Show anyway" warning, the chat platform's name in the README and deck, and the live end-to-end check still waiting on Ryan.

---

## BLOCKER

### 1. The "private" verdict and the competitor research are in the public repo
- **Where:**
  - `launch/VERDICT.md`: line 1 is "**Verdict: no.** The finished product … probably would not have won". Line 13 names the sponsor's parent company, an event-listing site and a code-editor product. Line 35 names an event-invite app and a phone maker.
  - `docs/PSYCH-RESEARCH.md`: lines 17, 20, 25, 29 and 36 name three scheduling and invite products.
  - Both files are tracked and pushed to `origin/finish`. `docs/SUMMARY.md:12` calls it "a private `VERDICT.md`".
- **Why:** HANDOFF rule 9 bans naming another project or competitor in anything the public sees, and the repo is public. A judge gets there in two clicks: About → "docs/PRIVACY.md", which opens the `finish` branch, then the file list. Worse, the first line they would read is the team's own "Verdict: no".
- **Smallest fix (under 10 min):**
  - Stop tracking `launch/VERDICT.md` but keep it on disk: run `git rm --cached launch/VERDICT.md` and add `launch/VERDICT.md` to `.gitignore`.
  - In `docs/PSYCH-RESEARCH.md`, replace each product name with a description: "an event-invite app", "a free when-are-you-free grid", "a scheduling-poll site".
  - In `docs/SUMMARY.md:12`, change "and a private `VERDICT.md`" to "and a `VERDICT.md` kept out of the public repo".
  - Both files stay in git history. Whether to rewrite history is Ryan's call; say so in "Needs Ryan".

## MAJOR

### 2. The deck's first slide still says "Keep the awkward part private."
- **Where:**
  - `launch/deck/index.html:65`: `Keep the awkward part private.`
  - `web/src/main.tsx:46`: the home page's tab title is set to "Defuse: plan the meetup, keep the awkward part private". This overwrites the correct `<title>` in `web/index.html`.
- **Why:**
  - DECISIONS (second PRO-BAR psych review) says the headline became "Keep the awkward part out of the group chat" because "private" overpromised: the operator can read answers.
  - The site, README and link-preview image all use the new line. The deck's opening slide, the first thing a judge sees, contradicts them and brings back the claim the team withdrew.
- **Smallest fix (2 min):**
  - In `launch/deck/index.html:65`, use `<h2><span class="k">Plan the meetup.</span><br>Keep the awkward part out of the group chat.</h2>`.
  - In `web/src/main.tsx:46`, set the home title to `"Defuse: plan the meetup, keep the awkward part out of the group chat"`.

### 3. The organiser is told about themselves in the third person
- **Where:**
  - Screen: the organiser has shown the places but not answered yet.
  - Card: "Now add your own".
  - Text: "These places are already up. Yours count the next time **Sam** updates them." (here Sam is the organiser reading it).
  - Code: `web/src/Plan.tsx:272-274`; the notice ignores `p.isOrganiser`.
- **Why:** This is the normal path: organisers usually show the places before adding their own answers. It is the clearest "nobody read this screen" moment in the organiser flow, at both sizes.
- **Smallest fix (3 min):**
  ```tsx
  {view.status === "voting" && (
    <Notice tone="warn">{p.isOrganiser ? "These places are already up. Yours count the next time you update them. For an allergy, tell the group directly." : `These places are already up. Yours count the next time ${org} updates them. For an allergy, tell the group directly.`}</Notice>
  )}
  ```

### 4. README and PRIVACY quote site text that no longer exists
- **Where and the replacement text:**
  - **The group's notice after an update.**
    - `README.md:47` says `The group sees "The places changed. Votes start again."`.
    - `docs/PRIVACY.md:25` (row 3) says `The group's notice is always "The places changed. Votes start again."`.
    - `docs/SPEC-WEB.md:113` has the same quote.
    - The site says "The places changed. Please vote on the new list." (`web/src/Plan.tsx:585`).
    - In all three, replace the quote with `"The places changed. Please vote on the new list."`.
  - **What a late answerer is told.**
    - `docs/PRIVACY.md:25` says a late answerer is told "that updates wait for two changes". No member-facing text says that.
    - Replace "and that updates wait for two changes" with "and that theirs count the next time the organiser updates them".
  - **The "Remember" checkbox.**
    - `README.md:44` and `:58`, and `docs/PRIVACY.md:13` and `:40`, quote a checkbox labelled "Remember these on this phone".
    - The checkbox actually reads "Remember my budget, food and distance on this phone for 30 days…" (`web/src/MemberForm.tsx:167`).
    - Replace the quote with `"Remember my budget, food and distance on this phone"`.
  - **The allergy line.**
    - `docs/PRIVACY.md:35` (row 10) quotes the form as "We can only filter what you tell us. For a serious allergy, also tell the group or the place."
    - The form says (`MemberForm.tsx:151`) "Defuse can only filter what you tell it. For a serious allergy, also tell the group or the place."
    - Use the form's wording.
- **Why:** PRIVACY says "nothing here is stronger than the code". A reviewer who checks one quote against the site finds it wrong, and then trusts the rest of the threat model less.
- **Fix time:** about 10 minutes, all text replacements.

### 5. Deck slide 4 says one late answer changes the list, which the product prevents
- **Where:** `launch/deck/index.html:105-106`.
  - The heading reads "A late answer swaps a place." The body says "Two people changed their answers privately."
- **Why:**
  - The heading contradicts its own body. Worse, it describes exactly the case the two-change rule exists to prevent: one person's answer visibly moving the list.
  - A sharp judge will ask "so everyone knows the late person did it?"
- **Smallest fix (1 min):** in `:105`, use `<h2>Two late answers swap a place.<br><span class="k">Nothing says why.</span></h2>`.

## MINOR

### 6. The link preview still invites people to answer after the plan is locked
- **Where:**
  - After the lock, the organiser copies "Friday dinner is set: … add it to your calendar → {link}". The link is the backend's `/p/` page.
  - That page always describes the plan as "Add your free times and anything to plan around. Takes about a minute." (`src/core/preview.ts:19`).
  - `svc.preview` (`src/core/service.ts:183-185`) doesn't return the plan's status.
- **Why:** The chat's link card says the opposite of the message above it.
- **Smallest fix (10 min):**
  - In `service.ts:185`, return `{ title: p.settings.title, days: p.settings.days, final: p.status === "final" }`, and add `final?: boolean` to its return type and to `PreviewPlan`.
  - In `preview.ts:19`, use `description: p.final ? "The plan is set. Open it for the place, time and calendar file." : "Add your free times and anything to plan around. Takes about a minute."`.

### 7. The top of the README's second screenshot and the deck's first phone is cut off
- **Where:**
  - Images: `docs/screens/phone-04-member-form.png` and `launch/deck/img/phone-04-member-form.png`. The "defuse." wordmark and "Privacy" link are sliced in half along the top edge.
  - Used in: the README hero, image 2, and deck slide 3, phone 1.
  - Cause: `scripts/screens.mjs:28` takes the shot right after the focus has scrolled the page, without `scrollTo(0, 0)` (the shot on line 30 has it).
- **Why:** A half-cut header in the hero images looks like a careless screen grab.
- **Smallest fix (10 min):**
  - In `scripts/screens.mjs:28`, insert `await page.evaluate(() => scrollTo(0, 0));` before `await snap("04-member-form")`. Do the same before `snap("04b-member-food")` on line 29.
  - Re-run the screens script and copy the phone-04 images into `launch/deck/img/`.

### 8. The Start screen says "Free. No account. Gone…" twice, one line above the other
- **Where:**
  - `web/src/Create.tsx:113`: "Free. No account. Gone 7 days after it's made."
  - Right below it, the site footer: "Free. No account. Gone after 7 days. Near UC Berkeley campus only, for now."
  - Visible at both sizes.
- **Why:** The same line twice in a row looks unfinished.
- **Smallest fix (1 min):** delete `Create.tsx:113`. The footer and the day hint already say it.

### 9. In the sample, Alex's spending answer matches no chip
- **Where:**
  - `#/sample` → A private view → Alex. The card says "Up to $20".
  - Tapping Edit and then Next shows the money step with no chip selected, yet the button reads "Next".
  - Source: `web/src/sample.ts:10` and `:37` set `budget: 20`, and the form only offers Free, $10, $15, $25 and Any price.
- **Why:** Opening a sample person's answers is the obvious thing a judge clicks, and here the form looks broken.
- **Smallest fix (2 min):**
  - In `sample.ts:10`, use `says: "Up to $25. Not sushi. Free 5 to 10 PM."`.
  - In `sample.ts:37`, use `budget: 25`.
  - The places don't change, because Blake's $10 is still the lowest cap.

### 10. The landing page's example card breaks the product's own price rule
- **Where:** `web/src/Landing.tsx:4`.
  - The example group is "4 people", but the café shows "Café · 2 min walk" with no tier.
  - README:49 says groups of 4 or more always see $ and $$ tiers, and the sample one click away shows "Café · $ · 2 min walk".
- **Why:** A small inconsistency between the landing page and the sample it links to.
- **Smallest fix (1 min):** in `Landing.tsx:4`, set `meta: "Café · $ · 2 min walk"`.

### 11. The plan header implies every day between the first and the last
- **Where:**
  - `src/core/preview.ts:10-14`, `dayRange`, used for the plan header (`Plan.tsx:62`) and for the chat preview title.
  - Picking Today and Thu shows "Sat, Nov 28 – Thu, Dec 3 · near campus", although only two days are offered.
- **Why:**
  - Members read it as "any day this week" and wonder why the time grid shows only two days.
  - In the chat preview it is a small false claim.
- **Smallest fix (3 min):** in `preview.ts:13`, use `return d.map(dayLabel).join(" or ");`. Three days at most, so it stays short, and "or" is honest about candidate days.

### 12. After the lock, a member's card still says they can change their answers
- **Where:**
  - Screen: member, plan locked. The card reads "Your answers are saved / The group can't see them. You can see or change them from this phone or your private link."
  - Edit is hidden once the plan is locked (`web/src/Plan.tsx:243` and `:247`).
- **Why:** It promises something the screen no longer offers.
- **Smallest fix (2 min):** in `Plan.tsx:243`, use `<p class="small">{view.status === "final" ? "The group can't see them. They delete themselves with the plan, or you can delete them now." : "The group can't see them. You can see or change them from this phone or your private link."}</p>`.

---

**Fine as it stands:**
- The member's first screen and every question step.
- The money step's skip line, and the allergy line.
- The About "Who can see your answers" table, which honestly says whoever runs Defuse can read answers.
- The organiser-only vote counts, and the lock confirm with "Wait for votes" first.
- The sample's before and after lists, which still match deck slide 4 after the five venues added in `f2cd8d6`.
- The simulator's "not connected" banner and its private-thread wording.

No "safe", "anonymous" or "nobody sees" claims turned up in the site, the deck or the README.
