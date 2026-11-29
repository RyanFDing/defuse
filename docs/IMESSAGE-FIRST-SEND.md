# What the first real send must confirm

Nothing here has been checked on a real line. The agent runs in the simulator and in tests; the Mac runner has run only against a fake `chat.db` in a dry run. Until every **Must** row below is ticked on a real phone, nothing public may say the agent works in iMessage (`IMESSAGE.md`).

Do the first run with two or three friends who agreed to it, in a new group chat made for the test. Keep the Terminal (Mac) or the Convex logs (relay) open. For each row, write down what you saw next to it and commit the file.

## Both ways

| # | Must | How to check | If it fails |
|---|---|---|---|
| B1 | The group intro arrives once, in the group, as separate bubbles | Text `defuse plan dinner friday` in the group | Mac: the group's id in `groups`. Relay: the webhook URL and secret |
| B2 | Each member gets exactly one private text, about a minute later, from the same line | Every phone in the test | Note who got none or two |
| B3 | A member who doesn't reply gets nothing more, ever, for that plan | Leave one person silent for an hour | Stop the test: that is a consent bug |
| B4 | A private reply ("up to $15, no dairy, after 6") is answered privately and never shows in the group | Read the group thread on every phone | Stop the test |
| B5 | `stop` privately gets one confirmation and then silence | One person texts `stop` | Stop the test |
| B6 | Options show in the group; the plan link is alone in its own bubble and shows as a card | Organiser texts `defuse go` | Note how the link looks |
| B7 | A vote by number (`2`) counts | Each person texts a number | Compare with the organiser's status |
| B8 | A tapback on an option bubble counts as a vote; taking it off changes nothing | Like an option bubble | See M3 / R5 |
| B9 | A tapback on a **private** text is not read as an answer | Like the agent's private text, then check the plan page shows no change | Stop the test |
| B10 | Nothing is sent between 10 PM and 8 AM to anyone who hasn't texted in that window | Start a plan at 9:58 PM | Note the time of each text |
| B11 | An Android or SMS member gets plain texts that read well, and their tapback ("Liked “2. …”") is a vote or ignored, never an answer | One friend on Android | Note what their phone shows |

## Way 1: a Mac (only a real Mac can confirm these)

Run `node imessage/mac/dist/run.js --check` first: it confirms the group is found and counts its members without sending anything.

| # | Must | Why it is unconfirmed |
|---|---|---|
| M1 | `send … to chat id "<guid>"` reaches the group | AppleScript was never run; the guid form from `chat.db` is assumed to be what Messages accepts |
| M2 | `send … to participant "<number>" of (1st account whose service type = iMessage)` reaches a person who has never texted the Defuse Apple ID | Sending to a new participant from AppleScript was never tried |
| M3 | A tapback in the group shows up in `chat.db` with `associated_message_type` 2000-2006 and `associated_message_guid` = `p:0/<guid of our bubble>`, and our own sent bubble shows up with that guid and the same text | The vote-by-tapback path matches our bubble by its exact text; if Messages changes the text (smart quotes, link previews) the vote is dropped |
| M4 | Newer macOS: messages with empty `text` decode from `attributedBody` | The decoder is tested on hand-built blobs, not a real one |
| M5 | The "Terminal wants to control Messages" prompt appears once; after Allow, sends work | macOS automation permission |
| M6 | An SMS member (green bubble) is texted privately through the SMS account | Needs Text Message Forwarding from an iPhone; untested |
| M7 | A send that hangs is cut off after 20 seconds and logged as `[send failed] … timed out` | Timeout tested only in code review |
| M8 | Restarting the runner mid-plan replays nothing and loses at most the replies of the message it was on | Tested on a fake `chat.db` only |
| M9 | A private answer edited on the phone (long-press > Edit) reaches the agent with the **edited** words, once | The reader assumes `text`/`attributedBody` hold the edited version and `date_edited` is set; tested on a fake `chat.db` only |

## Way 2: the relay (Sendblue)

Field names are from the relay's official library (npm `sendblue` 3.24.2); see `docs/IMESSAGE-RELAY-API.md`. These are still unconfirmed and live in `src/agent/transports/sendblue.ts`:

For the first run, set `SENDBLUE_LOG_SHAPE=1` in the Convex environment. Each webhook then logs `[webhook shape] {…}`: its field names and types, with every value removed (numbers show as `phone`, the line as `line`, text as `string(<length>)`). That settles R2, R3 and R5 without anyone's words in the logs. Remove the variable afterwards.

| # | Must | What to look at |
|---|---|---|
| R1 | Group messages are on the plan (the group API is "beta, limited to select plans") | B1 works at all |
| R2 | In a group message, `from_number` is the person who wrote it, not the line | Convex logs, or the agent greeting the right person |
| R3 | Group webhooks carry `participants`, and whether the line's own number is in it | `[webhook shape]`: is `participants` there, and does it contain `line`? |
| R4 | The `group_id` in the webhook is the one `send-group-message` accepts | B1 reply lands in the same group |
| R5 | What a received tapback looks like: `is_reaction: true`, and what `content` holds (quoted text or empty). Only a quoted-text tapback can count as a vote today | Like an option bubble, read its `[webhook shape]` (`is_reaction`, `content:string(n)`) |
| R6 | A person whose sender is an Apple ID email can be texted back with `number` = that email | One friend texting from an email address |
| R7 | A failed send comes back as HTTP 400 or as 200 with `status: "ERROR"`, and the log line shows `error_key` | Convex logs show `[send failed] … <key>` |
| R8 | The webhook carries `sb-signing-secret` when a secret is set in the dashboard | Set `SENDBLUE_SIGNING_SECRET`; a webhook still gets through |
| R9 | Tapbacks (`👀`, `✅`) sent with `send-reaction` appear on the right message | Watch for them after a vote |
| R10 | The relay's retries (up to 3 on 5xx) don't double a reply | Every reply appears once |
| R11 | The relay honours `Idempotency-Key` (a second request with the same key sends nothing). Today only a 429 is retried; once this is confirmed, timeouts, dropped connections and 5xx can be retried too (`retryable` in `sendblue.ts`) | Ask the relay, or send the same request twice by hand with one key to a test number |

## After the run

- Write the results in this file and move confirmed rows' notes into `docs/IMESSAGE-RELAY-API.md` (relay) or the comments in `src/agent/transports/mac.ts` (Mac).
- Only after B1-B11 pass may the wording change from "runs in the simulator; iMessage hookup needs a line".
