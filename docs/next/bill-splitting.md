# Next: splitting the bill at the lowest budget

Design note only; nothing is built. Status 2026-11-28.

## The job
After the meetup, the group splits the bill. Even splits are where the "I can't afford that" moment returns: the person on $10 is asked for $18 because others ordered more. The goal: nobody has to say their limit, and the split itself doesn't single anyone out.

## What doesn't work
Different shares per person ("min(even share, your band)") look private but aren't: people compare numbers in the chat, and the one who paid less is found at once. A "the split doesn't cover the total" message tells the group someone is short. (`docs/reviews/PSYCH-LATE-REVIEW.md` M4.)

## Proposal
1. **The work happens before ordering, not after.** The plan already picks places whose typical cost fits the lowest band. On the final plan, every member privately sees one line: "Most dishes here are under $X" where X is the plan's own cap, shown the same to everyone (a property of the place, not of a person), so ordering within it is normal, not special.
2. **Everyone sees the same even share.** The organiser enters the total and tip; each person sees the same number: total ÷ people. No per-person discounts.
3. **Covering extra is opt-in and invisible.** Before the split, anyone can privately tick "I'm happy to cover a bit extra." Defuse quietly lowers the even share for everyone by spreading those offers, so the person on a tight budget pays less without anyone being identified as needing it.
4. Payment stays outside Defuse (F7: no payments).

## Privacy
- Everyone sees the same number, so comparing shares reveals nothing.
- **Not protected:** in a group of two, a lower-than-expected share hints that the other person offered to cover extra. Same warning as today.
- An organiser who enters a fake total could probe nothing private: the shares don't depend on anyone's band.

## Open questions
- Will higher-budget people tick "cover extra"? If almost nobody does, the even share is the only lever, and the pre-order line does the real work.

## Cheapest test
Five groups of four with a made-up $72 bill; ask each person privately "was your share fair?" and "could you tell who paid less?"
