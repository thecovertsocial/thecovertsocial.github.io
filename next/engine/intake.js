/* Fast inventory entry helpers: paste-a-list parsing, typo-tolerant collection
   search, and duplicate detection.

   Entering 30 bottles one form at a time is the slowest part of the shipped app:
   the Add bottle sheet is a 20-field form, one bottle per save. Collectors
   usually buy in lots, so the prototype accepts a pasted list and turns it into
   drafts that are reviewed in one pass. */

import { normalizeText, nameKey, trigramSimilarity, tokenize } from "./text.js";
import { parseLabel } from "./recognize.js";

const PRICE = /(\$|USD\s*)?\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:USD|DOLLARS?|BUCKS?)?\s*$/i;
const QTY = /(?:^|\s)(?:X\s*(\d{1,3})|(\d{1,3})\s*X)(?:\s|$)/i;
const SIZE = /\b(\d{3,4})\s*ML\b|\b(1|1[.,]5|1[.,]75)\s*L\b/i;
const BOTTLE_SIZES = new Set([200, 375, 500, 700, 750, 1000, 1750, 3000, 4500]);

/**
 * Parse one pasted line into a draft bottle.
 * Handles "Weller Full Proof 2023 750ml $89.99 x2" and the common variations.
 */
export function parseLine(line) {
  const raw = String(line).trim();
  if (!raw) return undefined;

  const parsed = parseLabel(raw);
  let rest = normalizeText(raw);

  let qty = 1;
  const qtyMatch = QTY.exec(raw);
  if (qtyMatch) {
    qty = Number(qtyMatch[1] ?? qtyMatch[2]) || 1;
    rest = rest.replace(QTY, " ");
  }

  let price;
  const withoutQty = raw.replace(QTY, " ");
  const priceMatch = PRICE.exec(withoutQty);
  if (priceMatch) {
    const marked = Boolean(priceMatch[1]) || /USD|DOLLARS?|BUCKS?/i.test(priceMatch[0]);
    const amount = Number(priceMatch[2].replace(",", "."));
    const decimals = /[.,]\d{1,2}$/.test(priceMatch[2]);
    // A bare trailing number is only a price when it cannot be a year or a size.
    const yearLike = !marked && Number.isInteger(amount) && amount >= 1900 && amount <= 2100;
    const sizeLike = !marked && BOTTLE_SIZES.has(amount);
    if (!yearLike && !sizeLike && amount > 0 && (marked || decimals || amount < 1000)) {
      price = amount;
      rest = rest.replace(PRICE, " ");
    }
  }

  let size = parsed.fields.size;
  const sizeMatch = SIZE.exec(raw);
  if (sizeMatch) {
    size = sizeMatch[1] ? Number(sizeMatch[1]) : Math.round(Number(sizeMatch[2].replace(",", ".")) * 1000);
  }

  // What is left after removing price/qty/size numbers is the bottle name.
  const name = rest
    .replace(SIZE, " ")
    .replace(/\b(19|20)\d{2}\b/, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    raw,
    name: name || raw,
    qty,
    price,
    size,
    year: parsed.fields.year,
    proof: parsed.fields.proof,
    abv: parsed.fields.abv,
    age: parsed.fields.age,
    flags: parsed.flags,
    warnings: parsed.warnings,
    parsed,
  };
}

/** Parse a multi-line paste into drafts, skipping blanks and comments. */
export function parseList(text) {
  return String(text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map(parseLine)
    .filter(Boolean);
}

/**
 * Duplicate groups within a collection: same name key, same size, more than one
 * line. The shipped app only warns at save time and offers no way to merge.
 */
export function duplicates(records) {
  const groups = new Map();
  for (const record of records) {
    const key = `${nameKey(record.brand ?? "")} ${nameKey(record.name ?? "")} ${record.size ?? ""}`.trim();
    if (!key) continue;
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(record);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({
      key,
      records: list,
      qty: list.reduce((n, r) => n + (Number(r.qty ?? 1) || 0), 0),
    }));
}

/**
 * Search the collection with a typo-tolerant fallback, so "weller ful proof"
 * still finds Weller Full Proof. The shipped search is a plain substring match.
 */
export function searchCollection(records, query, { limit = 50 } = {}) {
  const q = normalizeText(query);
  if (!q) return records.slice(0, limit);
  const key = nameKey(query);
  const tokens = tokenize(q);

  const scored = [];
  for (const record of records) {
    const hay = normalizeText(
      [record.name, record.brand, record.distillery, record.edition, record.category, record.notes]
        .filter(Boolean)
        .join(" "),
    );
    if (!hay) continue;

    let score = 0;
    if (hay.includes(q)) score = 1;
    else if (key && nameKey(hay).includes(key)) score = 0.92;
    else {
      const hayTokens = new Set(tokenize(hay));
      const hits = tokens.filter((t) => hayTokens.has(t)).length;
      const tokenScore = tokens.length ? hits / tokens.length : 0;
      const fuzzy = Math.max(
        trigramSimilarity(key, nameKey(record.brand ?? "")),
        trigramSimilarity(key, nameKey(record.name ?? "")),
      );
      score = Math.max(tokenScore * 0.8, fuzzy);
    }
    if (score >= 0.42) scored.push({ record, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.record);
}
