VERDICT: CHANGES (2)

Psychologist review, D1 closing: `howVote`, `cantDoPrivate`, `nothingToLock` in src/agent/words.ts. Checked against src/agent/agent.ts and src/core/service.ts `vote`.

Arrival state: a student in a dorm group chat, phone in hand between other things, texting the bot privately. They want one quick answer, and they won't scroll back to check what it said.

## MAJOR 1: `howVote` sends people to the 👍 button, but every reaction counts as a vote

- **What happens:** agent.ts:182-183 counts *any* reaction on a place's message as a vote for that place, and it never looks at `msg.reaction.emoji`. So a 👎 or "?" on a place they dislike becomes a vote *for* it. If that was the last person to vote, the plan locks (agent.ts:548). The line says "react 👍", which is true but leaves this out. "it" in "react 👍 to it" also has no clear referent (the number? the place?). If someone asks before the places are up, there is nothing to vote on yet.
- **Evidence:** the code, as above (**measured**). People react 👎 or "?" to options they reject in group chats (**my inference**).
- **Current:** `Reply in the group with the number of the place you want, or react 👍 to it. Your newest vote counts.`
- **Replace with:** `Once the places are up, reply in the group with the number of the one you want, or react to its message. Any reaction counts as a vote for that place. Your newest vote counts.`
- "Newest vote counts" is true: `svc.vote` patches the existing vote.
- **Engineering sidenote (not copy):** treat 👎 and "?" reactions as no vote. Then the line can go back to naming 👍.
- **Test:** show 5 students a posted list with this line and ask "how do you say no to place 2?" Pass means no one says "react 👎".
- **Backfires for:** nobody I can see. It is one sentence longer.

## MINOR 2: `nothingToLock` leaves the organiser with no next step

- **What happens:** the organiser is ready to decide, and the reply only says no. It is true, because "lock" before voting starts goes to this line (agent.ts:255), but they have to guess what to do next.
- **Current:** `Nothing to lock yet: the places aren't up.`
- **Replace with:** `Nothing to lock yet: the places aren't up. Say "go" in the group to post them.`
- If too few people have answered, "go" gets the `needMore` reply, which explains the wait, so this suggestion stays true.
- **Test:** watch whether the organiser's next message is "go" rather than "lock" again or "??".
- **Backfires for:** an organiser who wanted to wait for more answers. `needMore` covers them.

## `cantDoPrivate`: fine as is

`No, I can't do that. I plan around times, spending and food; text me any of those.`

It is true: walking and location are not things the bot plans around (lexicon.ts lists them only as leak words). Saying no first is honest for "can you make it closer to unit 3", and the reply points to what the bot can do. It promises nothing.
