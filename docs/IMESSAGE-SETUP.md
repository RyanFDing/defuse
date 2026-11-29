# Setting up Defuse in a group chat

**Status:** the agent runs in the simulator (`rding.dev/defuse/#/sim`) and in tests. It has not sent a real iMessage yet. These are the steps to connect it to a real line. Treat the first live try as a test with friends who know about it. Go through `docs/IMESSAGE-FIRST-SEND.md` (what the first real send must confirm) while you do it.

Both ways run the same agent with the same rules: one private text per person unless they reply, "stop" always works, nothing between 10 PM and 8 AM, and nothing anyone says privately reaches the group.

## Which way should I pick?

- **Way 1, a Mac you leave on.** Free. Pick this if you have a spare Mac and want to try it with friends. You will use Terminal.
- **Way 2, a relay line.** About $100 a month (see `docs/IMESSAGE-COSTS.md`). Pick this if there is no spare Mac, or the line must stay up on its own.
- Not sure? Start with Way 1. It costs nothing, and you can switch later.

## Before you start (Way 1)

Have these ready. Plan on 45 to 60 minutes the first time, most of it waiting for installs.

- A Mac that can stay on, awake and signed in. It should be on your home Wi-Fi, plugged in.
- A **new Apple ID just for Defuse**. Do not use your own. The agent reads the messages of whatever account is signed in on that Mac. Make one at appleid.apple.com.
- A new group chat for the test, with two or three friends who said yes, and a phone that is in it.
- The first names of everyone in the group, and their phone numbers.
- A yes from everyone. Paste this in the group first, in your own words if you like: "Want to try a planning bot for dinner? It texts each of you once, privately, about time, rough budget and food. The group only sees places that fit everyone. It runs on my Mac, so I could see your replies; I won't look. Text stop anytime. OK?"
- An admin password for the Mac (the installers ask for it).

---

## Way 1: a Mac you leave on (free)

**What does not work this way:** the agent cannot send tapbacks from a Mac. It just doesn't, rather than sending filler text. It only works in group chats you list. Friends on Android get plain texts, and group chats with Android members are SMS groups that Messages handles less reliably.

### How to use Terminal

Terminal is a plain window where you type or paste a line and the Mac does it.

1. Press **Cmd+Space**. A search box opens.
2. Type **Terminal** and press **Return**. A window opens with a blinking cursor.
3. To run a line from this page: copy it, click in the Terminal window, paste (**Cmd+V**), and press **Return**.
4. Wait until the cursor comes back on a new line. That means it finished. Then do the next line.

Run lines one at a time, in order. If you see a line starting with `error` in red or plain text, go to "Something went wrong" at the bottom.

### Step 1: make the Defuse Apple ID and sign in to Messages

1. Open **Messages** on the Mac.
2. Go to Messages > Settings > iMessage and sign in with the new Defuse Apple ID.
3. **You should see:** the Defuse Apple ID shown as signed in, with its email or number ticked under "You can be reached for messages at".

### Step 2: install git

Git is the tool that downloads the Defuse code.

1. Open Terminal and paste this, then press Return:
   ```
   xcode-select --install
   ```
2. A window asks to install the command line developer tools. Click **Install**, agree, and wait. It can take 10 minutes or more.
3. If it says "command line tools are already installed", you are done.
4. **Check:** paste `git --version` and press Return. **You should see** a line like `git version 2.39.5`. Any version number is fine.

### Step 3: install Node (version 22 or newer)

Node is what runs the agent.

1. Go to **nodejs.org** in your browser. Click the button marked **LTS** (long-term support). It must be version 22 or newer.
2. Open the downloaded file and click through the installer. It asks for your Mac password.
3. Quit Terminal (Cmd+Q) and open it again, so it notices the new install.
4. **Check:** paste `node --version` and press Return. **You should see** `v22.` or higher, for example `v22.11.0`. If it shows `v20` or lower, or "command not found", repeat the install with the LTS button.

