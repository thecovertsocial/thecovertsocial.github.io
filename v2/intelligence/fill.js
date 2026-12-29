const blank = (v) => v == null || String(v).trim() === "";
export const fields = [
  "brand",
  "category",
  "distillery",
  "age",
  "abv",
  "proof",
  "mashBill",
  "edition",
  "size",
  "region",
  "country",
  "year",
  "type",
];
// A reviewer may confirm an expression, never authorise overwriting a conflict.
export function fill(row, info, cleared = []) {
  const out = { ...row },
    applied = [];
  const match = info.candidates.find((c) => c.id === info.selected);
  if (!match) return { row, applied };
  const skip = new Set([...cleared, ...match.conflicts]);
  if (skip.has("proof") || skip.has("abv") || skip.has("catalog")) {
    skip.add("proof");
    skip.add("abv");
  }
  if (
    !blank(row.proof) &&
    match.fields.abv &&
    Math.abs(+row.proof - 2 * match.fields.abv) > 0.11
  )
    skip.add("abv");
  if (
    !blank(row.abv) &&
    match.fields.proof &&
    Math.abs(2 * row.abv - match.fields.proof) > 0.11
  )
    skip.add("proof");
  if (skip.has("barcode")) skip.add("size");
  for (const f of fields) {
    if (!skip.has(f) && blank(row[f]) && !blank(match.fields[f])) {
      out[f] = match.fields[f];
      applied.push(f);
    }
  }
  if (applied.length && blank(row.source) && !skip.has("source"))
    out.source = match.source.startsWith("https://world.openfoodfacts.org/")
      ? "Open Food Facts · ODbL · " + match.source
      : "Pace, E. Global Spirits Inventory · The Remade Agency · CC BY 4.0 · " +
        match.date +
        " · " +
        match.source;
  return { row: out, applied };
}

// Recheck against private fields locally, including fields the worker never sees.
export function compatibleListing(row, p) {
  return (
    !!p &&
    (!row.size || +row.size === p.size) &&
    (!row.proof || +row.proof === p.proof) &&
    (!row.abv || Math.abs(+row.abv * 2 - p.proof) < 0.01) &&
    !row.year &&
    !row.edition &&
    (!row.age ||
      Number(row.age) ===
        Number(p.name.match(/\b(\d{1,2})[ -]*(?:years?|yrs?|yo|y)\b/i)?.[1]))
  );
}
