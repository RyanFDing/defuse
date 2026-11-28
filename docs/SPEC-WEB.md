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
{ slots: { [day]: hour[] },          // hours they are free on each candidate day
  budget: "free" | 10 | 15 | 20 | 30 | "any",
  avoid: string[],                   // allergies and foods to avoid, from chips or typed
  diet: ("vegetarian"|"vegan"|"halal"|"kosher"|"gluten-free")[],
  walk_min: 5 | 10 | 15 | 25,
  note?: string }                    // never shown to anyone, never sent to a model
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
  votes: { [option_id]: count }, status: "collecting" | "voting" | "final",
  final?: { option_id, window_label } }
```

## 4. Walkthroughs

**Organiser (Sam).**
1. Opens `rding.dev/defuse`, taps **Start a plan**. Enters: what it is ("CS 61B study session"), their first name, how many people including them, up to three candidate days, earliest and latest time, how long (1, 2 or 3 hours). Area is fixed to "near UC Berkeley campus" in v1.
2. Gets two things: **the group link** (copy button, "Paste this in your group chat") and their own **organiser page**, which is saved on this phone and has a copy-able private link.
3. Answers privately like everyone else (same form).
4. Sees "3 of 5 answered" without names. When ready, taps **Show options**. The group page now shows up to four places and a vote.
5. May add up to five places by hand (name, address, price if known, what they serve). Hand-added places go through the same filter.
6. Taps **Lock the plan** on the winning option. Everyone gets the final plan and an **Add to calendar** file.
7. May **Delete this plan** at any time. It deletes itself 7 days after it was made.

**Member (Maya).**
1. Taps the link in the chat. First screen: "Sam started a plan: CS 61B study session." / "Answer privately. Nobody in the group sees what you type, not even Sam." / "The group only sees places that work for everyone. No names, no numbers." / **Start (about a minute)** · **Not now**. Small print: "No account. This plan deletes itself after 7 days. You can delete your answers any time."
2. If the plan is for two people, the first screen says instead: "With just two of you, Sam may be able to guess your answers from which places show up. You can answer anyway, skip anything, or just tell each other." Same for three: "With only three of you, someone could sometimes guess an answer from which places show up."
3. Form, one screen, every part skippable, in this order: when you're free (hour chips per day) · how much you'd like to spend (bands, plus "Only free spots") · anything you can't eat or would rather avoid (chips plus a box) · diet · how far you'll walk · an optional note to yourself.
4. Under the food question: "We can only filter what you tell us. For a serious allergy, also tell the group or the place." Never "allergy-safe".
5. **Save**. Confirmation: "Saved. The group sees nothing about you, only the answered count goes up." Buttons: **Edit**, **Delete my answers**, and "Your private link (to edit later)" with a copy button. The key is stripped from the address bar after it is stored on this phone.
6. Later: the group page shows options, a one-tap vote, and finally the plan with **Add to calendar**.

## 5. Slices

1. **Core library** (`src/core/`): pooling, venue filter, window, leak check, ported from the Python with parity tests on `example/` and a red-team set. No UI.
2. **Sample-mode site** (`web/` → `site/`): the whole flow running against an in-browser backend with a fictional group of three, switchable "what the group sees" / "what one person sees privately", labelled as a sample everywhere. This is what Pages serves until a backend exists.
3. **Real flow** (`convex/`): the same API on Convex, with tests (convex-test) proving key isolation, delete and expiry. Site uses it when `PUBLIC_CONVEX_URL` is set.
4. **Looks and words**: phone first, psychologist review of every member-facing word, screenshots in `docs/screens/`.

## 6. Not building (v1)

Accounts, payments, bill splitting, recurring plans, iMessage/SMS, a native app, booking, a model reading notes, live venue search, other campuses, a group chat inside the page, names for members.

## 7. The biggest risk

**A small group can still infer.** With two or three people, the options that survive are a picture of the strictest limits, and a late answer that changes options points at the late person. The product cannot remove that; it can only delay updates, never explain them, and tell people honestly before they answer. If testers feel tricked after the fact, the product fails regardless of the code.

Second risk: **a hidden allergy produces an option the group trusts.** Mitigated only by the words in step 4 of the member walkthrough.

## 8. Privacy claims we are allowed to make, word for word

Only these, and only where the code does it (`docs/PRIVACY.md` maps each to code):

1. "Nobody in the group sees what you type, not even {organiser}."
2. "The group only sees places that work for everyone. No names, no numbers."
3. "No account."
4. "This plan deletes itself after 7 days. You can delete your answers any time."
5. "Every message the group sees is checked for private details first. If the check can't run, nothing is shown."
6. "With just two of you, {organiser} may be able to guess your answers from which places show up."
7. "With only three of you, someone could sometimes guess an answer from which places show up."
8. "We can only filter what you tell us."

Not allowed: "secure", "encrypted", "anonymous", "safe", "allergy-safe", "guaranteed", "nobody can ever tell". The server operator can read entries (stated in `docs/PRIVACY.md` and on the about screen).

## 9. Open questions

- **OPEN:** budget bands vs a typed number (PSYCH finding 2). v1 uses bands; test with five students.
- **OPEN:** 7 days as the delete window (PSYCH open question 5).
- **OPEN:** remembering answers on this phone for next time. Not in v1.
- **OPEN:** venue data beyond the curated Berkeley list.
- **OPEN:** whether the organiser should be able to see "answered" before showing options at all (it is a count, not a limit; kept).

## 10. Decision log

- 2026-11-28 The product is a link (F1). Deterministic core, no model (F2). Convex for private storage, sample mode when no backend (F3). Curated Berkeley venues plus hand-added places and free campus spots (F4).
- 2026-11-28 From PSYCH: privacy sentence first; budget as bands; group-of-two and group-of-three warnings before any field; no live option changes, organiser shows and updates; no reason lines anywhere the group reads; never "safe".
- 2026-11-28 Members have no names in v1. The group sees an answered count only. The organiser's first name is shown because the link comes from them (trust anchor, PSYCH section 5).
- 2026-11-28 Keys are random 128-bit values made in the browser; the server stores only their SHA-256. Convex seeds randomness inside mutations so they can be replayed, so the server never makes a key; the browser makes it with `crypto.getRandomValues`.
