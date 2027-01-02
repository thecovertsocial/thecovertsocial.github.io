// Pure label matcher shared between the device worker and the optional server.
import { reference } from "../reference.js";
import { validCode } from "../catalog.js";
import { sameCode } from "../providers.js";
const norm = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}0-9]+/gu, " ")
    .replace(/\b(years?|yrs?|yo)\b(?: old\b)?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const blank = (v) => v == null || String(v).trim() === "";
export function createMatcher(rows) {
  const tokens = new Map();
  for (const r of rows) {
    r.key = norm(r.brand);
    r.label = [r.brand, r.style, r.age && r.age + " Year", r.edition]
      .filter(Boolean)
      .join(" · ");
    r.terms = new Set(
      norm([r.label, r.category, r.distillery].join(" ")).split(" "),
    );
    for (const word of new Set(r.key.split(" "))) {
      if (!tokens.has(word)) tokens.set(word, []);
      tokens.get(word).push(r);
    }
  }
  return (row) => choices(row, rows, tokens);
}
// Pinned, hand-checked expression matches against the separate US references.
// Bottle volume and barcode cannot be inferred from an expression name.
const joins = [
  [2048, 0],
  [2049, 1],
  [1960, 2],
  [2289, 3],
  [2249, 7],
  [2419, 4],
  [2417, 5],
  [2370, 6],
  [2298, 8],
  [2323, 9],
  [2399, 10],
  [2318, 11],
  [2214, 13],
  [2058, 16],
  [5226, 28],
  [5262, 29],
  [10383, 30],
  [10410, 33],
];
// Preserve numbers (including single-digit ages and batch identifiers).
// Generic label words can aid ranking but cannot establish an expression.
const generic = new Set(
  "the a and of whisky whiskey whiskies scotch irish canadian american malt single doublepot pot still kentucky straight bourbon rye tennessee highland lowland speyside island islay campbeltown blended blend small reserve special aged".split(
    " ",
  ),
);
const labelKey = (s) => norm(s).replace(/^the /, "");
const terms = (s) => [...new Set(labelKey(s).split(" ").filter(Boolean))];
function choices(row, rows, tokens) {
  if (row.name.length > 320) return [];
  const key = norm(row.name),
    words = terms(row.name);
  const ref = reference.find((r) => norm(r.name) === key);
  const matched = joins.find(([, i]) => ref === reference[i]);
  const exact = matched && rows[matched[0] - 1];
  const pool = new Set(words.flatMap((w) => tokens.get(w) || []));
  const age = String(row.name).match(
    /\b(\d{1,2})[ -]*(?:years?|yrs?|yo)\b/i,
  )?.[1];
  const ranked = [];
  if (exact) ranked.push({ r: exact, score: 10000 });
  for (const r of pool) {
    if (r === exact || !r.key || !words.length) continue;
    if (ref && !terms(ref.brand).every((w) => r.terms.has(w))) continue;
    const brand = labelKey(r.brand),
      prefix = (" " + labelKey(row.name) + " ").startsWith(" " + brand + " ");
    const tail = words.filter(
      (w) => !terms(brand).includes(w) && !generic.has(w),
    );
    const missing = tail.filter((w) => !r.terms.has(w));
    const matches = words.filter((w) => r.terms.has(w)).length;
    if (
      !prefix &&
      ((matches !== words.length && !ref) || matches < words.length * 0.62)
    )
      continue;
    if (!prefix && !r.terms.has(words[0])) continue;
    if (brand.length < 2 || (!ref && missing.some((w) => /^\d+$/.test(w))))
      continue;
    if (age && r.age !== age) continue;
    if (!ref && missing.length && missing.length === tail.length) continue;
    if (!ref && missing.length > 1) continue;
    const sameCategory = ref && norm(ref.category) === norm(r.category);
    const score =
      matches * 20 +
      (sameCategory ? 30 : 0) +
      (prefix ? 24 : 0) +
      (row.distillery && norm(row.distillery) === norm(r.distillery) ? 12 : 0) +
      (row.proof && +row.proof === +r.proof ? 6 : 0) +
      (row.age && +row.age === +r.age ? 5 : 0) -
      missing.length * 12 -
      r.label.length / 120;
    const uniqueAge = prefix && age && r.age === age;
    const descriptors = terms(r.style).filter(
      (w) =>
        !generic.has(w) &&
        !["peated", "heavily", "lightly", "unpeated"].includes(w),
    );
    const variant = tail.filter((w) => !/^\d+$/.test(w));
    // A single-source match must explain the complete variant in both directions.
    const eligible =
      !ref &&
      prefix &&
      !r.edition &&
      !missing.length &&
      (!r.age || age === r.age) &&
      (uniqueAge || variant.length >= 2) &&
      descriptors.every((w) => words.includes(w)) &&
      !/cask strength|barrel proof|single barrel|batch [0-9]|limited edition|independent bottling/i.test(
        r.style,
      ) &&
      (!words.includes("scotch") || r.category === "Scotch") &&
      (!words.includes("bourbon") || r.category === "Bourbon") &&
      (!words.includes("irish") || r.category === "Irish Whiskey") &&
      (!words.includes("rye") || r.category === "Rye") &&
      (!words.includes("single") || r.terms.has("single"));
    ranked.push({ r, score, eligible, prefix, covered: !missing.length });
  }
  ranked.sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const distinct =
    top?.eligible && ranked.filter((x) => x.prefix && x.covered).length === 1;
  return ranked.slice(0, 5).map((x, i) => candidate(x.r, row, !i && distinct));
}
export function candidate(r, row, distinct) {
  const entry = joins.find(([id]) => id === Number(r.id));
  const us = entry && reference[entry[1]];
  const cross = !!(
    us &&
    r.proof &&
    +r.proof === +us.proof &&
    norm(us.brand) === r.key &&
    norm(us.category) === norm(r.category) &&
    (!r.age || +r.age === +us.age)
  );
  const code = reference.find((x) => sameCode(x.barcode, row.barcode));
  const exact =
    cross &&
    (norm(us.name) === norm(row.name) ||
      (us === code && norm(row.name) === r.key));
  const fields = {
    brand: r.brand,
    category: cross ? us.category : r.category,
    distillery: r.distillery,
    age: r.age,
    proof: r.proof,
    abv: r.abv,
    mashBill: r.mashBill,
    edition: r.edition,
    type: r.style,
  };
  // The checked US strength is exact to the displayed proof. A catalog
  // may round ABV to one decimal, e.g. 46.85 to 46.9.
  if (cross)
    Object.assign(fields, {
      abv: us.abv,
      country: us.country,
      region: us.region,
    });
  if (cross && code === us) fields.size = us.size;
  const conflicts = Object.keys(fields).filter((k) => {
    const a = row[k],
      b = fields[k];
    return (
      !blank(a) &&
      !blank(b) &&
      (["proof", "abv", "age", "size"].includes(k)
        ? +a !== +b
        : norm(a) !== norm(b))
    );
  });
  if (row.barcode && (!validCode(row.barcode) || !code || code !== us))
    conflicts.push("barcode");
  if (row.year && !String(r.edition || "").includes(row.year))
    conflicts.push("year");
  if (r.conflict) conflicts.push("catalog");
  const strong =
    !!(exact || distinct) &&
    !conflicts.length &&
    new URL(r.source).pathname.length > 1;
  const singleSource = strong && !exact;
  // Strength and composition may vary by market. Only fill conservative
  // identity fields for a single-source label match.
  if (singleSource) {
    if (/blend/i.test(r.style)) delete fields.distillery;
    for (const k of ["proof", "abv", "mashBill", "edition", "year", "size"])
      delete fields[k];
  }
  return {
    id: r.id,
    label: r.label,
    source: r.source,
    date: r.date,
    secondary: cross ? us.source : undefined,
    fields,
    conflicts,
    confidence: singleSource ? "Medium" : strong ? "High" : "Review",
    strong,
  };
}
