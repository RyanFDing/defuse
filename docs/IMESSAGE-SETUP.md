# Setting up Defuse in a group chat

**Status:** the agent runs in the simulator (`rding.dev/defuse/#/sim`) and in tests. It has not yet sent a real iMessage. These are the steps to connect it to a real line. Pick one of the two ways.

Both ways run the same agent with the same rules: one private text per person unless they reply, "stop" always works, nothing between 10 PM and 8 AM, and nothing anyone says privately reaches the group.

---

## Way 1: a Mac you leave on (free)

**What you need:** a Mac that stays on and awake, signed in to Messages with an Apple ID that is **only for Defuse** (make a new one; don't use your own, because the agent reads that account's messages). Node 22 or newer.

**What doesn't work this way:** the agent can't send tapbacks from a Mac (it just doesn't, rather than sending filler text). It only works in group chats you list. Friends on Android get plain texts, and group chats with Android members are SMS groups that Messages handles less reliably.

1. **Make the Defuse Apple ID** and sign in to Messages on the Mac with it (Messages → Settings → iMessage).
2. **Give Terminal permission to read messages:** System Settings → Privacy & Security → Full Disk Access → turn on Terminal (or iTerm). Quit and reopen Terminal.
3. **Get the code:**
   ```
   git clone https://github.com/RyanFDing/defuse.git
   cd defuse
   npm ci
   npm run build:mac
   ```
4. **Add the Defuse Apple ID to your group chat** from your own phone (it's just a contact). Send any message in the group so it shows up on the Mac.
5. **Find the group's id.** In Terminal:
   ```
   sqlite3 ~/Library/Messages/chat.db "SELECT guid, display_name FROM chat WHERE style = 43 ORDER BY ROWID DESC LIMIT 5;"
   ```
   Copy the `guid` of your group (it looks like `iMessage;+;chat123456789…`).
6. **Write the config:** copy `imessage/mac/config.example.json` to `imessage/mac/config.json`. Put the group's guid in `groups`, and everyone's first name in `names` (the agent can't read your contacts). Phone numbers are written like `+15105551234`.
7. **Try it without sending anything:**
   ```
   node imessage/mac/dist/run.js --dry-run
   ```
   In the group, text `defuse plan dinner friday`. The Terminal shows what the agent *would* send. Press Ctrl+C to stop.
8. **Go live** (only after everyone in the group has agreed to try it):
   ```
   node imessage/mac/dist/run.js
   ```
   Keep the Mac awake (System Settings → Displays/Battery → prevent sleeping, or run `caffeinate -i node imessage/mac/dist/run.js`).
9. **Optional, smarter reading of free text:** set a model key before starting. Any OpenAI-compatible endpoint works:
   ```
   export OPENAI_API_KEY=...            # the key
   export OPENAI_BASE_URL=...           # optional, e.g. your Azure OpenAI endpoint's /openai/v1 URL
   export OPENAI_MODEL=gpt-4o-mini      # the model or deployment name
   ```
   Without a key the agent uses its plain reader ("up to $15, no dairy, after 6" works fine). With a key, the model only reads one person's message into the same form fields; it never sees anyone else's answers and never writes what people read. Capped at 40 calls per plan and 300 a day.

**Where things are kept:** `imessage/mac/state/` holds the plans, everyone's answers and the agent's memory on that Mac. Only your Mac account can read the folder (owner-only permissions). Plans delete themselves after 7 days, checked hourly while the runner is on; delete the folder to wipe everything.

---

## Way 2: a relay line (about $100 a month)

**What you need:** an account with an iMessage relay that supports group chats (see `docs/IMESSAGE-COSTS.md`; the pick is Sendblue), and the Convex backend (already deployed for `rding.dev/defuse`: project `defuse`; for your own copy, see the README).

**Unconfirmed until a live test** (`docs/IMESSAGE-RELAY-API.md`): the exact body for 1:1 sends, whether tapbacks arrive on the webhook, whether the group API is on the plan, and which webhook field is the sender. The adapter keeps these in one file: `src/agent/transports/sendblue.ts`.

1. **Get a line** from the relay and note its API key id, secret, and the line's number.
2. **Set the backend's environment** (Convex dashboard → your deployment → Settings → Environment Variables):
   - `SENDBLUE_API_KEY_ID`, `SENDBLUE_API_SECRET`, `SENDBLUE_FROM_NUMBER`
   - `SENDBLUE_WEBHOOK_SECRET`: a random string of at least 24 characters (for example the output of `openssl rand -hex 24`); shorter, and the webhook stays off
   - `AGENT_KEY_SECRET`: a random string of at least 32 characters (`openssl rand -hex 32`). The agent derives each plan's keys from it instead of storing them; without it the relay stays off. Keep it: changing it orphans plans already running.
   - `SITE_URL`: `https://www.rding.dev/defuse/`
   - `AGENT_NAMES` (optional): `{"+15105551234":"Alex", ...}` so the agent can greet people by name; without it, it says "Hi".
3. **Point the relay's inbound webhook** at
   `https://<your-deployment>.convex.site/relay/sendblue?secret=<SENDBLUE_WEBHOOK_SECRET>` (for the deployed site, `<your-deployment>` is `calculating-dinosaur-33`)
4. **Test with one friend first:** text the line "hi". It should answer. Then add the line to a small group chat and text `defuse plan dinner friday`.
5. **Watch the logs** in the Convex dashboard for `[send failed]` or 400 responses (the relay returns 400 when over its sending limits).

**What degrades:** members on Android get plain texts and no tapbacks. The relay only tells the agent about people who text in the group, so someone who never speaks there won't get a private text (that is also the most respectful default).

---

## Stopping it

- Anyone: text **stop** to Defuse, in the group or privately. It confirms once, privately, deletes their answers, and never texts them again.
- The organiser: **cancel plan** in the group deletes everyone's answers for that plan.
- You: Ctrl+C on the Mac, or remove the relay's webhook URL.
