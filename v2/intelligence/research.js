import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { reference } from "../reference.js";
import { validCode } from "../catalog.js";
import {
  sameCode,
  parseProduct,
  productURL,
  priceURL,
  equivalentCodes,
  observations,
} from "../providers.js";

export const revision = "gsi-2026-10-04.1";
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
const norm = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}0-9]+/gu, " ")
    .replace(/\b(years?|yrs?|yo|old)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const blank = (v) => v == null || String(v).trim() === "";
const digest = (x) => createHash("sha256").update(x).digest("hex");
export const signature = (r) =>
  digest(
    JSON.stringify([revision, r.name, r.barcode, ...fields.map((f) => r[f])]),
  );
export function verifyCatalog() {
  const data = readFileSync(new URL("./inventory.json.gz", import.meta.url));
  if (
    digest(data) !==
    "591c31d9a1adae3435eaae5eefdbd321dee4843ae01bb7d77aad91c91f6c5c6c"
  )
    throw Error("Catalog checksum failed");
  return data;
}
let index;
function inventory() {
  if (index) return index;
  const rows = JSON.parse(gunzipSync(verifyCatalog()));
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
  index = { rows, tokens };
  return index;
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
function choices(row) {
  if (row.name.length > 320) return [];
  const { rows, tokens } = inventory();
  const key = norm(row.name),
    words = key.split(" ").filter((w) => w.length > 1);
  const referenceName = reference.find((r) => norm(r.name) === key);
  const brand = referenceName && norm(referenceName.brand);
  const matched = joins.find(([, i]) => norm(reference[i].name) === key);
  const exact = matched && rows[matched[0] - 1];
  const pool = new Set([...new Set(words)].flatMap((w) => tokens.get(w) || []));
  const ranked = [];
  if (exact) ranked.push({ r: exact, score: 1000 });
  for (const r of pool) {
    if (r === exact || !r.key || !words.length) continue;
    if (brand && !brand.split(" ").every((t) => r.terms.has(t))) continue;
    const matchedWords = words.filter((w) => r.terms.has(w)).length;
    const sameCategory =
      referenceName && norm(referenceName.category) === norm(r.category);
    if (matchedWords < Math.max(1, Math.ceil(words.length * 0.65))) continue;
    if (!brand && !r.terms.has(words[0]) && words[0] !== "the") continue;
    const prefix = (" " + key + " ").includes(" " + r.key + " ");
    if (!prefix && !sameCategory && matchedWords !== words.length) continue;
    const score =
      matchedWords * 20 +
      (sameCategory ? 30 : 0) +
      (row.distillery && norm(row.distillery) === norm(r.distillery) ? 12 : 0) +
      (prefix ? 20 : 0) +
      (r.key === key ? 5 : 0) +
      (row.proof && +row.proof === +r.proof ? 6 : 0) +
      (row.age && +row.age === +r.age ? 5 : 0) -
      r.label.length / 120;
    ranked.push({ r, score });
  }
  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ r }) => candidate(r, row));
}
function candidate(r, row) {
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
  if (cross) Object.assign(fields, { country: us.country, region: us.region });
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
    exact && !conflicts.length && new URL(r.source).pathname.length > 1;
  return {
    id: r.id,
    label: r.label,
    source: r.source,
    date: r.date,
    secondary: cross ? us.source : undefined,
    fields,
    conflicts,
    confidence: strong ? "High" : "Review",
    strong,
  };
}
export function research(row, decision) {
  const results = choices(row);
  const match = decision
    ? results.find((x) => x.id === decision)
    : results.find((x) => x.strong);
  if (decision && !match) throw Error("Selection expired");
  const priced = reference.find(
    (x) =>
      sameCode(x.barcode, row.barcode) && (!row.size || +row.size === +x.size),
  );
  const price = priced && {
    ...priced.shelf,
    source: priced.name + " · " + priced.shelf.source,
  };
  const info = {
    checked: new Date().toISOString(),
    candidates: results,
    observations: price ? [price] : [],
  };
  if (!match) return { ...info, status: results.length ? "review" : "manual" };
  return {
    ...info,
    status: "ready",
    selected: match.id,
    confirmed: !!decision,
  };
}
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
export function photoValid(photo) {
  if (!photo) return true;
  const match = /^data:image\/(jpeg|png|webp|gif);base64,/.exec(photo);
  if (!match) return false;
  const data = Buffer.from(
    photo.slice(match[0].length, match[0].length + 24),
    "base64",
  );
  return {
    jpeg: data.subarray(0, 3).toString("hex") === "ffd8ff",
    png: data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
    gif: data.subarray(0, 3).toString() === "GIF",
    webp:
      data.subarray(0, 4).toString() === "RIFF" &&
      data.subarray(8, 12).toString() === "WEBP",
  }[match[1]];
}
// Only a public, validated GTIN is sent, never the name or any account data.
async function read(url, maxSize = 1500000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    credentials: "omit",
    headers: {
      "User-Agent":
        "CovertSocial/2.0 (https://github.com/thecovertsocial/thecovertsocial.github.io)",
    },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw Error("Provider unavailable");
  const chunks = [];
  let length = 0;
  for await (const chunk of r.body) {
    length += chunk.length;
    if (length > maxSize) throw Error("Response too large");
    chunks.push(chunk);
  }
  return {
    bytes: Buffer.concat(chunks),
    type: r.headers.get("content-type")?.split(";")[0],
  };
}
export async function publicResearch(code, readURL = read) {
  const ids = equivalentCodes(code);
  const lookup = async () => {
    for (const id of ids) {
      const value = await readURL(productURL(id));
      if (value && JSON.parse(value.bytes).status !== 0) return value;
    }
    return null;
  };
  const results = await Promise.allSettled([lookup(), readURL(priceURL(code))]);
  const report = { observations: [] };
  if (results.every((r) => r.status === "rejected"))
    throw Error("External providers unavailable");
  report.partial = results.some((r) => r.status === "rejected");
  const [product, prices] = results.map((x) => x.value);
  if (prices)
    report.observations = observations(JSON.parse(prices.bytes), code).slice(
      0,
      4,
    );
  if (product) {
    const data = JSON.parse(product.bytes);
    if (data.status !== 0) {
      const p = parseProduct(data, code);
      report.product = p;
      const url = data.product.image_front_small_url;
      if (
        typeof url === "string" &&
        /^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\d/]+\/front_[a-z_]+\.\d+\.\d+\.jpg$/i.test(
          url,
        )
      ) {
        try {
          const image = await readURL(url, 450000);
          if (
            image?.type === "image/jpeg" &&
            image.bytes.length > 100 &&
            image.bytes.length <= 450000 &&
            image.bytes.subarray(-2).toString("hex") === "ffd9"
          ) {
            const photo =
              "data:image/jpeg;base64," + image.bytes.toString("base64");
            if (photoValid(photo)) report.photo = photo;
          }
        } catch {
          report.partial = true;
        }
      }
    }
  }
  return report;
}
