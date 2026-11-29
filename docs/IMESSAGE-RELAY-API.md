# Sendblue API for the Defuse adapter

Read 2026-11-28 (PST). WebFetch was blocked (docs.sendblue.com did not resolve here). All details below come from WebSearch result text quoting those pages. The send-message JSON bodies for 1:1 and the reaction webhook were not seen; they are marked. Verify every field against a live delivery from the sandbox before relying on it.

## Base URL and auth
- Base URL: `https://api.sendblue.com` (seen in the send-reaction docs: `POST https://api.sendblue.com/api/send-reaction`). Source: https://docs.sendblue.com/api-v2/reactions/
- Auth headers: `sb-api-key-id` and `sb-api-secret-key`. Same source.

## Send 1:1 message
- Endpoint: `POST /api/send-message` and its JSON body (`number`, `content`, `from_number`): UNCONFIRMED. Not seen in any result this session; from memory only. Docs: https://docs.sendblue.com/getting-started/sending-messages/
- Reply to a specific message: `reply_to.message_handle` (seen for groups; 1:1 unconfirmed). Source: https://docs.sendblue.com/getting-started/groups/

## Send group message
- Endpoint: `POST /api/send-group-message` ("Send a message to a group of recipients (beta feature)"). Source: https://docs.sendblue.com/api/resources/groups/methods/send_message/
- Create a group: body has an array `numbers`, for example `"numbers": ["+19998887777", "+19998886666", "+19998885555"]`. Response returns `group_id`.
- Send to an existing group: `group_id` and `from_number` required. "Without this parameter, the message will fail to send."
- Body text field: one third-party skill page lists `content` and `media_url`; official body table not seen. `content` is UNCONFIRMED for groups.
- Reply to a group message: `reply_to.message_handle`.
- Membership changes: `/api/modify-group`; removing people is "scheduled" (not available). Source: https://docs.sendblue.com/getting-started/groups/
- Availability: "beta", "limited to select plans"; AI Agent plans "can only respond to group chats that the number has been added to — they cannot create new group chats."

## Send tapback
- `POST https://api.sendblue.com/api/send-reaction`, body fields `from_number`, `message_handle`, `reaction`. `reaction` takes a named reaction or exactly one emoji. Missing `message_handle` returns 400. Named values (third-party skill page, unconfirmed on official docs): love, like, dislike, laugh, emphasize, question. iMessage only. Source: https://docs.sendblue.com/api-v2/reactions/
- Use the received message's `message_handle`. `part_index` is an advanced override, leave it out.

