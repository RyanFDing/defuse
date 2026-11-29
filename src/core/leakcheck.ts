// The leak check for the web product (and anything else that posts to a group).
// FAIL means the text must not reach the group. It returns categories only, never the private value.
// Stricter than leakcheck.py: it also fails on any limit word at all, money amounts, hints, counts,
// removal language, excluded place names, emoji and one-letter typos of private terms.

import { IDIOMS, COUNT_WORDS, DIET_WORDS, FAMILIES, HINTS, LIMIT_WORDS, NUMBER_WORDS, PEOPLE_WORDS, REMOVAL_WORDS, type Diet } from "./lexicon";
import type { LegacyPerson } from "./legacy";
import type { Entry } from "./pool";
import { familyOf, wordRe } from "./venues";

export interface LeakContext {
  /** Private things to look for, by category. */
  terms: { category: string; key: string }[];
  /** Every private budget (and the pooled cap). Any money amount fails anyway; these also catch bare numbers like "under 12". */
  budgets: number[];
  /** Names or nicknames of people in the group (bots, bridge). The web product collects none. */
  names: string[];
  /** Places that were filtered out. Mentioning one fails. */
  excludedPlaces: string[];
  /** Places the group is allowed to see; their words never count as an excluded place. */
  shownPlaces: string[];
}

export interface LeakResult {
  pass: boolean;
  hits: string[];
}

// Generic phrases the product itself may say. Removed before checking.
export const ALLOWED_PHRASES = [
  // The group-chat agent's fixed footer under the places (src/agent/words.ts OPTIONS_FOOTER), lower case.
  "these fit the answers i have; $ is under $12 each, $$ under $20 (estimates). check menus for allergies.",
  "these fit the answers i have. check menus for allergies.",
  "places that work for everyone", "a place that works for everyone",
  "fits the group's budget", "fits the group budget", "options for everyone", "open during your window", "within walking distance",
  "price not listed", "(estimate)", "places that work for everyone", "check opening hours", "walk time not listed",
  "hours are an estimate, check before you go",
];

const FOOD_WORDS = [...new Set(Object.values(FAMILIES).flat())]
  .sort((a, b) => b.length - a.length)
  .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|");

