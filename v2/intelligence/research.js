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
  frontImages,
} from "../providers.js";

export const revision = "gsi-2026-10-04.3";
import { fields, compatibleListing } from "./fill.js";
import { references, verifyFeeds } from "./feeds.js";
export { fields, fill } from "./fill.js";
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
  verifyFeeds();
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
// Preserve numbers (including single-digit ages and batch identifiers).
// Generic label words can aid ranking but cannot establish an expression.
const generic = new Set(
  "the a and of whisky whiskey whiskies scotch irish canadian american malt single doublepot pot still kentucky straight bourbon rye tennessee highland lowland speyside island islay campbeltown blended blend small reserve special aged".split(
    " ",
  ),
);
const labelKey = (s) => norm(s).replace(/^the /, "");
const terms = (s) => [...new Set(labelKey(s).split(" ").filter(Boolean))];
function choices(row) {
  if (row.name.length > 320) return [];
  const { rows, tokens } = inventory(),
    key = norm(row.name),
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
function candidate(r, row, distinct) {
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
  const supplement = references(row, !match);
  if (!compatibleListing(row, supplement.listing)) delete supplement.listing;
  const info = {
    ...supplement,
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
  const [product, prices] = await Promise.allSettled([
    lookup().then((value) => {
      if (!value) return null;
      const data = JSON.parse(value.bytes);
      return {
        item: parseProduct(data, code),
        images: frontImages(data.product, code),
      };
    }),
    readURL(priceURL(code)).then((value) =>
      value ? observations(JSON.parse(value.bytes), code).slice(0, 4) : [],
    ),
  ]);
  if (product.status === "rejected" && prices.status === "rejected")
    throw Error("External providers unavailable");
  const report = {
    observations: prices.value || [],
    partial: product.status === "rejected" || prices.status === "rejected",
    catalogState:
      product.status === "rejected"
        ? "unavailable"
        : product.value
          ? "matched"
          : "no match",
    priceState:
      prices.status === "rejected"
        ? "unavailable"
        : prices.value.length
          ? "observations"
          : "no eligible prices",
  };
  if (!product.value) return report;
  report.product = product.value.item;
  report.imageState = product.value.images.length
    ? "unavailable"
    : "no authorized front image";
  for (const url of product.value.images) {
    try {
      const image = await readURL(url, 450000);
      if (
        !image ||
        image.bytes.length < 100 ||
        image.bytes.length > 450000 ||
        !["image/jpeg", "image/png", "image/webp"].includes(image.type)
      )
        continue;
      if (
        image.type === "image/jpeg" &&
        image.bytes.subarray(-2).toString("hex") !== "ffd9"
      )
        continue;
      const photo =
        "data:" + image.type + ";base64," + image.bytes.toString("base64");
      if (!photoValid(photo)) continue;
      report.photo = photo;
      report.imageState = "available for review";
      break;
    } catch {
      /* Try the smaller image without dropping the verified product. */
    }
  }
  return report;
}
