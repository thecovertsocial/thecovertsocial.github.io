// Exact names only. A listing is a dated reference, never an estimate.
import { compatibleListing } from "./fill.js";
import { reference } from "../reference.js";
import { sameCode } from "../providers.js";
const key = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(?:years?|yrs?|yo)\b(?: old\b)?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function indexPrices(prices) {
  const index = new Map();
  for (const p of prices) {
    const k = key(p.name);
    index.set(k, index.has(k) ? null : p);
  }
  return (row) => {
    const p = index.get(key(row.name));
    if (!compatibleListing(row, p)) return;
    if (
      row.brand &&
      !(" " + key(p.name) + " ").includes(" " + key(row.brand) + " ")
    )
      return;
    if (
      row.barcode &&
      !reference.some(
        (r) =>
          sameCode(r.barcode, row.barcode) &&
          key(r.name) === key(p.name) &&
          +r.size === p.size &&
          +r.proof === p.proof,
      )
    )
      return;
    return p;
  };
}
