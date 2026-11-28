VERDICT: CHANGES (11)

Scope: all requested routes covered, nothing skipped. Audited 2026-11-28 (PST) against the built site served on :4195 (sample mode), Chromium via Playwright at 390x844, light and dark. Scripts are in /tmp/claude-0/a11y/. Source fixes are in /home/user/defuse/web/src. Nothing was edited.

Not tested: a real screen reader (NVDA/VoiceOver). Semantics were read from `locator.ariaSnapshot()` and DOM attributes, so announcement timing is inferred, not heard.

What passes: one h1 per route and sensible h2 order; landmarks (nav, main, contentinfo, `note` banners); `lang="en"`; plan sections are named regions; chips carry `aria-pressed` and hour chips have full labels ("Sun, Nov 29, 6:00 PM to 7:00 PM"); form fields and fieldsets are labelled; the stepper is a labelled group with a live `<output>`; there are no images, so no alt text issues; `:focus-visible` draws a 3px outline (computed `solid 3px` on every stop); no keyboard traps; all text-on-background pairs pass AA except the two in M5; no horizontal scroll at 320, 195 or 390 with scaled text; the spinner honours reduced motion.

## BLOCKER

### B1. "Skip to content" breaks the app (all routes)
- Element: `<a class="skip" href="#main">` in main.tsx.
- Experience: a keyboard or screen-reader user's first Tab stop is the skip link. Pressing Enter changes the hash to `#main`, the router's `parse()` treats it as an unknown route, and the page is replaced by "That link doesn't look complete". The user loses the page they were on.
- Evidence: on `#/`, Tab then Enter gave `hash=#main`, `h1="That link doesn't look complete"`, active element BODY.
- Fix: in main.tsx replace the anchor with a button handler: `onClick={(e)=>{e.preventDefault();document.getElementById("main")?.focus();}}` and give `<main id="main" tabIndex={-1}>`. Alternatively make `parse()` ignore `#main`.

## MAJOR

### M1. Focus is dropped to BODY after every action and route change (all routes)
- Elements: the Start, Save, Edit, Cancel, Delete my answers, Delete, Vote and Play buttons, and every link that changes route. `document.title` is the same on all routes.
- Experience: the focused control is unmounted or disabled, so focus goes to BODY. A keyboard user restarts from the top of the page. A screen-reader user hears nothing about the new screen or the new title. After Save the page stays scrolled 1071px down, in the middle of the page.
- Evidence (Tab/Enter/Space only):
  - Start (about a minute): active=BODY.
  - Save my answers: active=BODY, scrollY=1071. The "Saved" alert does announce.
  - Vote: active=BODY. The button is disabled during the call, then becomes "Your vote".
  - Edit, Cancel, Delete my answers and Delete: BODY each time.
  - Play the sample conversation: BODY.
  - Start a plan to #/new, and create-plan to #/g/…: BODY. `h1` changes but the title does not.
- Fix:
  - main.tsx: in the `hashchange` handler, set `document.title` from the route and focus the page `h1` (`tabIndex={-1}`) or `#main`.
  - Plan.tsx (MemberPanel): give each section's `h2` a ref with `tabIndex={-1}` and focus it in an effect when `mode` changes. After Save focus "Your answers are saved". After Delete focus "Answer privately".
  - Plan.tsx (Results): use `aria-disabled` plus a no-op while `busy`, instead of `disabled`, so Vote keeps focus.
  - Sim.tsx: same `aria-disabled` approach for Play.

### M2. Repeated, context-free button and link names (member, sample, organiser)
- Elements: `Vote`, `Lock this place…`, `Map` (one per place); place name is a plain `<div class="oname">`.
- Experience: a screen-reader user listing buttons or links hears "Vote, Vote, Vote, Vote" and "Map, Map, Map". There is no heading to jump between places.
- Evidence: the ariaSnapshot lists four unnamed-by-place `button "Vote"` and three `link "Map"` entries (the fourth place, MLK, has no Map link).
- Fix in Plan.tsx Results: `<h3 class="oname">`; add `aria-label={`Vote for ${o.name}`}`, `aria-label={`Lock ${o.name}`}` and `aria-label={`Map of ${o.name}`}`. Also add `class="votes"` with `role="status"`, or put the vote count in the button's label.

### M3. Non-text contrast: control boundaries fail 3:1 (light and dark)
- Elements: all inputs/selects/textarea, secondary `.btn` (Vote, Edit), unselected `.chip`, `.tab`, `.card` borders. The only affordance on those is `--line` or `--chip`.
- Experience: a low-vision user cannot see where an unselected chip, a text field or a secondary button begins or ends (WCAG 1.4.11).
- Evidence (computed): `--line` against bg is 1.28:1 light and 1.54:1 dark. Against card it is 1.39 light and 1.37 dark. `--chip` fill against bg is 1.06 light and 1.31 dark. The focus ring (5.35/8.65) and the accent border (5.42/8.62) pass.
- Fix in styles.css: add `--line-strong: #8a8579` (light: 3.37 on bg, 3.68 on card) and `#757a84` (dark: 4.20 on bg, 3.74 on card). Use it for `input, select, textarea`, `.btn`, `.chip` and `.tab` borders.

