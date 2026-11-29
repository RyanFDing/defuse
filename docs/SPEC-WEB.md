# Defuse on the web: decision record

Status: v1, 2026-11-28. Everything here is a decision unless marked **OPEN**. Inputs: `HANDOFF.md` (F1-F7), `docs/AUDIT.md`, `docs/PSYCH-RESEARCH.md`.

## 1. Thesis

A student group plans a meetup over food from **one link in the group chat**. Each person opens it on their own phone and privately says what to plan around. The group only ever sees places that already work for everyone, votes, and gets a calendar file. Nobody has to say "I can't afford that" or "I can't eat that", and nobody can see who needed what.

No account, no install, no model, no running cost beyond a free backend tier.

## 2. Principles

1. **Who sees what is said before anything is asked.** One plain sentence above the first field (PSYCH finding 1).
2. **The group sees results, never reasons.** No reason lines on options or the final plan (PSYCH finding 5). No pooled numbers ever, at any group size (stricter than `SPEC.md` rule 6, which only covers ≤ 3).
3. **Nothing moves while people are answering.** Options appear only when the organiser shows them; later answers are folded in on the organiser's next update, never live (PSYCH finding 4).
4. **Say the limits of the protection out loud.** Group of two, late answers, hidden allergies: the interface says it before the person types (PSYCH finding 3, `docs/PRIVACY.md`).
5. **Never claim "safe".** Defuse filters what people tell it. It cannot know a menu exactly and it cannot know what someone hid.
6. **Deterministic core.** Pooling, venue filtering, the time window and the leak check are plain code with tests (F2). The same functions run in the backend and in sample mode.
7. **Unknown is not a pass.** A venue with no listed price does not pass a budget check. Prices not confirmed from a source are labelled as estimates.

## 3. The central contract

Three records. Everything else is derived.

