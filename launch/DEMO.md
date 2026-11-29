Note: where the brief says "nobody can tell why", these scripts say "nothing on the page says why", because small groups can still guess (docs/PRIVACY.md rows 1-3) and the product must not claim more than it does.

# Defuse demo scripts

Sample: https://www.rding.dev/defuse/#/sample
Simulator: https://www.rding.dev/defuse/#/sim
Self-playing version of part A (silent, captions are the spoken lines): https://www.rding.dev/defuse/launch/walkthrough/ . Its source is `launch/walkthrough/`; after the sample or simulator changes, re-shoot its frames with `node launch/walkthrough/shoot.mjs` (build and serve the site first), and `test/launch-walkthrough.test.ts` checks that every string it quotes is still in the app.

Before you record or present: open both pages once, tap "Reset the sample" on the sample page, and keep the phone at 390x844 if you can. Everything on screen is a sample run or the simulator. The people (Alex, Blake, Casey, Drew) are fictional, and prices, hours and walk times are estimates. The sample page is in-browser, so never say it connects real phones. The backend is deployed and one independent reviewer has run the flow end to end on it (`docs/DECISIONS.md`, "Live review"), but no real group has used it yet, so never say it has users or was tested with real friends.

## A. 90-second video

The same beats, timings and words as the self-playing walkthrough (`launch/walkthrough/index.html`; `test/launch-walkthrough.test.ts` keeps them in step).

