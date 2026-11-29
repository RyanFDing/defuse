Note: where the brief says "nobody can tell why", these scripts say "nothing on the page says why", because small groups can still guess (docs/PRIVACY.md rows 1-3) and the product must not claim more than it does.

# Defuse demo scripts

Sample: https://www.rding.dev/defuse/#/sample
Simulator: https://www.rding.dev/defuse/#/sim
Self-playing version of part A (silent, captions are the spoken lines): https://www.rding.dev/defuse/launch/walkthrough/ . Its source is `launch/walkthrough/`; after the sample or simulator changes, re-shoot its frames with `node launch/walkthrough/shoot.mjs` (build and serve the site first), and `test/launch-walkthrough.test.ts` checks that every string it quotes is still in the app.

Before you record or present: open both pages once, tap "Reset the sample" on the sample page, and keep the phone at 390x844 if you can. Everything on screen is a sample run or the simulator. The people (Alex, Blake, Casey, Drew) are fictional, and prices, hours and walk times are estimates. The sample page is in-browser, so never say it connects real phones. The backend is deployed and one independent reviewer has run the flow end to end on it (`docs/DECISIONS.md`, "Live review"), but no real group has used it yet, so never say it has users or was tested with real friends.

## A. 90-second video

| Spoken line | What is on screen |
|---|---|
| "Somebody in your group chat can't afford the place everyone picked. Somebody else can't eat there. Neither wants to type it." | Slide 2 of the deck, or a plain group-chat mock with the cursor blinking. No Defuse yet. |
| "(For a serious allergy, still tell the group or the restaurant: Defuse can only filter what you tell it.)" | Same slide; the small line under the headline. |
| "Defuse. Plan the meetup. Keep the awkward part private." | Title card: Defuse, with the verb line. |
| "One link goes in the group chat. No account, no app." | https://www.rding.dev/defuse/#/sample opens. The banner reads "Sample run with a fictional group." Hold on it for a beat. |
| "Each person opens it on their own phone and answers privately: free times, how much they want to spend, foods they can't or won't eat, how far they'll walk." | Tap "A private view", then "Blake". Show Blake's answers and the line "Nobody else in the group sees this". |
| "The group only ever sees places that fit everyone. No names. No budgets. No reasons." | Tap "What the group sees". Scroll the places and the vote. Point at the line above the places: "Walk times and hours are estimates. Check before you go." |
| "Now the part with no words. A fourth person answers late, privately. Someone else changes one answer. The organiser taps Update." | Still on "What the group sees". Under "Later, more answers come in privately", tap "Skip ahead to the hour". |
| *(say nothing for three seconds)* | One place has been swapped for another. Hold on it. Let the green note show: "The page doesn't say why a place came or went." |
| "A place changed. Nothing on the page says why, or whose answer did it. Places change only after two people's answers change, and only on the hour. In small groups, people can sometimes still guess." | Same screen, then tap "A private view", then "Alex as organiser", to show the organiser's side for a second. |
| "The same planner also runs as an agent in a group chat. Here it is in the simulator: it texts each person once, privately, and posts only the places that fit everyone. Connecting it to iMessage needs a line." | Open https://www.rding.dev/defuse/#/sim. Tap "Play the sample conversation". Show the group thread and one private thread. |
| *(no words)* | In the group thread, point at "Options updated." and the new list; nothing in the group says why. |
| "That is a simulator. It runs in the simulator; iMessage hookup needs a line." | Hold on the simulator banner: "Simulator. ... not connected to iMessage." |
| "The sample is fictional people, in your browser. The live site is up and one independent reviewer has tested it, but no real group has used it yet. Try it: scan a code." | Deck slide 7: the two QR codes. |

## B. 3-minute stage demo

Open the sample page in one tab and the simulator in another. Have the deck on slide 4 as a fallback if the network fails.

