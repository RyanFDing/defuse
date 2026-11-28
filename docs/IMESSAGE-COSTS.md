# iMessage relay costs and pick

Read 2026-11-28 (PST). Method note: WebFetch could not reach these sites (docs.sendblue.com did not resolve in this sandbox). Everything below comes from WebSearch result text, not from reading the pages directly. Vendor pricing pages were NOT read directly. Re-check each link before paying. Nothing was signed up for.

## Comparison

| Service | Groups | Tapbacks | Inbound webhooks | Monthly | Per message | Link (read 2026-11-28, via search text) |
|---|---|---|---|---|---|---|
| Sendblue | Yes, beta: "Send a message to a group of recipients (beta feature)"; inbound `group_id` field. AI Agent plans "can only respond to group chats that the number has been added to" (cannot create groups; creating needs Blue Ocean). Docs also say group API is limited to select plans: unconfirmed which | Send: `POST /api/send-reaction`. Receive: unconfirmed | Yes (retries 3x on 5xx, 45s timeout) | $100 per line (AI Agent plan), via third-party blogs; official page says "from $100 per line" | None on AI Agent plan ("unlimited messaging" per third-party blog). Unconfirmed on official page | https://www.sendblue.com/api , https://docs.sendblue.com/getting-started/groups/ , https://getkanal.com/blog/sendblue-pricing |
| Blooio | Yes per press release ("group chats in the API"); multi-recipient send returns `group_id`, `group_created`. Inbound group fields unconfirmed | Event `message.reaction` listed by a Blooio integration page. Send: unconfirmed | Yes, HMAC-SHA256 signed | Conflicting: "$39/month" (Blooio pricing page, dedicated number) vs "$98/mo" (press release) vs shared-number starter plan. Unconfirmed | None ("does not charge per message"); SMS fallback billed at Twilio rates | https://blooio.com/integrations/api/pricing , https://docs.blooio.com/guides/message-sending |
| LoopMessage | Not found | Not found | Not confirmed | "$59.99/mo" (Light) per comparison sites, mostly from competitor Blooio; free sandbox; needs DUNS number and Apple ID per one source. Unconfirmed | Not found | https://blooio.com/compare/blooio-vs-loopmessage (competitor page) |
| BlueBubbles (self-hosted) | Yes, by chat GUID; add/remove participant, rename | Yes, but needs the Private API | Yes (webhooks out, REST in; password check) | $0 software; needs a Mac that stays on | None | https://docs.openclaw.ai/channels/bluebubbles/index.html (third-party integration doc, not BlueBubbles' own) |
| Mac + AppleScript + chat.db | See below | Receive: readable in chat.db. Send: not via AppleScript | No, you poll the database | $0 plus the Mac | None | General knowledge, no page read this session: unconfirmed |

Other names seen in search results, not checked: Linq, ZeroSettle, Dial, Claw Messenger, Project Blue.

## Pick: Sendblue, AI Agent plan, one line

Why: it is the only service where I found the group send endpoint, inbound `group_id`, a reaction endpoint, an inbound webhook and a rate-limits page, all in official docs URLs. The AI Agent plan is inbound-first, which matches "someone adds the Defuse number to a group". Blooio may be cheaper ($39 to $98) but I could not confirm its inbound group or reaction payload fields, so an adapter would be guesswork. If Ryan wants the cheaper line, open Blooio's docs and re-run this comparison first.

Risks to settle before paying (email Sendblue, ask in writing):
1. Is the group API available on the $100 AI Agent plan? Docs say "limited to select plans", other text says AI Agent plans can answer groups they were added to. Conflicting.
2. Do inbound group messages and reactions arrive on the webhook, with what fields (see IMESSAGE-RELAY-API.md).
3. Sendblue's terms of service were not found. Its safety blog discourages "mass unsolicited marketing blasts"; Defuse texts only people in a group that added it, one message each, which fits, but read the terms.
4. Rate limits: the docs page (https://docs.sendblue.com/limits/) gives Blue Ocean new-contact caps of 15 per line per rolling hour and 50 per day. Over-limit sends return HTTP 400, not 429. AI Agent plan caps are unconfirmed, apart from "up to 1,000 inbound contacts a day per line" (third-party blog).

Dedicated line: yes, Sendblue assigns a number per line. Free tier: sandbox with a shared number and 10 verified contacts, no outbound (third-party blog). Whether groups work in the sandbox is unconfirmed. SMS fallback: Sendblue advertises "automatic SMS fallback for non-Apple users" (vendor marketing). Group SMS fallback behaviour is unconfirmed; assume Android members may not receive group messages or tapbacks.

## Free option: a Mac signed in to Messages

From general knowledge, not from a page read today (unconfirmed):
- Send: AppleScript driving Messages.app. Can message an existing chat or a handle; it cannot create a new unnamed group chat, and the group must already exist for it to find it.
- Receive: read `~/Library/Messages/chat.db` (SQLite) by polling. Needs Full Disk Access for the process reading it. Tapbacks show up as rows in the message table (associated message fields).
- Cannot send tapbacks through AppleScript. Macros exist only through UI scripting or the BlueBubbles Private API.
- The Mac must stay on, awake, signed in, with an Apple ID; macOS updates can change the database layout.
- Apple's own terms on automated use were not checked.

## Expected monthly cost (relay only; excludes model calls)

(a) Ryan testing with 1-2 friend groups: $100 for one Sendblue line, if the plan allows groups. Before that the free sandbox may cover it (10 verified contacts, shared number; groups there unconfirmed). Two groups of 5 are about 10 people, so the sandbox may fit exactly.
(b) 50 student groups a month: still one line, $100, if the 1,000-inbound-contacts-per-day cap holds (50 groups x about 6 people = about 300 people a month). Whether one line's number sustains that many groups is unconfirmed. Budget $100 to $200 (two lines) as a margin. Blooio at $39 to $98 and the Mac option at $0 are the cheaper alternatives, with the caveats above.
