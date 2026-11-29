// Tapbacks that arrive as plain text. A member on SMS (or Android) who taps back on a bubble sends the group a text like
// `Liked “2. Cheese Board, open till 9…”`, and a relay may forward an iMessage tapback the same way. Read as text, that
// would be misread as an answer or a vote for the number in the quote, so the transports turn it into a reaction here,
// or drop it. Only the forms phones actually write are matched, so an answer like `Loved "Dune", hated "Tenet"` is kept.

export interface TextReaction { remove: boolean; quoted: string; /** like, love or emphasize: the only kinds that count as a vote */ positive: boolean }

const OPEN = `[“"]`;
const CLOSE = `[”"]`;
const BODY = `([^“”"]{2,})`; // the quoted bubble, with no quote marks inside it
const ADD = new RegExp(`^(loved|liked|disliked|laughed at|emphasi[sz]ed|questioned|reacted\\s+(\\p{Extended_Pictographic}[\\uFE0F\\u200D\\p{Extended_Pictographic}]*)\\s+to)\\s+${OPEN}${BODY}${CLOSE}$`, "iu");
const REMOVE = new RegExp(`^removed\\s+(?:an?\\s+)?(?:like|heart|dislike|laugh|exclamation|question mark|emphasis|\\p{Extended_Pictographic}\\uFE0F?)\\s+from\\s+${OPEN}${BODY}${CLOSE}$`, "iu");
const POSITIVE_EMOJI = /^(👍|❤️|❤|‼️|‼|🔥|😍|🙌|💯)/u;

/** A tapback written out as text, or null for an ordinary message. */
export function reactionFromText(text: string): TextReaction | null {
  const t = text.trim();
  const r = REMOVE.exec(t);
  if (r) return { remove: true, quoted: r[1], positive: false };
  const a = ADD.exec(t);
  if (!a) return null;
  const verb = a[1].toLowerCase();
  const positive = /^(loved|liked|emphasi[sz]ed)$/.test(verb) || (!!a[2] && POSITIVE_EMOJI.test(a[2]));
  return { remove: false, quoted: a[3], positive };
}

/** What the agent sent with a ref (option bubbles), so a quoted tapback can be matched back to it. Kept short. */
export interface SentRef { chat: string; text: string; ref: string }
const BOOK_SIZE = 60;
const norm = (s: string) => s.replace(/(?:…|\.\.\.)\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();

export function remember(book: SentRef[], chat: string, text: string, ref: string): SentRef[] {
  book.push({ chat, text, ref });
  if (book.length > BOOK_SIZE) book.splice(0, book.length - BOOK_SIZE);
  return book;
}

/**
 * The ref of the bubble a quoted tapback points at, newest first. The quote is often cut short with "…", so it matches
 * on the start; a quote too short to tell bubbles apart (under 8 characters) matches nothing.
 */
export function lookup(book: SentRef[], chat: string, quoted: string): string | null {
  const q = norm(quoted);
  if (q.length < 8) return null;
  for (let i = book.length - 1; i >= 0; i--) {
    const e = book[i];
    if (e.chat === chat && norm(e.text).startsWith(q)) return e.ref;
  }
  return null;
}

/**
 * One spelling per person, so "+1 (510) 555-0002" and "+15105550002" are the same member, the same private thread and
 * the same "stop". Phones become E.164: a leading + keeps its country code; 10 digits are taken as US (+1); 11 digits
 * starting with 1 as US too. Emails are lowercased. Anything else (a name, a short code) returns "".
 */
export function canonicalHandle(h: string): string {
  const t = h.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return t.toLowerCase();
  if (!/^\+?[\d\s().-]+$/.test(t)) return "";
  const d = t.replace(/\D/g, "");
  if (t.startsWith("+")) return d.length >= 8 && d.length <= 15 ? "+" + d : "";
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d.startsWith("1")) return "+" + d;
  return "";
}

export function sameHandle(a: string, b: string): boolean {
  const x = canonicalHandle(a);
  return !!x && x === canonicalHandle(b);
}
