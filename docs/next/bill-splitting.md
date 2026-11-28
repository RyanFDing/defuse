# Next: splitting the bill at the lowest budget

Design note only; nothing is built. Status 2026-11-28.

## The job
After the meetup, the group splits the bill. Even splits are where the "I can't afford that" moment returns: the person on $10 is asked for $18 because others ordered more. The goal is the same as the rest of Defuse: nobody has to say their limit, and nobody can tell who had one.

## Proposal
1. On the final plan, the organiser taps **Split the bill** and enters the total (and tip). Nothing else.
2. Each person privately sees one number: what to pay. It is `min(even share, their band)` for people who chose a band, and the remainder is spread evenly across everyone else who said "no limit" or a higher band, capped at their band too.
3. If the remainder can't be covered within everyone's bands, nobody is told why. The organiser sees "The split doesn't cover the total; settle the rest in the chat," and everyone sees their capped share.
4. Payment stays outside Defuse (Venmo/Zelle links are a later, separate decision; F7 says no payments).

## Privacy
- Every person sees only their own number. The group sees "Split sent" and nothing else.
- **Not protected:** in a group of two, "my share is higher than half" reveals the other person's band. Same warning as today, shown before the split.
- Differences in shares are visible if people compare numbers. Defuse can't stop people comparing; it can make the default number feel ordinary (round to the dollar, no "discount" wording).

## Words (to be psych-reviewed)
- Private: "Your share: $12." Never "reduced", "discounted" or "covered by others".
- Organiser: "Split sent. Everyone sees only their own share."

## Open questions
- Should people who ordered a lot pay more? Itemised splits break the privacy model (they reveal who ordered the cheap thing). v1 would not itemise.
- Does a higher-band person feel tricked if they pay more than an even share? They agreed to "up to $30"; show them "up to your $30" in their own share line.

## Cheapest test
Five groups of four with a made-up $72 bill; ask each person privately "was your share fair?" and "could you tell who paid less?"
