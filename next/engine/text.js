/* Text primitives shared by the recognition and intake engines.
   Pure functions only: no DOM, no network, so they can be unit tested in node. */

/** Words that carry no identifying signal on a spirits label. */
export const GENERIC = new Set([
  "THE", "AND", "OF", "BY", "A", "NO", "LOT", "RELEASE", "EDITION", "RESERVE",
  "SMALL", "BATCH", "SINGLE", "BARREL", "CASK", "STRAIGHT", "ORIGINAL", "BLEND",
  "BLENDED", "DISTILLERY", "DISTILLING", "COMPANY", "CO", "INC", "LLC", "BOTTLED",
  "PROOF", "ALC", "ALCOHOL", "VOL", "VOLUME", "ML", "L", "LITER", "LITRE",
  "WHISKEY", "WHISKY", "SPIRITS", "SPIRIT", "BOURBON", "RYE", "SCOTCH",
  "AMERICAN", "KENTUCKY", "TENNESSEE", "STYLE", "AGED", "YEARS", "YEAR",
]);

/** Common OCR confusions, applied only where a letter/digit class is unambiguous. */
const REPAIRS = [
  [/\bPR[0O]{2}F\b/g, "PROOF"], // PRO0F / PR00F
  [/\b([A-Z]{2,})0([A-Z]{2,})\b/g, "$1O$2"], // WE0LER -> WEOLER
  [/\b([A-Z]{3,})1([A-Z]{2,})\b/g, "$1L$2"], // WEL1ER -> WELLER
  [/[|¦]/g, " "],
  [/[“”„]/g, '"'],
  [/[‘’]/g, "'"],
  [/[–—]/g, "-"],
];

/** Letter/digit shapes OCR confuses, unified for tolerant token matching. */
const CONFUSABLE = { O: "0", I: "1", L: "1", S: "5", B: "8", Z: "2" };

/**
 * Collapse OCR-ambiguous characters to one class, so a token read as "PR0OF"
 * still matches the catalogue's "PROOF", and "ANT1QUE" matches "ANTIQUE".
 * Both sides of every comparison go through this.
 */
export function skeleton(token) {
  let out = "";
  for (const ch of token) out += CONFUSABLE[ch] ?? ch;
  return out;
}

/**
 * Normalise raw OCR output: uppercase, repair confusions, collapse whitespace.
 * Keeps digits, letters, spaces, %, #, / and - (all meaningful on labels).
 */
export function normalizeText(raw) {
  if (!raw) return "";
  let out = String(raw).toUpperCase();
  for (const [re, to] of REPAIRS) out = out.replace(re, to);
  // Apostrophes are noise for matching: BLANTON'S and BLANTONS are one brand.
  out = out.replace(/['`]/g, "");
  out = out.replace(/[^A-Z0-9%#/.&\- ]+/g, " ");
  return out.replace(/\s+/g, " ").trim();
}

/** Word tokens, dropping one-character noise but keeping numeric tokens. */
export function tokenize(normalized) {
  return normalized
    .split(" ")
    .map((t) => t.replace(/^[.'\-]+|[.'\-]+$/g, ""))
    .filter((t) => t.length > 1 || /\d/.test(t));
}

/** Distinctive tokens: present on the label and not a generic spirits word. */
export function distinctive(tokens) {
  const seen = new Set();
  const out = [];
  for (const t of tokens) {
    if (t.length < 3 && !/\d/.test(t)) continue;
    if (GENERIC.has(t)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

/** Collapse a name to a comparable key: no generic words, no punctuation. */
export function nameKey(name) {
  return tokenize(normalizeText(name))
    .filter((t) => !GENERIC.has(t))
    .join(" ");
}

/** Trigram set, used for typo-tolerant comparison of short strings. */
export function trigrams(value) {
  const s = ` ${value} `;
  const out = new Set();
  for (let i = 0; i < s.length - 2; i++) out.add(s.slice(i, i + 3));
  return out;
}

/** Jaccard similarity of two trigram sets, 0..1. */
export function trigramSimilarity(a, b) {
  const A = trigrams(a);
  const B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const t of A) if (B.has(t)) shared++;
  return shared / (A.size + B.size - shared);
}

/** Normalise a free-text search query the same way as a label. */
export function searchKey(query) {
  return nameKey(query);
}