### Step 4: let Terminal read messages (Full Disk Access)

Full Disk Access is a Mac setting that lets a program read protected files. The agent has to read the Messages database to see what people wrote, and the Mac blocks that until you allow it.

1. Open **System Settings** > **Privacy & Security** > **Full Disk Access**.
2. Click the **+** button (or find **Terminal** in the list), add **Terminal**, and turn its switch on. The Mac asks for your password.
3. When it says Terminal must quit, click **Quit & Reopen** (or quit Terminal with Cmd+Q and open it again).
4. **You should see** Terminal in the list with its switch on.

### Step 5: download Defuse

In Terminal, paste these four lines one at a time. Press Return after each and wait for the cursor to come back.

```
git clone https://github.com/RyanFDing/defuse.git
cd defuse
npm ci
npm run build:mac
```

- `git clone` makes a folder called `defuse` in your home folder. **You should see** `Cloning into 'defuse'...` and then `done.`
- `cd defuse` moves Terminal into that folder. Nothing is printed. Every later line must be run from inside this folder. If you close Terminal, open it again and run `cd defuse` first.
- `npm ci` downloads what the agent needs. It can take a few minutes. **You should see** a line like `added 100 packages`.
- `npm run build:mac` prepares the runner. **You should see** the prompt come back with no red error text.

### Step 6: add the Defuse Apple ID to the test chat

1. On your own phone, add the Defuse Apple ID (its email or number) to the test chat, not your usual group. Move to the real group only after every Must row in `docs/IMESSAGE-FIRST-SEND.md` is ticked.
2. Send any message in the group, so the group shows up on the Mac.
3. Check that the group appears in Messages on the Mac.

### Step 7: find the group's id

Paste this and press Return:

```
sqlite3 ~/Library/Messages/chat.db "SELECT guid, display_name FROM chat WHERE style = 43 ORDER BY ROWID DESC LIMIT 5;"
```

**You should see** up to five lines like `iMessage;+;chat123456789012345678|Friday dinner`. The part before the `|` is the group's id. Find your group by its name (some groups have no name, so the newest is listed first) and copy the id, everything before the `|`.

If you see "authorization denied" or "unable to open database", Full Disk Access (step 4) is not on yet. See "Something went wrong".

### Step 8: write the config file

The config file tells the agent which group to use and what to call people. It is a plain text file. You make it from the example.

1. In Terminal, paste this and press Return. It copies the example to a new file:
   ```
   cp imessage/mac/config.example.json imessage/mac/config.json
   ```
2. Open it in TextEdit. Paste this and press Return:
   ```
   open -e imessage/mac/config.json
   ```
3. Replace everything in the file with your own version of the example below. Make sure the file is plain text: in TextEdit choose **Format > Make Plain Text** (if you see "Make Rich Text" instead, it already is plain). Fancy quote marks break the file, and plain text keeps the straight ones.
4. Save with **Cmd+S** and close TextEdit.

Example (**all numbers here are fictional**; use your own group id and people):

```json
{
  "groups": ["iMessage;+;chat000000000000000000"],
  "names": {
    "+15105550101": "Alex",
    "+15105550102": "Blake",
    "+15105550103": "Casey"
  },
  "siteUrl": "https://www.rding.dev/defuse/",
  "stateDir": "state"
}
```

What each line means:

- `groups`: the group id from step 7, in straight double quotes, inside the square brackets. Only groups listed here are touched.
- `names`: one line per person in the group, phone number first, then the first name. The agent cannot read your contacts, so without a name it just says "Hi". Do not put a comma after the last person.
- `siteUrl` and `stateDir`: leave as they are.

Phone numbers must be written like **+15105551234**: a plus sign, the country code (1 for the US), then the number, with no spaces, dashes or brackets. Write each one the way Messages shows it for that person. Everyone in the group needs to be in `names`, and if someone appears in Messages by email address, write that email exactly instead.