**Private entry** (one per person; readable only with that person's private key)
```
{ slots: { [day]: hour[] } | null,   // hours free on each candidate day; null = skipped = free any time
  budget: 0 | 10 | 15 | 20 | 25 | 30 | null, // the site offers 0/10/15/25; null = skipped = no limit
  avoid: string[],                    // allergies and foods to avoid (one merged question with diet); [] = nothing filtered
  diet: ("vegetarian"|"vegan"|"halal"|"kosher"|"gluten-free")[],
  walk_min: 5 | 10 | 15 | 25 | null } // null = no limit
```
Skipping any part means "no constraint", never "never free" (AUDIT M3). A person who skips everything changes nothing.
```
```

**Pooled record** (computed on the server when the organiser shows or updates options; never sent to any browser)
```
{ budget_cap: lowest band, exclude: union(avoid), diets: union(diet),
  window: { day, start, end } | null  // earliest block of session length inside everyone's slots
  max_walk: min(walk_min), n: number of entries }
```

**Published plan** (the only thing the group link can read; written only after the leak check passes)
```
{ title, organiser_name, days, answered: n, expected: number,
  options: [{ id, name, address, kind, price_label, walk_label, map_url, source_url }],  // ≤ 4, no reasons
  window_label: "Sat Dec 5, 6:00–8:00 PM" | null,
  round: number,                      // bumps on every update; votes from older rounds are discarded
  votes: { [option_id]: count }, status: "collecting" | "voting" | "final",
  final?: { option_id, window_label } }
```
The group link does **not** see `answered` while collecting (AUDIT M4). Only the organiser page shows "3 of 5 answered", read on page load, not pushed live. On update the option set is replaced whole: no diff, no "removed" list, votes cleared, banner "The places changed. Please vote on the new list." (AUDIT B3)
```
```

## 4. Walkthroughs

**Organiser (Sam).**
1. Opens `rding.dev/defuse`. The first screen says "Near UC Berkeley campus only, for now." Taps **Start a plan**. Three fields: what it is ("CS 61B study session"), their first name, how many people including them. Days (up to three of the next six, three from today pre-picked) and length are on the form; the hour range (10 AM to 10 PM) is behind **Time of day** (AUDIT M5). Taps **Make the link**.
2. Gets **Copy message for the group chat** (and **Copy just the link**). Their organiser page is saved on this phone. Its private link sits under **More** as **Copy my private link**, with "Keep this to yourself. Anyone with it can change or delete your plan." (AUDIT M2). Also **Copy a nudge for the chat**: "Still need a few answers for {title}. Takes about a minute: {link}" (no names, no count).
3. Answers privately like everyone else (same form).
4. Sees "3 of 5 answered" without names (read on page load). When ready, taps **Show places to the group** (it needs 2 answers, and 3 when the group is bigger than 3). If 3 or fewer have answered, first: "Only {n} answered. With this few, the places on the page can hint at what people said. Wait for more, or show anyway." (AUDIT M1). The group page now shows up to four places and a vote. Later answers are folded in only when Sam taps **Update places**.
5. May add up to five places by hand, ever (name, address, price if known, what they serve). The response is the same whether or not the place fits: "Added. Places are checked when you show options." A place that doesn't fit is dropped at publish with no per-place result (AUDIT B1). Hand-added places are not listed back to Sam outside the published options.
6. Taps **Lock this place…** on the winning option and confirms. Everyone gets the final plan and an **Add to calendar** file. A locked plan offers **Plan the next one** (same title and size, new link).
7. **Nothing fits** (AUDIT B2): the group sees "No places match yet. {organiser} is sorting it out." with no reason. Sam sees "Nothing on our list fits everyone. You can add a place you know, or pick a place in the chat." If places fit but there is no shared time: the group sees the places and "Pick a time in the chat." Never name the cause. (v1 does not offer "vote without the filter": it would show excluded places, which breaks `SPEC.md` rule 3.)
8. **Leak check fails or cannot run:** nothing new is published. Sam sees "Couldn't show the options right now. Nothing was shared. Try again in a minute." A single option that fails the check is dropped like an excluded place.
9. May **Delete this plan** at any time. It deletes itself 7 days after it was made.

**Member (Maya).**
1. Taps the link in the chat. First screen: "Sam started a plan" over the title "CS 61B study session", then the heading "Add your times and anything to plan around", then "The group only sees places that fit everyone. Your answers stay private from the group, including Sam." and the buttons **Add mine (about a minute)** · **Not now**. Small print: "No account. This plan deletes itself after 7 days. You can delete your answers any time."
2. If the plan is for two people, line 2 is replaced (no "not even Sam" above a warning that contradicts it, AUDIT M1): "With just two of you, Sam may be able to guess your answers from which places show up. You can answer anyway, skip anything, or just tell each other." For three: line 3 gains "With only three of you, someone could sometimes guess an answer from which places show up." Small print adds: "The site's operator can read answers. See About." (AUDIT M6)
3. Form, one question per screen, every question skippable, in this order: "I'm free" (tap the hours) · "Per person, I'd rather keep it to" (Free / $10 or less / $15 or less / $25 or less / Any price) · "I can't or won't eat" (diet and allergy chips plus a box) · "From campus, I'll walk up to" (5, 10, 15, 25 min or Any distance). There is no note step. Skip means no constraint.
4. Under the food question: "Defuse can only filter what you tell it. For a serious allergy, also tell the group or the place." In groups of three or fewer: "An allergy is worth telling them directly." Never "allergy-safe".
5. **Save**. Confirmation depends on the plan's state (AUDIT B3): while collecting, "Saved. The group can't see your answers. They only see places that work for everyone." After options are shown: "Saved. The list below may still show places that don't fit your answers. They count the next time the organiser updates the places." After lock there is no form: "{organiser} has locked the plan. If something doesn't work for you, tell the group." Buttons: **Edit**, **Delete my answers**, and under it "Your private link. Anyone with it can read and change your answers. Don't send it to the group." The key is stripped from the address bar after it is stored on this phone.
6. Later: the group page shows options, a one-tap vote, and finally the plan with **Add to calendar**.

## 5. Slices

1. **Core library** (`src/core/`): pooling, venue filter, window, leak check, ported from the Python with parity tests on `example/` and a red-team set. No UI.
2. **Sample-mode site** (`web/` → `site/`): the whole flow running against an in-browser backend with a fictional group of four (three answer first, one late), switchable "what the group sees" / "what one person sees privately", labelled as a sample everywhere. This is what Pages serves until a backend exists.
3. **Real flow** (`convex/`): the same API on Convex, with tests (convex-test) proving key isolation, delete and expiry. Site uses it when `PUBLIC_CONVEX_URL` is set.
4. **Looks and words**: phone first, psychologist review of every member-facing word, screenshots in `docs/screens/`.

## 6. Not building in the web page (v1)

Accounts, payments, bill splitting, recurring plans, iMessage/SMS, a native app, booking, a model reading notes, live venue search, other campuses, a group chat inside the page, names for members.

## 7. The biggest risk

**A small group can still infer.** With two or three people, the options that survive are a picture of the strictest limits, and a late answer that changes options points at the late person. The product cannot remove that; it can only delay updates, never explain them, and tell people honestly before they answer. If testers feel tricked after the fact, the product fails regardless of the code.

Second risk: **a hidden allergy produces an option the group trusts.** Mitigated only by the words in step 4 of the member walkthrough.

## 8. Privacy claims we are allowed to make, word for word

Only these, and only where the code does it (`docs/PRIVACY.md` maps each to code):

1. "Your answers stay private from the group, including {organiser}." (members, groups of 3+). Organiser's own form: "Your answers stay private from the group."
2. "The group only sees places that work for everyone. No names, no numbers."
3. "No account."
4. "This plan deletes itself after 7 days. You can delete your answers any time."
5. "Before anything goes to the group, we check it doesn't include anyone's private answers." (foot of the group page)
6. "With just two of you, {organiser} may be able to guess your answers from which places show up."
7. "With only three of you, someone could sometimes guess an answer from which places show up."
8. "Defuse can only filter what you tell it."
9. "The site's operator can read answers." (first-screen small print, About)

Variants of the same claims, as they appear on other screens (no stronger):
- 1 → "The group can't see them." (saved card), "The group doesn't see this." (form), "Your answers stay private from the group." (landing), "The rest of the group can't open these answers." (sample), "Private: the group doesn't see this thread" (simulator).
- 2 → "The page doesn't say why a place came or went." (sample, after an update).
- Updates → "The places changed. Please vote on the new list." (group, published at the first full hour at least 10 minutes after the organiser taps Update places, no names). "Places update once at least two people's answers have changed, so no one person's answers stand out." (organiser), "These places are already up. Yours count the next time {organiser} updates them." (late member).
- Group-chat agent → "The group won't see your answer." / "Not the group, and not the person who started the plan: … Whoever runs Defuse can read what you send me, and so can the services that carry my texts and help me read them." (`src/agent/words.ts`); status line "Runs in the simulator; iMessage hookup needs a line."

Vote counts are shown to the organiser only. The group sees no counts and no leader (a leader marker let throwaway votes read the counts; SECURITY-REVIEW-3 M2). On the final card it sees "Most votes in the group." only with a majority, otherwise "Locked by {organiser}." The shared link is the backend's `/p/<groupKey>` preview page, so the group key passes through the backend's request logs; member and organiser keys do not.

Not allowed: "secure", "encrypted", "anonymous", "safe", "allergy-safe", "guaranteed", "nobody can ever tell". The server operator can read entries (stated in `docs/PRIVACY.md` and on the about screen).

## 9. Open questions

- **OPEN:** budget bands vs a typed number (PSYCH finding 2). v1 uses bands; test with five students.
- **OPEN:** 7 days as the delete window (PSYCH open question 5).
- **Built (after v1):** remembering spending, food and walk on this phone only, opt-in, 30 days (docs/PRIVACY.md row 13c).
- **OPEN:** venue data beyond the curated Berkeley list.
- **OPEN:** whether the organiser should be able to see "answered" before showing options at all (it is a count, not a limit; kept).

## 10. Decision log

- 2026-11-28 The product is a link (F1). Deterministic core, no model (F2). Convex for private storage, sample mode when no backend (F3). Curated Berkeley venues plus hand-added places and free campus spots (F4).
- 2026-11-28 From PSYCH: privacy sentence first; budget as bands; group-of-two and group-of-three warnings before any field; no live option changes, organiser shows and updates; no reason lines anywhere the group reads; never "safe".
- 2026-11-28 Psychologist audit `docs/reviews/PSYCH-SPEC-AUDIT.md` (CHANGES 12): all 3 BLOCKER and 6 MAJOR applied above. B2's "vote without the filter" was not taken (it would show excluded places). MINOR m2 taken (diet merged into the food question); m1 not taken ("Free spots only" stays because F4 asks for $0 budgets); m3 left for a timing test.
- 2026-11-28 Members have no names in v1. The group sees an answered count only. The organiser's first name is shown because the link comes from them (trust anchor, PSYCH section 5).
- 2026-11-28 Keys are random 128-bit values made in the browser; the server stores only their SHA-256. Convex seeds randomness inside mutations so they can be replayed, so the server never makes a key; the browser makes it with `crypto.getRandomValues`.