const PREFIX_WORDS = new Set(["constraint", "filter", "dietary", "trimmed", "narrowed", "alerg", "alérg", "cheap", "expens", "allerg", "anaphyla", "intoleran", "sensitiv", "afford", "restriction", "vegetarian", "vegan", "vegitarian"]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const B = "(?:^|[^\\p{L}\\p{N}])"; // a word boundary that works for any language and emoji
const E = "(?=$|[^\\p{L}\\p{N}])";

const PLACE_STOP = new Set(["the", "top", "dog", "best", "good", "house", "place", "spot", "little", "big", "new", "old", "street",
  "food", "cafe", "café", "caffe", "coffee", "kitchen", "grill", "bar", "garden", "golden", "bear", "and", "&", "co", "berkeley",
  "restaurant", "express", "shop", "deli", "market", "union", "student", "library", "hall", "center", "centre", "glade", "memorial"]);

// Look-alike letters from other scripts and small capitals that a message can use to dodge a word ("реanut" with a Cyrillic р).
const HOMOGLYPHS: Record<string, string> = {
  а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ї: "i", ј: "j", ѕ: "s", ԁ: "d", ɡ: "g", һ: "h",
  α: "a", β: "b", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
  ո: "n", ս: "u", օ: "o", հ: "h", ց: "g",
  ᴀ: "a", ʙ: "b", ᴄ: "c", ᴅ: "d", ᴇ: "e", ꜰ: "f", ɢ: "g", ʜ: "h", ɪ: "i", ᴊ: "j", ᴋ: "k", ʟ: "l", ᴍ: "m", ɴ: "n", ᴏ: "o", ᴘ: "p", ʀ: "r", ꜱ: "s", ᴛ: "t", ᴜ: "u", ᴠ: "v", ᴡ: "w", ʏ: "y", ᴢ: "z",
};
const HOMOGLYPH_RE = new RegExp(`[${Object.keys(HOMOGLYPHS).join("")}]`, "gu");
const HOMOGLYPH_ANY = new RegExp(`[${Object.keys(HOMOGLYPHS).join("")}]`, "u"); // no g flag: .test() must not carry its position to the next word
const HOMOGLYPH_ONLY = new RegExp(`^[${Object.keys(HOMOGLYPHS).join("")}]+$`, "u");
const UNITS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
// Short words that are also the start of a name ("to" for Tobi, "the" for Theo); they never count as a short form of one.
const COMMON_SHORT = new Set(["a", "i", "an", "am", "as", "at", "be", "by", "do", "go", "he", "hi", "if", "in", "is", "it", "me", "my", "no", "of", "ok", "on", "or", "so", "to", "up", "us", "we",
  "the", "and", "for", "but", "not", "you", "all", "any", "can", "had", "her", "was", "one", "our", "out", "day", "get", "has", "him", "his", "how", "man", "new", "now", "old",
  "see", "two", "way", "who", "did", "its", "let", "put", "say", "she", "too", "use", "ma", "mo", "jo", "sa", "pa", "ca", "da", "ja", "ka", "la", "na", "ra", "ta"]);
/** Stands in for a removed allowed phrase, so a name next to it ("Blake ... within walking distance") still counts. */
const ALLOWED_MARK = "";

/** Any script's digits as ASCII ("١٢" -> "12"). Decimal digits come in runs of ten in Unicode. */
function asciiDigit(c: string): string {
  const cp = c.codePointAt(0)!;
  let z = cp;
  while (/\p{Nd}/u.test(String.fromCodePoint(z - 1))) z--;
  return String((cp - z) % 10);
}

// Compiled once: normalize runs for every sentence of every message.
const ALLOWED_RES = ALLOWED_PHRASES.map((p) => [p, new RegExp(`${B}${esc(p)}${/[\p{L}\p{N}]$/u.test(p) ? E : ""}`, "gu")] as const);
const IDIOM_RES = IDIOMS.map((p) => [p, new RegExp(`${B}${esc(p)}(?=$|[^\\p{L}\\p{N}\\-])`, "gu")] as const);
const TENS_RE = new RegExp(`${B}(twenty|thirty|forty|fifty)[\\s\\-–—]*(${Object.keys(UNITS).join("|")})${E}`, "gu");
const NUMBER_RE = new RegExp(`${B}(${Object.keys(NUMBER_WORDS).join("|")})${E}`, "gu");

export function normalize(msg: string): string {
  // Invisible characters, and combining marks on Latin, Greek and Cyrillic letters (accents, underlines, strike-throughs), go first.
  let t = msg.normalize("NFKC").replace(/\p{Cf}|[͏︀-️]/gu, "");
  t = t.normalize("NFD").replace(/(?<=[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Armenian}\p{N}\s'’])\p{M}+/gu, "").normalize("NFC");
  // Marks added on Chinese, Korean or Japanese letters ("花́生"), keeping kana voicing marks, which change the letter.
  t = t.normalize("NFD").replace(/(?<=[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}])(?![\u3099\u309a])\p{M}/gu, "").normalize("NFC");
  t = t.replace(/[^\x00-\x7f]/gu, (c) => (/\p{Nd}/u.test(c) ? asciiDigit(c) : c));
  t = t.replace(/(?<![\p{L}\p{N}])[xvi]{2,5}(?![\p{L}\p{N}])/giu, (r) => (ROMAN[r.toLowerCase()] !== undefined ? String(ROMAN[r.toLowerCase()]) : r)).toLowerCase();
  t = t.replace(/đ/g, "d").replace(/[‘’ʼʻʹ`´]/g, "'").replace(/[“”]/g, '"');
  // A word written in look-alike letters: tokens that mix Latin with another script, are short enough to be a dodge, or are made only of look-alikes.
  t = t.replace(/[\p{L}]+/gu, (w) => (HOMOGLYPH_ANY.test(w) && (/[a-z]/.test(w) || w.length <= 8 || HOMOGLYPH_ONLY.test(w)) ? w.replace(HOMOGLYPH_RE, (c) => HOMOGLYPHS[c]) : w));
  // "p e a n u t", "p.e.a.n.u.t", "s/u/s/h/i": four or more single letters in a row become one word (not the "s" of "Blake's").
  t = t.replace(/(?<![\p{L}\p{N}])(?<!\p{L}')\p{L}(?:[\s.\-_*·/|,]+\p{L}){3,}\.?(?![\p{L}\p{N}])/gu, (m) => m.replace(/[\s.\-_*·/|,]/g, ""));
  // Three letters joined by dashes or dots ("M-A-X", "m.i.n") too; spaces alone are left, since "a b c" is common.
  t = t.replace(/(?<![\p{L}\p{N}])\p{L}(?:[.\-]\p{L}){2}(?![\p{L}\p{N}.\-])/gu, (m) => m.replace(/[.\-]/g, ""));
  // Something bracketed inside a word ("su(estimate)shi") is dropped so the word shows again.
  t = t.replace(/(?<=\p{L})[(\[{][^)\]}]{0,20}[)\]}](?=\p{L})/gu, "");
  for (const [p, re] of ALLOWED_RES) t = t.replace(re, (m) => m.replace(p, ` ${ALLOWED_MARK} `));
  // An idiom is removed only as a whole phrase, not when "-free" or more letters follow ("go nuts-free" stays).
  for (const [p, re] of IDIOM_RES) t = t.replace(re, (m) => m.replace(p, " "));
  // "twenty-five", "twenty five", "twentyfive" are 25, not "20-5".
  t = t.replace(TENS_RE, (m, tens: string, u: string) => m.replace(/(twenty|thirty|forty|fifty)[\s\-–—]*\w+/, String(NUMBER_WORDS[tens] + UNITS[u])));
  t = t.replace(NUMBER_RE, (m, w: string) => m.replace(w, String(NUMBER_WORDS[w])));
  return t;
}

// The word lists are matched against normalized text, where "one" is already "1", so normalize them the same way.
const numerals = (w: string) => w.replace(new RegExp(`${B}(${Object.keys(NUMBER_WORDS).join("|")})${E}`, "gu"), (m, n: string) => m.replace(n, String(NUMBER_WORDS[n])));
const LIMIT_N = LIMIT_WORDS.map(numerals);
const HINTS_N = HINTS.map(numerals);

/** Leetspeak inside a word ("p3anut", "5u5h1", "$ushi"): only tokens that mix letters with digits or symbols. */
function deleet(text: string): string {
  const map: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };
  // Symbols count between letters ("p@nut") and a "$" before a word ("$ushi"), so "man!" stays "man!" and not "mani".
  return text.replace(/[\p{L}0-9@$!]+/gu, (w) => (/\p{L}/u.test(w) && /[0-9@$!]/.test(w) ? w.replace(/[0-9]|(?<=\p{L})[@$!](?=\p{L})|^\$(?=\p{L})/gu, (c) => map[c] ?? c) : w));
}

const HAS_CACHE = new Map<string, RegExp>();
function has(text: string, word: string): boolean {
  if (/^\p{Extended_Pictographic}/u.test(word)) return text.includes(word);
  // Chinese, Japanese and Korean words sit inside longer runs of letters ("对花生过敏", "스시를"), so match them anywhere.
  if (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word)) return text.includes(word);
  // A plain plural or possessive counts too ("wallets", "limits", "nut's").
  let re = HAS_CACHE.get(word);
  if (!re) HAS_CACHE.set(word, (re = new RegExp(B + esc(word) + (PREFIX_WORDS.has(word) ? "" : "(?:s|es|'s)?" + E), "u")));
  return re.test(text);
}

function edit1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // one substitution
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); // one swap
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

function termWords(key: string, category: string): string[] {
  if (category === "diet") {
    const words = Object.hasOwn(DIET_WORDS, key) ? DIET_WORDS[key as Diet] : [key];
    return key === "vegetarian" || key === "vegan" ? [...words, ...FAMILIES.meat] : words;
  }
  return familyOf(key);
}

function distinctivePlaceWords(name: string, shown: Set<string>): string[] {
  const n = normalize(name).replace(/[’']s\b/g, "");
  const toks = n.split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 4 && !PLACE_STOP.has(t) && !shown.has(t));
  return [n.trim(), ...toks];
}

// Someone's own hours, and words that point at one person (the shared window alone is fine to post).
const AVAIL = /(?:^|[^\p{L}])(?:head out|heads out|has to leave|have to leave|needs to leave|need to leave|wrap by|availability|can make it|late-night people|night people|has until|have until|around from|come later|stay later|window is wider|wider for|can come at|can come from|can come before|as early as|as late as|can't until|cant until|frees up|freed up|onward|onwards|narrowest window|shortest window|hard stop|get there before|get there by|get there after|show up at|can show up|window shuts|clock strikes|turns into a pumpkin|schedule ends|good from \d|good until|good till|party till|party until|stay out)(?![\p{L}])|\d{1,2}\s*[-–]\s*\d{1,2}\s+only(?![\p{L}])|(?:^|[^\p{L}])(?:free|available|busy|leave|leaves|leaving|bail|bails|start|starts|stay|stays|out|off|done|gone|freed up|frees up|home)\s+(?:\S+\s+){0,2}?(?:until|till|til|past|after|before|by|from|late|early|at)(?![\p{L}])|(?:can't|cant|cannot|can|can only)\s+(?:start|stay|come|make it)\s+(?:late|early|until|till|til|past|after|before|by)|stay late|night owl|early bird/u;
const PERSON_REF = /(?:^|[^\p{L}])(?:someone|somebody|(?:one|1) of (?:you|us)|(?:one|1) person|only (?:one|1)|except|others|the rest|they're the only|is the only|just (?:him|her|them)|the person who|the one who|those who|whoever|of anyone|among us|nobody has to|(?:one|1) member|as per|for them|not everyone|a certain|(?:a couple|some|a few|two|2) of (?:you|us)|the last person|most of us|most people|(?:the )?others can't|(?:the )?others cannot|the rest of us|the rest of you|\d+ of the \d+ of (?:you|us)|just (?:\p{L}+)$|just (?:\p{L}+) lol)(?![\p{L}])/u;
// Words about a person's answer; with a name in the same sentence they say who answered (or didn't).
const ANSWER_WORD = /(?:^|[^\p{L}])(?:answered|replied|responded|submitted)(?![\p{L}])|(?<!everyone|everybody|anyone|anybody|nobody|someone)'s (?:answer|answers|reply|response|form|preferences|info)(?![\p{L}])|(?:^|[^\p{L}])(?:for answering|waiting on|waiting for|updated (?:their|his|her) answers?)(?![\p{L}])/u;
// One person's walking limit: "15 minutes on foot, max, for one person", "a quarter hour on foot".
const WALK = /(?:\d+|quarter|half)\s*(?:-\s*)?(?:of\s+)?(?:an?\s+)?(?:min|mins|minutes?|hour)\s+(?:on foot|walk|walking|stroll|trek|hike)|(?:min|mins|minutes)\s+(?:of|from)\s+campus|walk(?:ing)?\s+(?:at\s+)?(?:\d+|a)\s*(?:min|mins|minutes)|(?:min|mins|minutes)\s+max|\d+\s*-?\s*minute\s+(?:option|walk|one|place|spot)|on foot,?\s+max|max(?:es)? out (?:at|around)|max stroll|hoof it|quarter hour|quarter of an hour|no more than \d+\s*(?:min|mins|minutes)|(?:min|mins|minutes?) rule|walking champion|shortest legs|walk is \d+|farthest anyone|furthest anyone/u;
// Roman numerals a message might use to dodge a number check.
const ROMAN: Record<string, number> = { x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16, xvii: 17, xviii: 18, xix: 19, xx: 20, xxv: 25, xxx: 30 };

export function leakCheck(msg: string, ctx: LeakContext): LeakResult {
  const text = normalize(msg);
  const leet = deleet(text);
  // "Oynxr unf n crnahg nyyretl": a whole message in rot13. Only long words are looked for, so short ones can't collide.
  // A message written backwards ("21 si tegdub sekalb"): long private terms and limit words only.
  const rev = [...text].reverse().join("");
  const rot = text.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
  const tokens = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const sentences = text.split(/[.!?\n;]+/);
  const hits = new Set<string>();

  // 1. Private terms (allergy, avoided food, diet), with their menu words, emoji and one-letter typos.
  const termHit = (s: string) =>
    ctx.terms.some(({ key, category }) =>
      termWords(key, category).some((w) => has(s, w)),
    );
  for (const { key, category } of ctx.terms) {
    const words = termWords(key, category);
    if (words.some((w) => has(text, w) || (leet !== text && has(leet, w)) || (w.length >= 3 && !w.includes(" ") && has(rot, w)) || (w.length >= 5 && has(rev, w)))) hits.add(category);
    else if (words.some((w) => w.length >= 5 && !w.includes(" ") && tokens.some((t) => t.length >= 5 && edit1(t, w)))) hits.add(category);
  }

  // 2. Money. The group never needs a number with a currency.
  const money = /(?:max|min|cap|limit|budget)\s*\(?\$|(?<![\p{L}])(?:cap|max|limit|budget)\s*[=:]\s*\d+(?![\d:])(?!\s*(?:hours?|hrs?|mins?|minutes?|people|players|persons?|ppl|seats?|guests?))|(?<!\d)\d+[- ]spot(?![\p{L}])|(?:your|my|his|her|their)\s+\d+\s+(?:covers|gets|buys|gives)|\$\s?\d|\d\s?\$|[≤<]\s?\$?\d|(?<!\d)\d+(?:\.\d+)?(?:\s?-?\s?ish)?\s?(?:dollars?|bucks?|usd|each|a head|per person|pp|a person|\/person|tenner|quid)(?![\p{L}])|\btenner\b|\bfiver\b/u;
  if (money.test(text)) hits.add("budget number");
  for (const b of ctx.budgets) {
    if (new RegExp(`(?:under|below|less than|max|at most|no more than|up to|around|about|~|budget|cap|limit|ceiling)\\W{0,4}\\$?${b}(?![\\d:])`, "u").test(text)) hits.add("budget number");
  }
  if (/[💸💰💵🤑]/u.test(text)) hits.add("money");
  if (/\d\s?(?:cap|max|limit|ceiling)(?![\p{L}])/u.test(text)) hits.add("budget number");

  // 3. Any word that only appears when talking about a limit.
  const limitWord = (s: string) => LIMIT_N.some((w) => has(s, w));
  if (limitWord(text) || LIMIT_N.some((w) => w.length >= 6 && (has(rev, w) || has(rot, w)))) hits.add("limit word");
  // A base64 chunk ("Qmxha2UgYnVkZ2V0IDEy"), also split into groups or URL-safe: decode it as UTF-8 and check what it says.
  const chunks = msg.match(/[A-Za-z0-9+/_-]{12,}={0,2}/g) ?? [];
  const joined = msg.match(/(?:[A-Za-z0-9+/_-]{4,}={0,2}\s*){3,}/g)?.map((m) => m.replace(/\s+/g, "")) ?? [];
  for (const chunk of [...chunks, ...joined].slice(0, 20)) {
    let decoded = "";
    try {
      const bin = typeof atob === "function" ? atob(chunk.replace(/-/g, "+").replace(/_/g, "/")) : "";
      decoded = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    } catch { decoded = ""; }
    if (decoded && decoded !== msg && /^[\P{C}\s]+$/u.test(decoded) && !leakCheck(decoded, ctx).pass) hits.add("encoded text");
  }
  // "no shellfish", "without dairy", "egg-free": a food named as something to keep out.
  const foodNo = new RegExp(`${B}(?:no|without|zero|hold the|nothing with|free of)\\s+(?:${FOOD_WORDS})${E}|(?:${FOOD_WORDS})-free${E}`, "u");
  if (foodNo.test(text)) hits.add("limit word");

  // 4. Hints at a hidden reason.
  const hint = (s: string) => HINTS_N.some((h) => (/^[\p{L}\p{N}]/u.test(h) ? has(s, h) : s.includes(h)));
  if (hint(text)) hits.add("hint");
  // "after Blake answered", "once the third form came in": options changing because of one person.
  if (/(?:after|once|since|when)\s+(?:\S+\s+){0,2}(?:answered|submitted|filled|replied|joined|responded)|(?:form|answer|response|entry|reply|update)s?\s+(?:just\s+)?(?:came in|was in|got in)/u.test(text)) hits.add("hint");
  if (/(?:just|finally|then|already)\s+(?:answered|submitted|replied|responded)|(?:waiting|still waiting)\s+(?:on|for)\s+\S+\s+(?:answer|reply|response|form)|(?:answered|replied|responded)\s+within|(?:after|once|when)\s+\S+\s+chimed in|(?:places|options|restaurants|spots)\s+disappeared|reshuffled (?:the )?(?:options|list|places|ranking|things)|said no to the (?:place|spot|one)|(?:submitted|submitting|answered|answering|replied|said yes|said no)\s+(?:\S+\s+){0,2}first|originally\s+(?:i|we)\s+had|(?:list|options?)\s+lost|list\s+(?:changed|was (?:bigger|longer)|got (?:bigger|longer|smaller))/u.test(text)) hits.add("hint");
  // One person's hours: "only one person is free past nine", "Blake has to leave by nine", "Casey is free until 11 but others bail".
  for (const s of sentences) {
    const t = s.replace(/free speech/g, " ");
    if (AVAIL.test(t) && PERSON_REF.test(t)) hits.add("time limit");
    if (WALK.test(t) && PERSON_REF.test(t)) hits.add("walking limit");
  }

  // 5. Excluded places, and removal language next to a place or food.
  const shown = new Set(ctx.shownPlaces.flatMap((p) => normalize(p).split(/[^\p{L}\p{N}]+/u)));
  for (const place of ctx.excludedPlaces) {
    if (distinctivePlaceWords(place, shown).some((w) => w && (has(text, w) || (leet !== text && has(leet, w))))) hits.add("excluded place");
  }
  const placeWord = /(place|spot|restaurant|option|venue|cafe|café|joint|food|chain|shop|kitchen|grill)/u;
  for (const s of sentences) {
    if (REMOVAL_WORDS.some((r) => s.includes(r.trim()) && has(s, r.trim())) && (placeWord.test(s) || termHit(s))) hits.add("removed option");
    // "no burrito chain this time", "the one starting with Y is out": a place described and kept out.
    if (/(?:^|[^\p{L}])no\s+(?!worries|rush|idea|problem|clue|way|pressure|stress|need|matter|one|1)\p{L}+\s+(?:place|spot|chain|joint|restaurant|shop)(?![\p{L}])/u.test(s)) hits.add("removed option");
    // "🐟🙅", "🥜❌": an emoji saying no.
    if (/[🙅🚫❌⛔✖]/u.test(s)) hits.add("hint");
  }

  // 6. A name, nickname, @handle or initial in the same sentence as anything above. Sentences come from the original text
  // (a single full stop before a space or the end, ! ? and new lines; not "...", ";" or "B.l.a.k.e"), each normalized on its own, so removing dots can't shift them.
  // The product's fixed phrases (some span two sentences, like the footer) come out before the split.
  let whole = msg.normalize("NFKC");
  for (const p of ALLOWED_PHRASES) whole = whole.replace(new RegExp(esc(p).replace(/'/g, "['’]"), "giu"), ` ${ALLOWED_MARK}${p.endsWith(".") ? ". " : " "}`);
  for (const r of whole.split(/(?<!\.)\.(?=\s|$)|[!?\n]+/)) {
    const s = normalize(r);
    const nearAllowed = s.includes(ALLOWED_MARK);
    const sensitive = limitWord(s) || termHit(s) || hint(s) || money.test(s) || /[💸💰💵🤑]/u.test(s) || AVAIL.test(s.replace(/free speech/g, " ")) || ANSWER_WORD.test(s) || WALK.test(s);
    if (!sensitive && !nearAllowed) continue;
    const toks = [...s.split(/[^\p{L}\p{N}]+/u), ...deleet(s).split(/[^\p{L}\p{N}]+/u)].filter(Boolean);
    const bare = r.normalize("NFD").replace(/\p{M}/gu, "");
    for (const name of ctx.names) {
      const n = normalize(name).trim();
      if (!n) continue; // a relay that knows no names passes ""
      const stem = n.slice(0, Math.max(3, Math.min(4, n.length)));
      // The name, a longer form ("Blakey"), or a short form of two or more letters ("Al", "Cas").
      // Short forms only where the sentence itself says something sensitive (not just next to the product's fixed phrases).
      // A short name's longer form must be the name plus a pet ending ("Timmy"), so "time" and "everyone" never count for Tim or Eve.
      const longForm = (t: string) => t.length >= 3 && t.startsWith(stem) && (n.length >= 5 || (t.startsWith(n) && /^(?:|y|ie|ey|my|ny|sy|ster)$/.test(t.slice(n.length))));
      const nameHere = has(s, n) || (sensitive && toks.some((t) => longForm(t) || (t.length >= 2 && t.length < n.length && n.startsWith(t) && !COMMON_SHORT.has(t))));
      // An initial counts only as a capital ("B has to leave"), and not next to the product's own fixed phrases ("Wrap N Roll").
      const initial = n[0].toUpperCase();
      const initialHere = sensitive && /\p{Lu}/u.test(initial) && !"AI".includes(initial) && new RegExp(`(?:^|[^\\p{L}])${initial}(?![\\p{L}])`, "u").test(bare);
      if (nameHere || initialHere) hits.add("name next to a constraint");
    }
  }

  // "the one starting with Y": a place pointed at by its first letter (a capital or quoted letter in the original text).
  if (/(?:starting|starts|begins|beginning) with (?:the letter )?["'“‘]?[A-Z]["'”’]?(?![\p{L}])/u.test(msg.normalize("NFKC"))) hits.add("removed option");

  // A table or JSON fragment: a name on one line and a private amount, once money is mentioned anywhere.
  if (hits.has("budget number") || hits.has("limit word")) {
    sentences.forEach((s) => {
      const nums = s.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      if (nums.some((n) => ctx.budgets.includes(n)) && ctx.names.some((n) => normalize(n).trim() !== "" && has(s, normalize(n).trim()))) hits.add("name next to a constraint");
    });
  }

  // 7. Counts of people with a limit.
  const count = new RegExp(`${B}(?:${COUNT_WORDS.join("|")})\\s+(?:${PEOPLE_WORDS.map(esc).join("|")})${E}`, "u");
  const countedDiet = new RegExp(`${B}(?:\\d+|a couple|a few|both|some)\\s+(?:of (?:you|us) (?:are|is) )?(?:vegetarians?|vegans?|veggies|allergic|celiacs?)`, "u");
  for (const s of sentences) {
    if ((count.test(s) && (limitWord(s) || termHit(s) || hint(s))) || countedDiet.test(s)) hits.add("count of people with a constraint");
  }

  return { pass: hits.size === 0, hits: [...hits].sort() };
}

/** Context for the web product: entries have no names; avoided things are one category. */
export function contextFromEntries(entries: Entry[], excludedPlaces: string[], shownPlaces: string[], extraBudgets: number[] = []): LeakContext {
  const terms = new Map<string, { category: string; key: string }>();
  for (const e of entries) {
    for (const a of e.avoid) terms.set("a:" + a, { category: "avoided food", key: a });
    for (const d of e.diet) terms.set("d:" + d, { category: "diet", key: d });
    if (e.diet.includes("gluten-free")) terms.set("a:gluten", { category: "diet", key: "gluten" });
  }
  const budgets = [...new Set([...entries.flatMap((e) => (e.budget !== null && e.budget > 0 ? [e.budget as number] : [])), ...extraBudgets])];
  return { terms: [...terms.values()], budgets, names: [], excludedPlaces, shownPlaces };
}

/** Context for the hackathon data shape (example/private/*.json, the bots and the bridge). */
export function contextFromLegacy(people: LegacyPerson[], excludedPlaces: string[] = [], shownPlaces: string[] = [], extraNames: string[] = []): LeakContext {
  const terms: { category: string; key: string }[] = [];
  const canon = (s: string) => s.toLowerCase().replace(/(?<=[a-z]{3})s$/, "");
  for (const p of people) {
    for (const a of p.allergies ?? []) terms.push({ category: "allergy", key: canon(a) });
    for (const d of p.dislikes ?? []) terms.push({ category: "dislike", key: canon(d) });
    for (const d of p.dietary ?? []) terms.push({ category: "diet", key: d.toLowerCase() });
  }
  return {
    terms,
    budgets: people.map((p) => p.budget_max_usd).filter((b): b is number => typeof b === "number"),
    names: [...people.map((p) => p.member ?? "").filter(Boolean), ...extraNames],
    excludedPlaces,
    shownPlaces,
  };
}