Check the commas and quotes. A missing comma is the most common mistake. If the runner says "JSON" or "Unexpected token" when you start it, look for a missing comma or quote.

### Step 9: try it without sending anything

First, check the setup. Paste this and press Return:

```
node imessage/mac/dist/run.js --check
```

**You should see** a line like `✓ "Friday dinner": 3 people besides Defuse.` and then `Setup looks right.` It reads Messages and sends nothing. A line starting with `✗` says what to fix. If it says it can't read Messages, go back to step 4.

Then the dry run. Paste this and press Return:

```
node imessage/mac/dist/run.js --dry-run
```

**You should see** a line like `Defuse agent on this Mac (dry run: nothing is sent). Groups: 1. Model: off (plain reader).` Then the window waits, with no cursor. That is normal.

The first time, the Mac may pop up **"Terminal wants to control Messages"**. Click **OK** (or **Allow**). The agent needs this to send texts. A dry run does not send, but the question may still appear now or on the first live run.

Now, from your phone, text `defuse plan dinner friday` in the group. Within a few seconds Terminal prints `--- would send to ... ---` followed by the text the agent would send. Nothing is sent to anyone. Press **Ctrl+C** to stop.

If nothing shows up after 30 seconds, see "Something went wrong".

### Step 10: go live

Only do this once every person has replied yes. No answer is not a yes.

1. Keep the Mac awake. Easiest: use `caffeinate`, which holds the Mac awake while the runner runs. Paste:
   ```
   caffeinate -i node imessage/mac/dist/run.js
   ```
   You can also set System Settings > Displays or Battery to prevent sleeping when plugged in.
2. **You should see** `Defuse agent on this Mac. Groups: 1. Model: off (plain reader).` (no "dry run").
3. Leave the Terminal window open. Closing it stops the agent.
4. From your phone, text `defuse plan dinner friday` in the group, and go through `docs/IMESSAGE-FIRST-SEND.md` as you watch what happens.

### Step 11 (optional): smarter reading of free text

You can set a model key before starting. Any compatible endpoint works. In Terminal, in the same window you will run the agent from:

```
export OPENAI_API_KEY=...            # the key
export OPENAI_BASE_URL=...           # optional, the endpoint's /openai/v1 URL
export OPENAI_MODEL=...              # the model or deployment name
```

Replace each `...` with your own value, then start the agent in that window. The key lasts only for that window.

Without a key the agent uses its plain reader ("up to $15, no dairy, after 6" works fine). With a key, the model only reads one person's message into the same form fields. It never sees anyone else's answers and never writes what people read. It is capped at 40 calls per plan and 300 a day. If you set a key, tell friends that the text of their private replies also goes, one message at a time, to that model company.

### How the runner stays safe

- **It marks each message as handled before it sends replies.** If the Mac crashes or loses power in the middle of sending, the agent skips that message when it starts again instead of texting anyone twice. The cost: one reply may be lost. If a reply never arrived, text the group again.
- **A send that takes longer than 20 seconds is given up.** The line `[send failed]` is written in Terminal, and the agent moves on, so one stuck send cannot freeze everything. Nothing is retried, so that person may not get that text.
- **Tapbacks in private threads are ignored.** If someone puts a tapback on a private message, it is not read as an answer.
- **In the group, a like, heart or emphasis tapback on an option bubble counts as a vote** for that option. A dislike, a question mark or a laugh is not a vote. Taking a tapback off does not remove or change the vote.
- **An edited private text counts.** If someone edits a private answer on their phone, the agent reads the new words. Edits in the group are not re-read.
- **A dry run saves nothing.** The practice plan from step 9 is gone when you stop it, so the real plan in step 10 starts clean and everyone still gets their one private text.

### Where things are kept

