# First live test: 15 minutes, two phones

The cloud sessions could not reach the live site or backend (their network blocks both), so nobody has yet run Defuse end to end on `rding.dev/defuse`. This is the check, in order. Use your own phone and a second phone (or a private window). Write what you see next to each line; anything that fails goes in `docs/DECISIONS.md` under "Needs Ryan".

## Before you start
- [ ] The latest Pages run on `finish` is green (Actions tab). Its Convex step deployed the backend.
- [ ] Open `https://www.rding.dev/defuse/` on phone A. No yellow "Sample mode / no server" banner anywhere.

## 1. Organiser (phone A)
- [ ] Start a plan: title "Test dinner", your name, 3 people, two days.
- [ ] You land on the plan page with "You're the organiser". The address bar ends in `#/g/<22 characters>`.
- [ ] Tap **Copy message for the group chat**. Paste it into a note: it should read "made a quick plan for Test dinner … → https://calculating-dinosaur-33.convex.site/p/<key>".
- [ ] Paste that link into a chat with yourself. The preview should show "Test dinner · {days}" and "Add your free times and anything to plan around. Takes about a minute." (If it shows nothing, note the chat app; some apps don't preview unknown domains.)
- [ ] Answer your own questions (pick "$15 or less").

## 2. Member (phone B, or a private window)
- [ ] Open the copied link. It goes through the preview page to the plan. The heading is "Add your times and anything to plan around"; it says your answers stay private from the group, including you (the organiser's name).
- [ ] Answer: one hour that overlaps yours, "$10 or less", "Peanuts". Save. "Saved. The group can't see your answers."
- [ ] Reload: the answers are still yours (Edit shows them).

## 3. Show, vote, update, lock (phone A)
- [ ] "2 of 3 answered". Tap **Show places to the group**, confirm **Show anyway**. Places appear. No $ tiers (a 3-person group never sees them; a free spot may still say Free).
- [ ] Vote on phone B. Phone A shows "1 of 3 voted · the group doesn't see this count". Phone B shows no counts.
- [ ] On phone B, change the money answer to "Free". Phone A: "There's a new answer…" and no Update button yet (it needs two changed answers).
- [ ] On phone A, change your own answer too. **Update places** appears; tap it: "Update set for {the first full hour at least 10 minutes away}". At that hour, both phones show "The places changed. Please vote on the new list." (phone B only if it saw the old list).
- [ ] Lock a place on phone A. Both phones show the plan card, **Add to calendar** downloads a file that opens in your calendar at the right time.

## 4. Delete (phone A)
- [ ] More → **Delete this plan** → **Delete everything**. Phone B, on reload: "This plan has ended".
- [ ] Convex dashboard → Data: no rows left for that plan in `plans`, `entries` or `votes`.

## 5. If anything fails
Write the step, what you saw, the phone and browser. The most likely failure points, because they have only run against a mock backend: the preview page at `/p/<key>` (Convex HTTP route), the hourly update (Convex scheduler), and the live subscription that refreshes the group page.