| Time | Spoken line | What is on screen |
|---|---|---|
| 0:00 | "Somebody in your group chat can't afford the place everyone picked. Somebody else can't eat there. Neither wants to type it." | Deck slide 2, or a plain group-chat mock. A group chat. Someone starts to reply, then deletes it. |
| 0:09 | "Defuse. Plan the meetup. Keep the awkward part out of the group chat." | Title card. |
| 0:13 | "One link goes in the group chat. No account, no app." | Open https://www.rding.dev/defuse/#/sample. The sample page opens. Its banner: “Sample run with a fictional group.” |
| 0:18 | "Each person answers privately, on their own phone: free times, spending, foods they can't or won't eat, walking. For a serious allergy, also tell the group or the place." | Tap "A private view", then "Blake". Blake's private view: “Nobody else in the group sees this.” Blake said up to $10, and peanuts and tree nuts. |
| 0:27 | "The group only sees places that fit everyone. No names. No budgets. No reasons." | Tap "What the group sees". Scroll the places and the vote. What the group sees: the places and a vote. “Walk times and hours are estimates.” |
| 0:33 | "Now the part with no words. A fourth person answers late, privately. Someone else changes one answer. The organiser taps Update." | Under "Later, more answers come in privately", tap "Skip ahead to the hour". Later that day: “Skip ahead to the hour.” |
| 0:41 | *(no words; caption: Café Milano is in. Sliver Pizzeria is out.)* | Three seconds, no words. Café Milano is new on the list; Sliver Pizzeria is gone. |
| 0:45 | "A place changed. Nothing on the page says why, or whose answer did it." | Scroll up to the green note. “The page doesn't say why a place came or went. In a group this small, people can sometimes still guess.” |
| 0:51 | "Places change only after two people's answers change, and only on the hour. In small groups, people can sometimes still guess." | Tap "A private view", then "Alex as organiser". A private view, Alex as organiser: only the organiser sees how many have answered. |
| 0:58 | "The same planner also runs as an agent in a group chat. Here it is in the simulator: it texts each person privately, and posts only places that fit everyone. Connecting it to iMessage needs a line." | Open https://www.rding.dev/defuse/#/sim and tap "Play the sample conversation". The simulator. Its banner: “it is not connected to iMessage.” |
| 1:10 | *(no words; caption: The group just sees “Options updated.”)* | Tap "Group chat". No words. The group thread just says “Options updated.” Nothing says why. |
| 1:15 | *(no words; caption: Drew's “no dairy” stays private.)* | Tap "Drew ↔ Defuse". Drew's private thread: “no dairy” stayed here. |
| 1:19 | "That's a simulator. It hasn't sent a real iMessage." | The simulator banner again. |
| 1:22 | "The sample's people are made up. The live site is up; no real group has used it yet. Scan a code to try it." | Deck slide 7. Two QR codes: the site and the group-chat simulator. |

## B. 3-minute stage demo

Open the sample page in one tab and the simulator in another. Have the deck on slide 4 as a fallback if the network fails.

| Spoken line | What is on screen |
|---|---|
| "Think of the last time a group picked a place and you went along. You don't have to say anything. That quiet is what Defuse is for." | Deck slide 2. No hands, no show of who. |
| "Plan the meetup. Keep the awkward part out of the group chat." | Deck slide 1. |
| "This is the sample. It runs in your browser with a fictional group, so nothing here is a real person." | The sample page. Point at the banner: "Sample run with a fictional group." |
| "One link for the group chat. Each person answers on their own phone: free times, a spending band from free to any price, foods they can't or won't eat, diet, how far they'll walk. No account, no app." | Tap "A private view", then "Blake". Scroll Blake's answers. Point at "Nobody else in the group sees this". |
| "Nobody in the group sees anyone's answers. No names, no budgets, no reasons. Vote counts go to the organiser only." | Tap "What the group sees". Show the places and the vote. Point at the line above the places: "Walk times and hours are estimates. Check before you go." (spoken: "Walk times and hours are our estimates.") |
| "Here is the moment. A fourth person answers late and privately. Another changes one answer. The organiser, Alex, taps Update." | Under "Later, more answers come in privately", tap "Skip ahead to the hour". |
| *(pause, no words, five seconds)* | One place is swapped for another. Keep the screen still. |
| "Drew never had to type 'no pizza' in the chat." | Same screen. |
| "One place changed. Nothing on the page says why. Places change only after two people's answers change, so it's harder to tell whose. In small groups, people can sometimes still guess." | Stay on the group view; then tap "A private view" and "Alex as organiser" to show that Update is the organiser's step. |
| "The limits: in a group of two or three, people can sometimes guess. The site's operator can read answers. A hidden allergy can't be filtered. The app says all three: the operator line on the first screen, the small-group warning before the first question, and the allergy line on the food question." | Show the small print on a member's first screen ("The site's operator can read answers"), or the About page. Do not claim more than that. |
| "A plan deletes itself after seven days, and anyone can delete their own answers sooner. In the sample page, nothing leaves your browser." | Stay on the page. Point at the delete wording. |
| "We also built the same planner as a group-chat agent. In the simulator, it posts one intro in the thread, then texts each person privately, once." | Switch tabs to https://www.rding.dev/defuse/#/sim. Tap "Play the sample conversation". |
| *(no words, in the simulator: Drew privately says "no dairy", Casey privately says she can't walk far; on the hour the group just gets "Options updated." and a new list)* | Point at "Options updated." in the group thread, then at Drew's private thread. Say nothing for three seconds. |
| "It runs in the simulator; iMessage hookup needs a line. It has never sent a real text." | Hold on the simulator banner. |
| "The web link costs nothing to run: free hosting, and the core needs no model. A relay line for real texts would cost about a hundred dollars a month, an estimate." | Deck slide 10. |
| "The sample's people are made up, and it runs in your browser. The live site is up and one independent reviewer has tested it, but no real group has used it yet. Scan to try it, and come find us if you want to be one of the three to five groups that test it." | Deck slide 7, then slide 11. Leave the QR codes up. |

## Do not say

- Anything that says it works in iMessage today.
- That real groups use it, or that it was tested with real friends. One independent reviewer ran the live flow; no real group has used it. The sample page itself is fictional.
- Any promise about what nobody can work out. Say "nothing on the page says why".
- The name of any competing app or company.
- Don't scroll the simulator's updated list on stage: it still shows a pizza place after Drew's private "no dairy". The filter keeps it because the place lists a vegan option, but a room reads it as a miss (`docs/lanes/D6.md`). Point at "Options updated." and Drew's thread only.
