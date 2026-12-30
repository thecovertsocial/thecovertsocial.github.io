// Display only. Never assign these observations to a bottle's private value.
// No provider credentials, price scraping, currency conversion or averaging.
import { reference } from "../reference.js";
import { sameCode } from "../providers.js";
import { indexPrices } from "./listings.js";
const kinds = new Map([
  ["msrp", "MSRP"],
  ["retail", "Retail asking"],
  ["receipt", "Reported receipt"],
  ["secondary", "Secondary estimate"],
  ["sale", "Reported completed sale"],
  ["hammer", "Auction · hammer"],
  ["inclusive", "Auction · fees included"],
]);
const identity = (x) =>
  String(x ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
const money = (n) =>
  typeof n === "number" &&
  Number.isFinite(n) &&
  n > 0 &&
  n <= 10000000 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 0.000001;
const text = (v) =>
  typeof v === "string" &&
  v.trim() &&
  v.length <= 125 &&
  !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(v);
const allowedDate = (s, today) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s <= (today || new Date().toISOString().slice(0, 10)) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const validSize = (n) => Number.isInteger(n) && n >= 1 && n <= 50000;
function exact(row, q) {
  if (
    !text(q.name) ||
    !text(q.brand) ||
    !validSize(q.size) ||
    Number(row.size) !== q.size
  )
    return false;
  for (const k of ["name", "brand", "edition", "year", "age"]) {
    if (q[k] != null && !["string", "number"].includes(typeof q[k]))
      return false;
    if (identity(row[k]) !== identity(q[k])) return false;
  }
  if ((q.barcode || row.barcode) && !sameCode(q.barcode, row.barcode))
    return false;
  if (q.proof != null || row.proof || row.abv) {
    if (!money(q.proof) || q.proof > 200 || (!row.proof && !row.abv))
      return false;
    if (row.proof && Number(row.proof) !== q.proof) return false;
    if (row.abv && Math.abs(Number(row.abv) * 2 - q.proof) > 0.011)
      return false;
  }
  return true;
}
function publicLink(link) {
  if (!link || typeof link !== "string" || link.length > 512) return;
  try {
    const u = new URL(link);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash
    )
      return u.href;
  } catch {
    /* Ignore unusable source links. */
  }
}
// Explicit file picker only. A local observation is never described as a
// verified provider connection. No requests are made to any imported URL.
export function readMarketFile(row, doc, today) {
  if (
    doc?.schema !== "covert-quotes-1" ||
    !Array.isArray(doc.quotes) ||
    doc.quotes.length > 500
  )
    throw Error("Expected a Covert quotes file with up to 500 entries.");
  const entries = new Map();
  for (const q of doc.quotes) {
    if (
      !q ||
      !text(q.source) ||
      !kinds.has(q.type) ||
      !exact(row, q) ||
      !money(q.amount) ||
      !allowedDate(q.date, today)
    )
      continue;
    if (!["USD", "GBP", "EUR", "CAD", "AUD"].includes(q.currency)) continue;
    if (
      (q.low != null || q.high != null) &&
      !(
        money(q.low) &&
        money(q.high) &&
        q.low <= q.amount &&
        q.amount <= q.high
      )
    )
      continue;
    if (
      q.samples != null &&
      (!Number.isSafeInteger(q.samples) || q.samples <= 0)
    )
      continue;
    const label = kinds.get(q.type);
    const item = {
      source: q.source.trim(),
      kind: label,
      amount: q.amount,
      currency: q.currency,
      date: q.date,
      low: q.low,
      high: q.high,
      samples: q.samples,
      url: publicLink(q.url),
      note: "Local file · unverified",
    };
    const key = JSON.stringify([
      identity(item.source),
      item.kind,
      item.date,
      item.currency,
      item.amount,
    ]);
    entries.set(key, item);
  }
  return [...entries.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export function checkedSKU(row) {
  if (!row.barcode || row.year || row.edition || !validSize(+row.size)) return;
  return reference.find(
    (r) =>
      sameCode(row.barcode, r.barcode) &&
      +row.size === +r.size &&
      identity(row.name) === identity(r.name) &&
      identity(row.brand) === identity(r.brand) &&
      (!row.age || +row.age === +r.age) &&
      (!row.proof || +row.proof === +r.proof) &&
      (!row.abv || +row.abv === +r.abv) &&
      (!row.category || identity(row.category) === identity(r.category)),
  );
}
// Manually checked MLCC minimum shelves. A different market strength,
// release, code or volume must not inherit the Michigan price.
const minimums = [
  ["Olmeca Altos", "Plata", 80, 375, "28067", 12.99],
  ["Olmeca Altos", "Plata", 80, 750, "09225", 24.99],
  ["Olmeca Altos", "Plata", 80, 1000, "13801", 31.99],
  ["Olmeca Altos", "Plata", 80, 1750, "14600", 49.96],
  ["Olmeca Altos", "Reposado", 80, 375, "28068", 14.96],
  ["Olmeca Altos", "Reposado", 80, 750, "09226", 25.44],
  ["Olmeca Altos", "Reposado", 80, 1000, "13802", 34.99],
  ["Olmeca Altos", "Anejo", 80, 750, "15644", 39.99],
  ["Bombay", "Sapphire", 94, 375, "684", 11.99],
  ["Bombay", "Sapphire", 94, 750, "26297", 24.99],
  ["Bombay", "Sapphire", 94, 1000, "22124", 32.99],
  ["Bombay", "Sapphire", 94, 1750, "26298", 48.99],
];
export function marketSources(prices) {
  const find = indexPrices(prices);
  return (row) => {
    const list = [];
    for (const [brand, expression, proof, size, code, amount] of minimums) {
      if (
        row.barcode ||
        (row.abv && !Number.isFinite(Number(row.abv))) ||
        (row.category &&
          identity(row.category) !==
            (brand === "Bombay" ? "gin" : "tequila")) ||
        !exact(row, { name: brand + " " + expression, brand, proof, size }) ||
        !allowedDate("2026-11-01")
      )
        continue;
      list.push({
        currency: "USD",
        amount,
        source: "Michigan MLCC #" + code,
        kind: "Minimum shelf price",
        date: "2026-11-01",
        note: "Before tax · through Feb 6, 2027 · effective",
        url: "https://www.michigan.gov/lara/-/media/Project/Websites/lara/lcc/Price-Book/11-1-26-PRICE-BOOK-PDF.pdf",
      });
    }
    const retail = find(row);
    if (
      retail &&
      +row.size === retail.size &&
      identity(row.name) === identity(retail.name) &&
      (!row.barcode || checkedSKU(row)) &&
      (!row.brand ||
        identity(retail.name).startsWith(identity(row.brand) + " "))
    ) {
      for (const e of retail.entries) {
        if (!money(e.amount) || !allowedDate(e.date) || e.edition) continue;
        list.push({
          ...e,
          currency: "USD",
          note: "BarrelDex · CC BY 4.0 · retrieved",
          url: publicLink(e.url),
        });
      }
    }
    const checked = checkedSKU(row);
    if (checked?.shelf)
      list.push({ ...checked.shelf, note: "Historical reference" });
    return list;
  };
}
export function openPriceCards(row, observations) {
  if (!checkedSKU(row)) return [];
  return observations
    .filter(
      (x) =>
        ["Retail ask", "Reported receipt"].includes(x.kind) &&
        money(x.amount) &&
        x.currency === "USD" &&
        allowedDate(x.date),
    )
    .map((x) => ({
      ...x,
      note: "Open Prices · ODbL",
      source: x.source.split(" · https:")[0],
      url: publicLink(x.source.split(" · ").at(-1)),
    }));
}

// Reuse the strict quote identity check. User-recorded prices are personal
// context, never a retail listing, third-party sale, or valuation input.
export function ownPurchases(row, rows, today) {
  if (!row.brand || !row.name || !row.size) return [];
  const seen = new Set(),
    cards = [];
  for (const item of rows) {
    if (!allowedDate(item.date, today) || !money(Number(item.price))) continue;
    if (
      !["type", "category", "distillery"].every(
        (k) => identity(item[k]) === identity(row[k]),
      )
    )
      continue;
    const proof = item.proof
      ? Number(item.proof)
      : item.abv
        ? 2 * item.abv
        : undefined;
    if (item.abv && Math.abs(proof - 2 * item.abv) > 0.011) continue;
    if (!exact(row, { ...item, size: +item.size, proof })) continue;
    const key = item.date + "/" + item.price;
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({
      kind: "You paid",
      currency: "USD",
      amount: Number(item.price),
      date: item.date,
      source: "Your collection",
      note:
        "Per bottle · $" +
        ((Number(item.price) * 100) / Number(item.size)).toFixed(2) +
        " per 100 mL",
    });
  }
  return cards.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
}
