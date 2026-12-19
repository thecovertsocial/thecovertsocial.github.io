export const types = [
  "Bourbon",
  "Rye",
  "Whiskey",
  "Scotch",
  "Irish whiskey",
  "Tequila",
  "Rum",
  "Gin",
  "Vodka",
  "Cognac",
  "Brandy",
  "Mezcal",
  "Liqueur",
  "Other",
];
export const priceKinds = [
  "Personal estimate",
  "MSRP",
  "Retail ask",
  "Completed sale",
  "Auction result",
  "Market estimate",
];
export const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\d]+/gu, " ");
export const attrs = [
  "name",
  "category",
  "type",
  "brand",
  "edition",
  "age",
  "year",
  "proof",
  "abv",
  "size",
  "distillery",
  "country",
  "region",
  "barcode",
  "source",
  "photo",
  "tasting",
];
export function validCode(value) {
  const raw = String(value);
  if (!/^(\d{8}|\d{12,14})$/.test(raw)) return false;
  return (
    [...raw]
      .reverse()
      .reduce((sum, n, i) => sum + Number(n) * (i % 2 ? 3 : 1), 0) %
      10 ===
    0
  );
}
const key = (row) =>
  row.barcode
    ? String(row.barcode).padStart(14, "0")
    : normalize([row.brand, row.name, row.edition, row.size].join(" "));
export function suggestions(rows, q) {
  const query = normalize(q).trim();
  const words = [...new Set(query.split(" ").filter((w) => w.length > 1))];
  if (!words.length) return [];
  const unique = new Map(),
    barcode = validCode(query);
  for (const row of rows) {
    const id = key(row);
    if (unique.has(id)) continue;
    const name = normalize(row.name);
    const label = normalize(
      [
        name,
        row.brand,
        row.edition,
        row.barcode,
        row.category,
        row.distillery,
      ].join(" "),
    );
    const score = barcode
      ? Number(id === query.padStart(14, "0"))
      : words.reduce(
          (s, w) => s + (name.includes(w) ? 4 : label.includes(w) ? 2 : 0),
          0,
        ) + (name === query ? 10 : 0);
    if (score)
      unique.set(id, {
        score,
        row: Object.fromEntries(
          attrs
            .filter((k) => row[k] !== undefined && row[k] !== "")
            .map((k) => [k, row[k]]),
        ),
      });
  }
  return [...unique.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.row);
}

const cache = new Map();
let lastLookup = 0;
export async function lookup(code) {
  if (!validCode(code)) throw Error("Enter an 8, 12, 13 or 14 digit barcode.");
  if (cache.has(code)) return cache.get(code);
  if (Date.now() - lastLookup < 1500)
    throw Error("Please wait before the next lookup.");
  lastLookup = Date.now();
  const r = await fetch(
    "https://world.openfoodfacts.org/api/v2/product/" +
      code +
      ".json?fields=product_name,brands,quantity,categories,nutriments,image_front_small_url",
    { credentials: "omit", signal: AbortSignal.timeout(6500) },
  );
  if (!r.ok)
    throw Error("Catalog unavailable or unknown code. Enter details manually.");
  const { product: p } = await r.json();
  if (!p?.product_name) throw Error("No catalog match. Try manual entry.");
  const item = {
    name: p.product_name,
    barcode: code,
    brand: p.brands || "",
    category:
      [...types]
        .sort((a, b) => b.length - a.length)
        .find((t) =>
          (" " + normalize(p.categories) + " ").includes(
            " " + normalize(t) + " ",
          ),
        ) || "",
    size: p.quantity?.match(/^(\d+)\s*ml$/i)?.[1] || "",
    abv: p.nutriments?.alcohol_100g || "",
    source:
      "Open Food Facts · ODbL · https://world.openfoodfacts.org/product/" +
      code +
      " · images CC BY-SA",
  };
  if (
    p.image_front_small_url?.startsWith("https://images.openfoodfacts.org/")
  ) {
    try {
      const image = await fetch(p.image_front_small_url, {
        signal: AbortSignal.timeout(3500),
      });
      if (
        image.ok &&
        /^image\/(jpeg|png|webp)$/.test(image.headers.get("content-type"))
      ) {
        const blob = await image.blob();
        if (blob.size < 500000)
          item.photo = await new Promise((ok, no) => {
            const reader = new FileReader();
            reader.onload = () => ok(reader.result);
            reader.onerror = no;
            reader.readAsDataURL(blob);
          });
      }
    } catch {}
  }
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(code, item);
  return item;
}
// Adapters return dated observations. Only the collector sets the current valuation.
export async function quotes(provider, barcode) {
  const items = await provider.history(barcode);
  return items.filter(
    (q) =>
      priceKinds.includes(q.kind) &&
      q.source &&
      q.currency === "USD" &&
      Number.isFinite(q.amount) &&
      q.amount >= 0 &&
      Number.isFinite(Date.parse(q.date)),
  );
}

// Catalog imports are local reference data. Never copy personal inventory fields.
export function catalogRows(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20000)
    throw Error("Expected 1–20,000 products.");
  const byKey = new Map();
  for (const raw of input) {
    if (
      !raw ||
      !["name", "brand", "source"].every(
        (k) => typeof raw[k] === "string" && raw[k].trim(),
      )
    )
      throw Error("Every product needs a name, brand and source.");
    const row = Object.fromEntries(
      attrs
        .filter((k) => typeof raw[k] === "string" || typeof raw[k] === "number")
        .map((k) => [k, String(raw[k]).trim()]),
    );
    if (
      row.photo &&
      !/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/=]+$/.test(row.photo)
    )
      throw Error("Catalog photos must be embedded JPEG, WebP or PNG images.");
    byKey.set(key(row), row);
  }
  return [...byKey.values()];
}

// Optional, local CSV import. Review archives are a name index only. In
// particular, neither ratings nor user-reported prices are product metadata.
export async function parseCatalog(file) {
  if (!/\.csv$/i.test(file.name))
    return catalogRows(JSON.parse(await file.text()));
  const { parse } = await import("csv-parse/browser/esm/sync");
  const rows = parse(await file.text(), {
    columns: true,
    bom: true,
    trim: true,
    skip_empty_lines: true,
    max_record_size: 1000000,
  });
  if (!rows.length || rows.length > 20000)
    throw Error("Use a catalog of 1–20,000 rows.");
  if ("Whisky Name" in rows[0]) {
    const unique = new Map();
    for (const row of rows) {
      const name = row["Whisky Name"].trim();
      if (name)
        unique.set(name.toLowerCase(), {
          name,
          source: "Local whisky name index · unverified",
        });
    }
    if (!unique.size) throw Error("No whisky names found.");
    return [...unique.values()];
  }
  return catalogRows(rows);
}
