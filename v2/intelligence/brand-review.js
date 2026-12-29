// Isolated review hints. A visual approximation can suggest a brand, never
// a SKU, age, strength or release. Keep the uncorrected label text editable.
import { reference } from "../reference.js";
const tokens = (s) =>
  String(s)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[’'\p{M}]/gu, "")
    .match(/[a-z]+/g) || [];
const compact = (s) => tokens(s).join("");
const common =
  /^(?:the|black|single|malt|rye|william|heritage|label|original|distillery|bottled|whiskey|whisky|reserve|bourbon|scotch|kentucky|tennessee|straight|special|single|handmade|blended|limited|distilled|deluxe|highland|american|frontier|canadian|irish|premium|london|spirit|product|imported|barrel|signature|collection|edition|australia|handcrafted|scotland|distillers|aged|finest|crafted|distilling|company|england|ireland)$/;
export function oneOff(a, b) {
  let diff = 0;
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++diff > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return true;
}
export function photoNames(rows) {
  const index = new Map(),
    sizes = new Map();
  function add(row, checked) {
    const { brand } = row;
    if (!brand || row.conflict || /\d/.test(brand)) return;
    const parts = tokens(brand).filter((w) => w !== "the"),
      k = parts.join("");
    if (
      k.length < 6 ||
      k.length > 22 ||
      parts.length > 3 ||
      parts.every((w) => common.test(w)) ||
      index.has(k)
    )
      return;
    index.set(k, { row, checked });
    if (k.length >= 7) {
      if (!sizes.has(k.length)) sizes.set(k.length, []);
      sizes.get(k.length).push(k);
    }
  }
  for (const r of reference) add(r, true);
  for (const r of rows) add(r, false);
  return (text) => {
    const list = tokens(text).slice(0, 80);
    const hits = new Map();
    for (let i = 0; i < list.length; i++) {
      for (let j = 1; j <= Math.min(3, list.length - i); j++) {
        const s = list.slice(i, i + j).join("");
        if (s.length < 6 || s.length > 23 || common.test(s)) continue;
        if (index.has(s)) {
          hits.set(s, true);
          continue;
        }
        if (j > 2) continue;
        let nearest;
        search: for (const length of [s.length, s.length + 1, s.length - 1]) {
          for (const k of sizes.get(length) || []) {
            if (k[0] !== s[0] && k[1] !== s[1]) continue;
            if (!oneOff(k, s)) continue;
            if (nearest) {
              nearest = null;
              break search;
            }
            nearest = k;
          }
        }
        if (nearest && !hits.has(nearest)) hits.set(nearest, false);
      }
    }
    return [...hits]
      .filter(
        ([k]) =>
          ![...hits.keys()].some((other) => other !== k && other.includes(k)),
      )
      .map(([k, exact]) => ({ ...index.get(k), exact }))
      .sort(
        (a, b) =>
          Number(b.exact) - Number(a.exact) ||
          Number(b.checked) - Number(a.checked),
      );
  };
}
export function reviewBrands(found, candidates) {
  // Some catalog brand fields contain the entire expression. Do not turn
  // a second phrase within the same label into a spurious competing bottle.
  const covers = (c, words) => compact(c.label).includes(compact(words));
  if (
    candidates.some((c) =>
      found.every((f) => f.exact && covers(c, f.row.brand)),
    )
  )
    return candidates;

  const choices = [];
  for (const { row, exact, checked } of found) {
    const brand = row.brand;
    const matches = candidates.filter(
      (c) => compact(c.fields.brand) === compact(brand),
    );
    if (exact && matches.length && found.length === 1) return candidates;
    choices.push({
      id: "brand-" + (row.barcode || row.id),
      label: brand,
      fields: { brand },
      strong: false,
      family: checked,
      brandOnly: true,
      confidence: "Review",
      source: row.source,
      date: row.date || "2025-08-03",
      conflicts: [],
    });
  }
  return choices.length ? choices.slice(0, 3) : candidates;
}
