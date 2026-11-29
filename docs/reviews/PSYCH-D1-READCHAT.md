VERDICT: CHANGES (2)

Psychologist review of `readChat` and `waiting` (`src/agent/words.ts:84-85`; sent from `src/agent/agent.ts:210-211` in the group, `:367-368` privately).

Arrival state: a student in the group chat, a minute after a bot joined. They're half-joking, half-worried: "is this thing going to read everything we say?" Their real question is "will it use or repeat what we say to each other?" They give it one glance between other messages.

## MAJOR 1. `readChat` dodges the yes/no and "I only answer what's meant for me" isn't true

- **What the person experiences:** they asked a yes/no question. The line starts with a reason and only hints at "yes". Then it says "I only answer what's meant for me". But if they mention a limit in the group ("I'm broke this week") without addressing the bot, it texts them privately ("I saw your note in the group…", `agent.ts:271-274`). It also answers an unaddressed "huh?" in the first 15 minutes (`agent.ts:197-203`). The line doesn't promise that other talk goes unused, and that is the fear they actually have.
- **Truth check:** "I see this chat" is true (every group message is parsed). "The service that carries my texts can see this chat too" is true (PRIVACY I5). "Only answer what's meant for me" is contradicted by the blurt DM. "Doesn't use anything else" is true per PRIVACY I3 ("does not use it") and isn't said.
- **Evidence:** the code paths above (**measured**, from the code). Being surprised by a private text after the bot said it only answers what's meant for it reads as being watched (**my inference**).
- **Current:** `I see this chat so I can catch votes and commands, and I only answer what's meant for me. The service that carries my texts can see this chat too.`
- **Replace with:** `Yes, I see every message here so I can catch votes and commands. I don't use anything else said here. If someone mentions a limit, I text them privately instead. The service that carries my texts can see this chat too.`
- **Check:** this is a group bubble. Confirm it still passes the group leak-check assertion in `test/agent.test.ts` (the word "limit" is new to the group).
- **Test:** show 5 students the line, then the blurt DM. Ask them "were you surprised?" Fewer than 2 surprised is a pass.
- **Backfires for:** nobody I can see. It is one sentence longer.

## MAJOR 2. `waiting` promises an auto-post that only happens when everyone answers

- **What the person experiences:** "once enough people have answered" tells the group to wait and that the places will come. In the code, an automatic post is scheduled only when *every* member has answered (`agent.ts:455-457`, 4 minutes later). Otherwise nothing posts until the organiser says "go". And "go" posts only if enough people have answered. If not, the organiser gets a private "Not yet" and the group sees nothing (`agent.ts:610-613`). So the group waits for something that never comes, and the organiser's "go" seems to do nothing.
- **Evidence:** code paths (**measured**). A plan stalling on a false "it'll happen on its own" is the likely way this goes wrong (**my inference**).
- **Current:** `` `I post the places once enough people have answered, or when ${org(organiser, false)} says "go".` ``
- **Replace with:** `` `I post the places once everyone has answered. ${cap(org(organiser, false))} can say "go" to post them sooner, once enough people have.` ``
- **Test:** in the simulator, a group of 5 with 3 answered. Ask "@defuse whats taking so long". The line should match what happens next with nobody saying "go" (nothing happens), and with the organiser saying "go".
- **Backfires for:** nobody. It gives no count, so it leaks nothing.

No BLOCKER: neither line claims a privacy property the code lacks.