| Spoken line | What is on screen |
|---|---|
| "Think of the last time a group picked a place and you went along. You don't have to say anything. That quiet is what Defuse is for." | Deck slide 2. No hands, no show of who. |
| "Plan the meetup. Keep the awkward part private." | Deck slide 1. |
| "This is the sample. It runs in your browser with a fictional group, so nothing here is a real person." | The sample page. Point at the banner: "Sample run with a fictional group." |
| "One link for the group chat. Each person answers on their own phone: free times, a spending band from free to any price, foods they can't or won't eat, diet, how far they'll walk. No account, no app." | Tap "A private view", then "Blake". Scroll Blake's answers. Point at "Nobody else in the group sees this". |
| "Nobody in the group sees anyone's answers. No names, no budgets, no reasons. Vote counts go to the organiser only." | Tap "What the group sees". Show the places and the vote. Point at the line above the places: "Walk times and hours are estimates. Check before you go." (spoken: "Walk times and hours are our estimates.") |
| "Before anything reaches the group it goes through a leak check. If the check can't run, nothing is shown. The page itself is built only from place names and fixed labels, so the check is a second line of defence." | Stay on the group view. Point to the footnote at the foot of the page: "Before anything goes to the group, we check it doesn't include anyone's private answers." |
| "Here is the moment. A fourth person answers late and privately. Another changes one answer. The organiser, Alex, taps Update." | Under "Later, more answers come in privately", tap "Skip ahead to the hour". |
| *(pause, no words, five seconds)* | One place is swapped for another. Keep the screen still. |
| "Drew never had to type 'no pizza' in the chat." | Same screen. |
| "One place changed. Nothing on the page says why. Places update only when the organiser taps Update, and only once at least two people's answers have changed, so it's harder to tell whose answer it was. In small groups, people can sometimes still guess." | Stay on the group view; then tap "A private view" and "Alex as organiser" to show that Update is the organiser's step. |
| "I'll be straight about the limits. In a group of two or three, people can sometimes guess. The site's operator can read answers. And a hidden allergy can't be filtered. We tell people this before they type anything." | Show the small print on a member's first screen ("The site's operator can read answers"), or the About page. Do not claim more than that. |
| "A plan deletes itself after seven days, and anyone can delete their own answers sooner. In the sample page, nothing leaves your browser." | Stay on the page. Point at the delete wording. |
| "We also built the same planner as a group-chat agent. In the simulator, it posts one intro in the thread, then texts each person privately, once." | Switch tabs to https://www.rding.dev/defuse/#/sim. Tap "Play the sample conversation". |
| "It asks time first, then spending, then food, one question at a time, and only if they reply. Then it posts up to three places that fit everyone, and takes votes by number or a thumbs up." | Watch the group thread fill in. Tap one private thread tab to show the private side. |
| "Say 'stop' anywhere and it stops. No texts between ten at night and eight in the morning. Nothing said privately reaches the group." | Show the private thread, then the group thread. |
| *(no words, in the simulator: Drew privately says "no dairy", Casey privately says she can't walk far; on the hour the group just gets "Options updated." and a new list)* | Point at "Options updated." in the group thread, then at Drew's private thread. Say nothing for three seconds. |
| "To be exact: this is a simulator. It runs in the simulator; iMessage hookup needs a line. It has not sent a real iMessage." | Hold on the simulator banner. |
| "It costs nothing to run, because the core needs no model. What would cost money is a relay line for real texts, about a hundred dollars a month, which is an estimate." | Deck slide 10. |
| "The sample is fictional people, in your browser. The live site is up and one independent reviewer has tested it, but no real group has used it yet. Scan to try it, and come find us if you want to be one of the three to five groups that test it." | Deck slide 7, then slide 11. Leave the QR codes up. |

## Do not say

- Anything that says it works in iMessage today.
- That real groups use it, or that it was tested with real friends. One independent reviewer ran the live flow; no real group has used it. The sample page itself is fictional.
- Any promise about what nobody can work out. Say "nothing on the page says why".
- The name of any competing app or company.