`imessage/mac/state/runner.json` holds the plans, everyone's answers and the agent's memory on that Mac, saved in one step so a crash never keeps half of it. Only your Mac account can read the folder (owner-only permissions). Plans delete themselves after 7 days, checked hourly while the runner is on. Delete the folder to wipe the plans. The texts stay in Messages until you delete those conversations.

---

## Way 2: a relay line (about $100 a month)

**What you need:** an account with Sendblue, the iMessage relay service the adapter is written for (it supports group chats; `docs/IMESSAGE-COSTS.md` has the plans and prices: about $100 a month for one line), and the Convex backend (already deployed for `rding.dev/defuse`: project `defuse`; for your own copy, see the README). This way is more technical: you set values in a web dashboard, not Terminal. Plan on about an hour, plus the relay service's own sign-up time. If you are not the person who runs the backend, ask them to do steps 2 and 3.

**Checked against the relay's official code library** (`docs/IMESSAGE-RELAY-API.md`): how to send a private text and a group text, how a failed send looks, the group's member list, and the signing header. **Still unconfirmed until a live test:** whether the group feature is on your plan, which field names the sender in a group message, what a tapback looks like when it arrives, and whether a person who texts from an email address can be texted back. The adapter keeps all of these in one file, `src/agent/transports/sendblue.ts`, and `docs/IMESSAGE-FIRST-SEND.md` says how to check each one.

1. **Get a line** from the relay service and note its API key id, secret, and the line's number.
2. **Set the backend's environment** (Convex dashboard > your deployment > Settings > Environment Variables). The names must be typed exactly:
   - `SENDBLUE_API_KEY_ID`, `SENDBLUE_API_SECRET`, `SENDBLUE_FROM_NUMBER`: from step 1. If any of the first two is missing, the webhook answers 404.
   - `SENDBLUE_WEBHOOK_SECRET`: a random string of at least 24 characters. To make one, open Terminal (Cmd+Space, type Terminal, Return), paste `openssl rand -hex 24`, press Return, and copy the line it prints. Shorter than 24 and the webhook stays off.
   - `AGENT_KEY_SECRET`: a random string of at least 32 characters (`openssl rand -hex 32`, same way). The agent derives each plan's keys from it instead of storing them; without it the relay stays off. Keep it: changing it orphans plans already running.
   - `SITE_URL`: `https://www.rding.dev/defuse/`
   - `SENDBLUE_LOG_SHAPE` (optional, first run only): `1` logs each incoming webhook's field names and types, never its values. Remove it after the first run.
   - `SENDBLUE_SIGNING_SECRET` (optional, recommended): if you set a webhook secret in the relay's dashboard, put the same value here. Every incoming webhook must then carry it, on top of the secret in the URL.
   - `AGENT_NAMES` (optional): `{"+15105551234":"Alex", ...}` so the agent can greet people by name; without it, it says "Hi". Numbers are written like +15105551234.
3. **Point the relay's inbound webhook** at
   `https://<your-deployment>.convex.site/relay/sendblue?secret=<SENDBLUE_WEBHOOK_SECRET>` (for the deployed site, `<your-deployment>` is `calculating-dinosaur-33`). Replace `<SENDBLUE_WEBHOOK_SECRET>` with the exact string from step 2, with no spaces.
4. **Test with one friend first:** text the line "hi". It should answer. Then add the line to a small group chat and text `defuse plan dinner friday`. Go through `docs/IMESSAGE-FIRST-SEND.md`.
5. **Watch the logs** in the Convex dashboard for `[send failed]` or 400 responses (the relay returns 400 when over its sending limits).

**What degrades:** members on Android get plain texts and no tapbacks. When the relay sends the group's member list with a message (its library says group messages carry one), everyone in the group gets their one private text, as on a Mac. If the list is missing, the agent only knows people who have texted in the group, so someone who never speaks there won't get a private text.

---

## What other people in the chat will see

