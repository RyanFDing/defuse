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

/** A phone number reduced to its digits (US numbers without the leading 1), so "+1 (510) 555-0001" and "5105550001" match. Emails lowercased. */
export function sameHandle(a: string, b: string): boolean {
  const n = (s: string) => {
    if (s.includes("@")) return s.trim().toLowerCase();
    const d = s.replace(/\D/g, "");
    return d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  };
  const x = n(a);
  return !!x && x === n(b);
}
