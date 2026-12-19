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
export function suggestions(rows, q) {
  const words = normalize(q).split(" ").filter(Boolean);
  const unique = new Map();
  for (const row of rows) {
    const key =
      row.barcode ||
      normalize([row.brand, row.name, row.edition, row.size].join(" "));
    const label = normalize(
      [
        row.brand,
        row.name,
        row.edition,
        row.barcode,
        row.category,
        row.distillery,
      ].join(" "),
    );
    const score = words.reduce((s, w) => s + Number(label.includes(w)), 0);
    if (score && !unique.has(key))
      unique.set(key, {
        score,
        row: Object.fromEntries(
          attrs.filter((k) => row[k]).map((k) => [k, row[k]]),
        ),
      });
  }
  return [...unique.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.row);
}
const cache = new Map();
export async function lookup(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code))
    throw Error("Enter an 8, 12, 13 or 14 digit barcode.");
  if (cache.has(code)) return cache.get(code);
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
      types.find((t) => normalize(p.categories).includes(normalize(t))) || "",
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
    byKey.set(
      row.barcode ||
        normalize([row.brand, row.name, row.edition, row.size].join(" ")),
      row,
    );
  }
  return [...byKey.values()];
}