- **In the group:** a few messages from the agent: it says a plan has started, then shows the shared options, then the final plan after a vote. Nothing in the group names anyone or their limits, but in a small group, options that are all cheap can hint that someone has a tight budget.
- **Privately:** one private text each. That is all they get, unless they reply. If they reply, the agent answers.
- **Never:** nothing anyone says privately is repeated in the group. The agent doesn't text anyone between 10 PM and 8 AM unless they texted it first.
- **Stopping:** anyone can text **stop** to Defuse, in the group or privately. It confirms once, privately, deletes their answers from the plan, and never texts them again. Their texts stay on the Mac (or with the relay) until you delete that conversation. Delete it if they ask.
- **Who can see messages:** on Way 1, anyone who opens Messages on that Mac can read every private reply, budgets included. On Way 2, the relay company keeps copies under its own rules. Before you add Defuse, tell friends who has the Mac. If it's you, say so.
- **Android friends** get plain texts and no tapbacks.

---

## Something went wrong

| What you see | What to do |
|---|---|
| "unable to open database file", "authorization denied", or "operation not permitted" when you read the Messages database or start the runner | Full Disk Access is not on for Terminal. Do step 4 again, then quit Terminal completely (Cmd+Q) and open it again. |
| You text the group and nothing happens (no text in Terminal, no reply) | Usually the wrong group id. Redo step 7 and compare it with the one in `groups`, character by character. Also check that the group is listed in `groups` at all, and that the Defuse Apple ID is in that group and the Mac shows it. Only groups in `groups` are touched. |
| "Terminal wants to control Messages" popup | Click **OK** or **Allow**. |
| You clicked **Don't Allow** on that popup | Open System Settings > Privacy & Security > Automation > Terminal, and turn **Messages** on. Then stop the runner (Ctrl+C) and start it again. |
| `[send failed]` lines in Terminal | The text did not go out. Check that Messages is open and signed in to the Defuse Apple ID, that the group still exists, and that you answered the Automation popup. A send that takes more than 20 seconds is also logged this way. The agent does not retry it, so text the group again. |
| It worked, then stopped | The Mac probably went to sleep. Wake it, and start the runner with `caffeinate -i` (step 10) or turn off sleep. Messages that arrived while it slept are read when it wakes. |
| `Unexpected token` or another JSON error on start | A typo in `config.json`: a missing comma, a missing quote, or fancy curly quotes. Use plain text (Format > Make Plain Text) and compare with the example. |
| `command not found: node`, `npm` or `git` | Redo step 2 or 3, then quit and reopen Terminal. |
| `Cannot find module` or a missing `dist` folder | Run `cd defuse`, then `npm ci` and `npm run build:mac` again. You must be inside the `defuse` folder. |
| Relay: HTTP 400 on sends in the Convex logs | You are over the relay's sending limits (new contacts per hour or day). Wait an hour and try again. |
| Relay: 403 on the webhook | The `secret=` in the webhook URL does not match `SENDBLUE_WEBHOOK_SECRET`. Copy the value again with no spaces and re-enter the URL. |
| Relay: 404 on the webhook | The relay is not set up on the backend. `SENDBLUE_WEBHOOK_SECRET` is missing or under 24 characters, or `SENDBLUE_API_KEY_ID` is missing. Fix the environment variables. |
| Relay: texts arrive but nothing is sent back | `AGENT_KEY_SECRET` is missing (it must be 32+ characters). Set it. |

If you are stuck, stop the runner (Ctrl+C) and ask the person who runs it. Do not keep sending texts to the group to test.

---

## Stopping it

- Anyone: text **stop** to Defuse, in the group or privately. It confirms once, privately, deletes their answers from the plan, and never texts them again. Their texts stay on the Mac (or with the relay) until you delete that conversation. Delete it if they ask.
- The organiser: **cancel plan** in the group deletes everyone's answers for that plan.
- You: click the Terminal window and press **Ctrl+C** on the Mac (or quit Terminal), or remove the relay's webhook URL. To remove the Defuse Apple ID from the group, leave or remove it in Messages from your phone.
