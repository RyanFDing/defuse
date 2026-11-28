# Next: recurring sessions (the weekly study group)

Design note only; nothing is built. Status 2026-11-28.

## The job
A study group meets every week. Re-entering budget and allergies each week is the week-two drop-off (PSYCH-RESEARCH section 3, last row). The organiser wants "same time next week, new place maybe" in one tap.

## Proposal
1. On a locked plan, **Plan again** already exists (copies title and size, new link). Extend it to **Repeat weekly**: a new plan for the same weekday next week, created on demand, never automatically.
2. Members' answers are **remembered on their own phone, not on the server**: the form can pre-fill from this phone's last answers for the same group ("Use my answers from last time"), and the person saves them again. The server still deletes every plan after 7 days.
3. Votes reset each week; a place that won last week is not favoured.

## Privacy
- No long-lived server copy of anyone's limits: the remembered answers live in the browser's storage, keyed by the group, and can be cleared with one tap ("Forget my answers on this phone").
- A recurring group leaks more over time: if the options change the week someone new joins or leaves, the group learns something. Same two-change rule as today; a member leaving counts as a change.
- **Not protected:** a shared or lost phone keeps the remembered answers until cleared. Say so next to the pre-fill button.

## Open questions
- Do people want pre-fill, or does seeing their own budget again feel bad? (PSYCH-RESEARCH open question 7.)
- Should the organiser rotate? A fixed organiser always sees the answered count first.

## Cheapest test
Two real study groups for three weeks; measure the share of members who answer in week 2 and 3 with and without pre-fill.
