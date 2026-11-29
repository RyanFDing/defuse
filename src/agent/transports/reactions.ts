// Tapbacks that arrive as plain text. A member on SMS (or Android) who taps back on a bubble sends the group a text like
// `Liked “2. Cheese Board, open till 9…”`, and a relay may forward an iMessage tapback the same way. Read as text, that
// would be misread as an answer or a vote for the number in the quote, so the transports turn it into a reaction here,
// or drop it.

export interface TextReaction { remove: boolean; quoted: string }

const OPEN = `[“"'‘]`;
const CLOSE = `[”"'’]`;
const ADD = new RegExp(`^(?:loved|liked|disliked|laughed at|emphasi[sz]ed|questioned|reacted\\s+\\S+\\s+to|\\p{Extended_Pictographic}\\uFE0F?\\s+to)\\s+${OPEN}([\\s\\S]+?)${CLOSE}\\s*$`, "iu");
const REMOVE = new RegExp(`^removed\\s+(?:an?\\s+)?\\S+(?:\\s+\\S+)?\\s+from\\s+${OPEN}([\\s\\S]+?)${CLOSE}\\s*$`, "iu");

/** A tapback written out as text, or null for an ordinary message. */
export function reactionFromText(text: string): TextReaction | null {
  const t = text.trim();
  const r = REMOVE.exec(t);
  if (r) return { remove: true, quoted: r[1] };
  const a = ADD.exec(t);
  return a ? { remove: false, quoted: a[1] } : null;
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
