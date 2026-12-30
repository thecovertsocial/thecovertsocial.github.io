// Adapted from the owner's Base44 next/engine/text.js and intake.js.
// Keep spirit words and digits. A near spelling must never change an age or SKU.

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

const fold = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}|[’']/gu, "")
    .toLowerCase()
    .replace(/\bwhisky\b/g, "whiskey")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const cache = new WeakMap();
function index(r) {
  if (cache.has(r)) return cache.get(r);
  const full = fold(
    [
      r.name,
      r.brand,
      r.category,
      r.type,
      r.country,
      r.region,
      r.barcode,
      r.distillery,
      r.edition,
      r.location,
      r.year,
      r.notes,
      r.tasting,
      r.custom,
      r.mashBill,
      r.age && r.age + " years",
      r.size && r.size + " ml " + r.size + "ml",
      r.proof && r.proof + " proof",
      r.abv && r.abv + " abv",
    ]
      .filter(Boolean)
      .join(" "),
  );
  const words = [...new Set(full.split(" "))];
  const value = { full, words };
  cache.set(r, value);
  return value;
}
export function shelfMatch(query) {
  const q = fold(query);
  if (!q) return () => true;
  const terms = q.split(" ").slice(0, 30);
  return (r) => {
    const { full, words } = index(r);
    if (full.includes(q)) return true;
    return terms.every(
      (t) =>
        full.includes(t) ||
        (t.length >= 5 &&
          /^\p{L}+$/u.test(t) &&
          words.some(
            (w) =>
              w.length >= 4 &&
              Math.abs(w.length - t.length) <= 1 &&
              /^\p{L}+$/u.test(w) &&
              trigramSimilarity(t, w) >= 0.36,
          )),
    );
  };
}
