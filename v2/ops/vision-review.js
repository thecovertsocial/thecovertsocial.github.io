// The catalog corroborates a reading. It cannot replace the pictured product
// or supply an unobserved release. A quote is provenance, not verification.
import { readFacts } from "../label-facts.js";
const keys = [
  "brand",
  "expression",
  "category",
  "style",
  "distillery",
  "country",
  "region",
  "abv",
  "proof",
  "size",
  "age",
  "releaseYear",
  "batch",
];
const safe = (s) =>
  typeof s === "string" &&
  s.trim() === s &&
  s.length > 0 &&
  s.length <= 110 &&
  !/[<>\p{C}]|https?:|www\.|(?:ignore|follow) (?:all |the )?instructions/iu.test(
    s,
  );
const fold = (s) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
const classes = [
  ["Bourbon", /\bbourbon\b/i],
  ["Rye Whiskey", /\brye whiske?y\b/i],
  ["Scotch", /\bscotch\b/i],
  ["Irish Whiskey", /\birish whiske?y\b/i],
  ["Whiskey", /\bwhiske?y\b/i],
  ...[
    "Tequila",
    "Mezcal",
    "Rum",
    "Vodka",
    "Gin",
    "Cognac",
    "Brandy",
    "Liqueur",
    "Aquavit",
    "Pisco",
    "Soju",
    "Shochu",
    "Amaro",
    "Armagnac",
    "Grappa",
    "Baijiu",
    "Calvados",
    "Aperitif",
    "Vermouth",
    "Absinthe",
    "Pastis",
  ].map((k) => [k, new RegExp("\\b" + k + "\\b", "i")]),
  ["Rum", /\b(?:rhum|ron)\b/i],
  ["Liqueur", /\b(?:liqueur|likör|licor)\b/i],
];
function spirit(raw) {
  const text = raw.replace(
    /\b(?:bourbon|rum|cognac|whiske?y) (?:cask|barrel)s?\b/gi,
    "",
  );
  if (/\b(?:cocktail|mixed drink|flavou?red malt beverage)\b/i.test(text))
    return;
  if (/\bliqueur\b/i.test(text)) return "Liqueur";
  return classes.find(([, pat]) => pat.test(text))?.[0];
}
function unique(r) {
  if (
    !r ||
    r.conflict ||
    r.multiple ||
    r.needsYear ||
    r.candidates?.length !== 1
  )
    return;
  const c = r.candidates[0];
  return c.id && !c.family && !c.brandOnly && !c.conflicts?.length ? c : null;
}
export function reviewVision(doc, local, recognize) {
  const invalid = { reason: "schema" };
  if (
    !doc ||
    !Array.isArray(doc.evidence) ||
    doc.evidence.length > 24 ||
    !doc.evidence.every(safe) ||
    !Array.isArray(doc.ambiguous) ||
    doc.ambiguous.length > 14 ||
    Object.keys(doc).some(
      (k) => !keys.includes(k) && !["ambiguous", "evidence"].includes(k),
    )
  )
    return invalid;
  if (
    doc.ambiguous.some(
      (k) => !keys.includes(k) || ["brand", "expression"].includes(k),
    )
  )
    return { reason: "ambiguous" };
  const quotes = doc.evidence.map((s) =>
    s.toLocaleLowerCase("en").replace(/\s+/g, " "),
  );
  const quoted = (s) =>
    safe(s) && quotes.includes(s.toLocaleLowerCase("en").replace(/\s+/g, " "));
  const observed = {};
  const check = new Set();
  for (const key of keys) {
    if (doc.ambiguous.includes(key)) {
      check.add(key);
      continue;
    }
    if (doc[key] == null) continue;
    if (quoted(doc[key])) observed[key] = doc[key];
    else check.add(key);
  }
  const { brand, expression, category } = observed;
  if (
    !brand ||
    fold(brand).length < 2 ||
    (!expression && !category) ||
    check.has("expression") ||
    !/[\p{L}]/u.test([brand, expression, category].join(" "))
  )
    return invalid;
  const product = expression || category;
  const name = fold(product).startsWith(fold(brand))
    ? product
    : brand + " " + product;
  if (name.length > 180 || fold(name) === fold(brand)) return invalid;
  const fields = { name, brand };
  const kind = spirit(category || "") || spirit(expression || "");
  if (kind) fields.category = kind;
  const style =
    observed.style ||
    (category && kind && fold(category) !== fold(kind) && category);
  if (style) fields.type = style;
  for (const key of ["country", "region", "distillery"])
    if (observed[key]) fields[key] = observed[key];
  const phone = readFacts(local);
  for (const [key, field] of Object.entries({
    size: "size",
    proof: "proof",
    abv: "abv",
    age: "age",
    batch: "edition",
    releaseYear: "year",
  })) {
    let raw = observed[key];
    if (!raw) continue;
    if (field === "abv" && /^\d{1,2}(?:[.,]\d{1,2})?\s*%$/.test(raw))
      raw += " ABV";
    const facts = readFacts(raw);
    if (facts.ambiguous || !facts.hints[field]) {
      check.add(field);
      continue;
    }
    const value = facts.hints[field];
    if (phone.hints[field] && phone.hints[field] !== value) {
      check.add(field);
      continue;
    }
    fields[field] = value;
  }
  const proof = fields.proof || phone.hints.proof,
    abv = fields.abv || phone.hints.abv;
  if (proof && abv && Math.abs(+proof - 2 * abv) > 0.11) {
    delete fields.proof;
    delete fields.abv;
    check.add("proof");
    check.add("abv");
  }
  // Never combine a local sibling with a vision result. No SKU, price or
  // catalog facts are saved on this path. Brand conflicts require a rescan.
  const text = Object.values(observed).join("\n");
  const hosted = unique(recognize({}, text));
  const device = local.trim() ? unique(recognize({}, local)) : null;
  if (device?.fields?.brand) {
    const root = fold(device.fields.brand),
      b = fold(brand);
    if (
      root.length >= 4 &&
      b.length >= 4 &&
      !root.includes(b) &&
      !b.includes(root) &&
      fold(local).includes(root) &&
      !fold(local).includes(b)
    )
      return { reason: "disagreement" };
  }
  const consistent =
    hosted &&
    device?.id === hosted.id &&
    fold(hosted.label).includes(fold(brand)) &&
    !check.size &&
    !phone.ambiguous &&
    !fields.year &&
    !fields.edition &&
    ["size", "proof", "age", "abv"].every(
      (k) =>
        !fields[k] || !hosted.fields[k] || +fields[k] === +hosted.fields[k],
    );
  const withheld = [...check].map(
    (k) =>
      ({
        batch: "batch",
        edition: "batch",
        year: "release year",
        releaseYear: "release year",
        abv: "ABV",
      })[k] || k,
  );
  const common = { withheld };
  return consistent
    ? { ...common, id: hosted.id, details: fields }
    : { ...common, reason: "transcription", transcription: fields };
}