## Inbound webhook
Source: https://docs.sendblue.com/getting-started/receiving-messages/ and https://docs.sendblue.com/getting-started/webhooks/
- Fields confirmed on the current receiving-messages page: `accountEmail`, `content`, `is_outbound` (true if sent, false if received), `status`, `error_code`, `message_handle`, `plan`, `group_id` ("empty string for non-group messages"), `sendblue_number`, `group_display_name`.
- Also appears in a payload sample: `media_url`, `date_sent`, `date_updated`, `from_number`, `to_number`, `number`. Meanings conflict between the older docs (https://www.sendblue.co/docs/inbound/) and a third-party sample. UNCONFIRMED; check which is the person and which is the line. One example shows `group_id` as `null` rather than an empty string: treat both as "not a group".
- `reply_to` object with `message_handle` is present when the message is a reply.
- Sender may be an Apple Account email, not a phone number. Docs warn not to derive a phone number from it.
- 1:1 message: `group_id` empty, `is_outbound: false`, sender in the number fields (unconfirmed which).
- Group message: same, with `group_id` set and `group_display_name`. The `group_id` returned by send-group-message "is the only way you will be able to correlate messages sent in a group to messages received from a group".
- Reaction (tapback received): payload shape NOT FOUND. Unconfirmed whether tapbacks arrive on the webhook at all. Ask Sendblue.
- Delivery: retried up to 3 times on 5xx; Sendblue waits 45 seconds for a response. Dedupe on `message_handle`.

## How a group is identified
By `group_id` plus the line (`from_number` / `sendblue_number`).

## How the bot learns it was added to a group
NOT FOUND. No "added to group" event was seen. The likely route is the first inbound message carrying a new `group_id`, which is unconfirmed. Defuse should treat the first group message (or a "plan ..." text) as the join and read `group_display_name`; ask Sendblue whether a member-added event exists.

## Webhook signature verification
NOT FOUND in the docs seen. Sendblue's webhook docs covered retries and idempotency only. Unconfirmed that any signing exists. Fallback to plan on: put a long random secret in the webhook URL path or query and reject mismatches. Ask Sendblue about a signing secret header.

## Rate limits
https://docs.sendblue.com/limits/ : limits differ for first-contact and replies. Blue Ocean: 15 new contacts per line per rolling 60 minutes, 50 per day (resets 3 AM ET). Over-limit sends return HTTP 400, not 429. AI Agent plan limits unconfirmed.

## Update 2026-11-28 17:20 PST: checked against the official SDK

The official TypeScript library, npm `sendblue` 3.24.2 (https://registry.npmjs.org/sendblue/-/sendblue-3.24.2.tgz, generated from the API spec), was read directly. It supersedes the search-result notes above where they differ.

- **Send 1:1, CONFIRMED** (`MessageSendParams`): `number` (required, "Recipient phone number in E.164 format"), `content`, `from_number` ("Required on free shared-line plans"), optional `media_url`, `send_style`, `status_callback`, `reply_to`, and an `Idempotency-Key` header. Still UNCONFIRMED: whether `number` may be an Apple ID email (the SDK says E.164; only `modify-group` mentions emails).
- **Send to group, CONFIRMED** (`GroupSendMessageParams`): `content` and `from_number` required, `group_id` for an existing group (or `numbers` to create one). Same response type as 1:1.
- **Response, PARTLY CONFIRMED** (`MessageResponse`): `status` is one of REGISTERED, PENDING, DECLINED, QUEUED, ACCEPTED, SENT, DELIVERED, READ, ERROR, UNKNOWN; `error_code`, `error_message`, `error_key` (e.g. `LINE_HOURLY_LIMIT_REACHED`, `LINE_DAILY_LIMIT_REACHED`, `OPTED_OUT`). Over the new-contact cap is HTTP 400 with status ERROR. The adapter treats HTTP errors and a 200 with ERROR or DECLINED as failures and logs only `error_key`.
- **Inbound sender, PARTLY CONFIRMED**: `from_number` is the sender, `number` is "from_number for inbound", `to_number` / `sendblue_number` is the line. UNCONFIRMED for group messages.
- **Group members, CONFIRMED field**: group webhooks carry `participants` ("List of participants for group messages"). The adapter uses it as the whole group (without the line's own number). UNCONFIRMED whether the line is in the list.
- **Received tapbacks, PARTLY CONFIRMED**: `is_reaction: true` on "positively identified inbound reaction additions or removals on supported V2 lines". No field names the target or the kind. The adapter never reads a reaction as an answer; it counts one as a vote only if `content` quotes an option bubble. UNCONFIRMED what `content` holds.
- **Webhook signing, CONFIRMED by search summary of https://docs.sendblue.com/security/**: a secret set in the dashboard arrives in the `sb-signing-secret` header as the plain value (no HMAC). The backend checks it when `SENDBLUE_SIGNING_SECRET` is set, on top of the URL secret.
- **Send reaction, CONFIRMED by search summary of the reactions page**: named values (`love`, `like`, ...) or "exactly one complete emoji"; a `-` prefix removes; iMessage only (SMS returns 422).

The full list of what the first live send must check is `docs/IMESSAGE-FIRST-SEND.md`.