### M4. Tab pattern is declared but not implemented (sample, sim)
- Elements: `role="tablist"` and `role="tab"` buttons in Sample.tsx and Sim.tsx.
- Experience: a screen reader announces "tab, 1 of 5" and the user expects arrow keys. Arrows do nothing. All five tabs are separate Tab stops (`tabindex=0`, five extra stops). There is no `tabpanel` or `aria-controls`, so the content change is silent. In the simulator the Play script also switches tabs by itself.
- Evidence: from the first tab, ArrowRight left focus on "What the group sees". `tabpanel` count is 0, `aria-controls` is null. Enter on a tab selects it.
- Fix, smallest: drop `role=tablist/tab`; render ordinary buttons with `aria-pressed` (or `aria-current`) inside a `<div role="group" aria-label="Whose screen">`. That matches the Tab-stop behaviour already there. The full ARIA tab pattern needs roving tabindex, arrow keys and a `role="tabpanel"` wrapper.

### M5. Two text colours fail AA (dark mode and simulator)
- Elements: `.btn.danger` (Delete, Delete everything) in dark mode; `.msg.mine .bubble` in the simulator.
- Evidence: the dark `.btn.danger` computes `rgb(255,255,255)` on `rgb(255,138,125)`, which is 2.29:1. `#fff` on `#2a7cf6` is 3.95:1 at 15px.
- Experience: the destructive confirmation label is hard to read for low-vision users in dark mode.
- Fix in styles.css: add `--danger-ink: #ffffff` in light and `#1a0b09` in dark (8.38:1), and use `.btn.danger{color:var(--danger-ink)}`. Set `.msg.mine .bubble{background:#1f6feb}` (4.63:1 with white).

## MINOR

1. Body font is fixed `17px` (styles.css `body{font:17px/1.5 …}`). Setting `html{font-size:200%}` leaves body text at 17px while rem-sized text scales, so the page is mixed-size. Browser zoom works. When body and root were both scaled (body 34px), no clipping, overlap or horizontal scroll appeared at 390px on new, sample, member form or sim. Fix: `font: 1.0625rem/1.5 …`.
2. Placeholder text is browser-default `#757575`: 4.23:1 light, 3.92:1 dark. Fix: `::placeholder{color:var(--muted)}`.
3. Touch targets under 44px at 390px (Chromium touch emulation): `.brand` 76x31, nav "Privacy" 53x23, tabs 40px high, "Refresh" 36px, `.react` 👍 44x32 (simulator), footer links 16px high, "Map" 30x17 (inline in text, exempt from 2.5.8). The chips, Vote, form buttons and Start buttons all measure 44px or more. Fix: `.top a{display:inline-flex;align-items:center;min-height:44px}`, `.tab{min-height:44px}`, `.btn.small{min-height:44px}`, `.react{min-height:44px}`, `.foot a{display:inline-block;padding:12px 4px}`.
4. Simulator Play (Sim.tsx): the script runs about 30s, switches visible threads on its own, and "Start over" and "Skip" are disabled during playback, so it cannot be paused or stopped. A `stop` ref exists but no control uses it. Fix: keep "Stop" enabled and call `stop.current = true`.
5. Create form (Create.tsx): the day chips are not in a labelled group ("Pick up to three days" is a plain `<p>`). Choosing a fourth day is silently ignored with no message. Fix: wrap in `role="group" aria-labelledby`, and add a `role="status"` line when the cap is hit.
6. `role="alertdialog" aria-label="Few answers"` (Plan.tsx organiser panel) is not modal and focus is not moved into it. Fix: use `role="alert"` or move focus to its first button.
7. Sample and sim tab rows scroll horizontally inside the container at 320px and 195px (not the page). Keyboard focus scrolls them into view, so this is acceptable. Wrapping with `flex-wrap:wrap` would avoid hidden tabs.

## Motion

The only animation is `.loading .dot` pulse (styles.css:117), and it is covered by `@media (prefers-reduced-motion: reduce)`. No CSS transitions and no smooth scrolling were found (grep). The simulator calls `scrollIntoView({block:"nearest"})` (instant) when messages arrive. No change needed beyond M4/minor 4.

## Keyboard flow summary

| Flow | Completable with keys only? | Notes |
|---|---|---|
| Create plan | Yes, 5 Tabs to the first field, Enter on "Make the link" | Focus lands on BODY on the new page (M1) |
| Answer form, Save | Yes | Chips toggle with Space; focus lost after Save (M1) |
| Vote | Yes | Focus lost (M1), names not specific (M2) |
| Delete answers | Yes | Focus lost twice (M1) |
| Switch sample tabs | Yes, via Tab/Enter, no arrows | M4 |
| Send in the simulator | Yes | Enter in the field sends; focus stays in the input; replies are announced via `aria-live="polite"` on `.msgs` |
| Skip link | No | B1 |
