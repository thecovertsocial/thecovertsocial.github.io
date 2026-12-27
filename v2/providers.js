// Public, opt-in reads. Only a validated product number leaves the browser.
import { validCode, types, normalize } from "./catalog.js";
import { reviewedImage } from "./reviewed-photo.js";
import { reference } from "./reference.js";

export function equivalentCodes(value) {
  const code = String(value).trim();
  if (!validCode(code)) throw Error("Check the barcode digits.");
  // A nonzero GTIN-14 packaging indicator must never match a single bottle.
  const base =
    code.length === 14 && code.startsWith("0") ? code.slice(1) : code;
  if (base.length === 12) return ["0" + base, base];
  if (base.length === 13 && base.startsWith("0")) return [base, base.slice(1)];
  return [base];
}
export const sameCode = (a, b) =>
  validCode(String(a)) &&
  validCode(String(b)) &&
  String(a).padStart(14, "0") === String(b).padStart(14, "0");
export function localPrice(code, size) {
  const row = reference.find((item) => sameCode(item.barcode, code));
  return row && (!size || Number(size) === Number(row.size)) ? row.shelf : null;
}
const options = (ms) => ({
  credentials: "omit",
  referrerPolicy: "no-referrer",
  redirect: "error",
  signal: AbortSignal.timeout(ms),
});
const text = (value) =>
  typeof value === "string" ? value.trim().slice(0, 180) : "";
export function volume(quantity) {
  const match = text(quantity).match(/^(\d+(?:[.,]\d+)?)\s*(ml|cl|l)$/i);
  if (!match) return "";
  const amount =
    Number(match[1].replace(",", ".")) *
    { ml: 1, cl: 10, l: 1000 }[match[2].toLowerCase()];
  return amount > 0 && amount <= 50000 && Number.isInteger(amount)
    ? String(amount)
    : "";
}
export function parseProduct(data, code) {
  const p = data?.product,
    id = p?.code ?? data?.code;
  if (!p || data.status === 0 || !sameCode(id, code))
    throw Error("No exact barcode match.");
  const name = text(p.product_name_en) || text(p.product_name);
  const brand = text(p.brands);
  const size = volume(p.quantity);
  if (!name && !brand) throw Error("No usable catalog details.");
  const known = reference.find((item) => sameCode(item.barcode, code));
  if (/[,;]/.test(brand))
    throw Error("Multiple brands on this listing. Check the label.");
  const embedded = (name + " " + brand).match(
    /\b(\d+(?:[.,]\d+)?\s*(?:ml|cl|l))\b/i,
  )?.[1];
  if (
    embedded &&
    (size || known?.size) &&
    volume(embedded) !== (size || known.size)
  )
    throw Error("Label volume disagrees with the bottle size.");
  if (size && known && size !== known.size)
    throw Error("The online size conflicts with the local reference.");
  const tags =
    " " +
    normalize(
      [p.categories, p.categories_tags?.join?.(" "), name].join(" "),
    ).replace(/\bwhisky\b/g, "whiskey") +
    " ";
  const category =
    [...types]
      .sort((a, b) => b.length - a.length)
      .find((t) => tags.includes(" " + normalize(t) + " ")) || "";
  // Never infer ABV from a per-100-gram nutrient or origin from a market of sale.
  const unit = text(p.nutriments?.alcohol_unit).toLowerCase();
  const val = Number(p.nutriments?.alcohol_value);
  const abv =
    ["% vol", "%vol", "% vol.", "% abv", "%abv"].includes(unit) &&
    val > 0 &&
    val <= 100 &&
    Math.abs(val * 100 - Math.round(val * 100)) < 1e-6 &&
    (!known?.abv || val === Number(known.abv))
      ? String(val)
      : "";
  return {
    name,
    brand,
    category,
    barcode: code,
    size,
    abv,
    source:
      "Open Food Facts · ODbL · https://world.openfoodfacts.org/product/" + id,
  };
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cache = new Map();
function remember(key, value) {
  if (cache.size >= 50) cache.delete(cache.keys().next().value);
  cache.set(key, { value, until: Date.now() + 15 * 60 * 1000 });
  return value;
}
function recent(key) {
  const result = cache.get(key);
  return result?.until > Date.now() ? result.value : undefined;
}
let nextProduct = 0,
  nextPrice = 0;
export function productURL(code) {
  if (!validCode(code)) throw Error("Invalid product number.");
  return (
    "https://world.openfoodfacts.org/api/v2/product/" +
    code +
    ".json?fields=code,product_name,product_name_en,brands,quantity,categories,categories_tags,nutriments,image_front_url,image_front_small_url"
  );
}
// Restrict front-image paths to the exact product. Reject tracking URLs and
// cross-product substitutions even when they share the official CDN.
export function frontImages(p, code) {
  const urls = new Set([p.image_front_url, p.image_front_small_url]);
  return [...urls].filter((url) => {
    if (typeof url !== "string") return false;
    const match = url.match(
      /^https:\/\/images\.openfoodfacts\.org\/images\/products\/([0-9/]+)\/front_[a-z_]+\.\d+\.\d+\.(?:jpg|png|webp)$/i,
    );
    return !!match && sameCode(match[1].replaceAll("/", ""), code);
  });
}
export async function productImage(p, code) {
  for (const url of frontImages(p, code)) {
    if (
      typeof url !== "string" ||
      !url.startsWith("https://images.openfoodfacts.org/images/products/")
    )
      continue;
    try {
      const r = await fetch(url, options(4000));
      const type = r.headers.get("content-type")?.split(";")[0];
      if (
        !r.ok ||
        !/^image\/(jpeg|png|webp)$/.test(type) ||
        Number(r.headers.get("content-length")) > 500000
      )
        continue;
      const blob = await r.blob();
      if (!blob.size || blob.size > 500000) continue;
      const decoded = await createImageBitmap(blob);
      const ok =
        decoded.width >= 40 &&
        decoded.height >= 40 &&
        decoded.width * decoded.height <= 4000000;
      decoded.close();
      if (!ok) continue;
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch {
      /* Photo failure must not discard good metadata. */
    }
  }
}
export async function lookup(code) {
  const codes = equivalentCodes(code),
    key = "product:" + codes[0],
    cached = recent(key);
  if (cached) return { ...cached, barcode: code };
  if (Date.now() < nextProduct)
    throw Error("Please wait before the next lookup.");
  for (const candidate of codes) {
    if (nextProduct > Date.now()) await pause(nextProduct - Date.now());
    nextProduct = Date.now() + 1500;
    const r = await fetch(productURL(candidate), options(6500));
    if (r.status === 404) continue;
    if (!r.ok) throw Error("Open Food Facts is unavailable.");
    const data = await r.json();
    if (data.status === 0) continue;
    const item = parseProduct(data, code);
    const photo = await productImage(data.product, code);
    if (photo) {
      item.photo = photo;
      if (await reviewedImage(code, photo)) item.reviewedImage = true;
      item.source += " · photo © Open Food Facts contributors · CC BY-SA 3.0";
    }
    return remember(key, item);
  }
  throw Error("No exact barcode match.");
}
export function priceURL(code) {
  const params = new URLSearchParams({
    product_code__in: equivalentCodes(code).join(","),
    currency: "USD",
    duplicate_of__isnull: "true",
    order_by: "-date",
    size: "25",
  });
  return "https://prices.openfoodfacts.org/api/v1/prices?" + params;
}
export function observations(
  data,
  code,
  today = new Date().toISOString().slice(0, 10),
) {
  if (!Array.isArray(data?.items))
    throw Error("Unexpected Open Prices response.");
  const items = new Map();
  for (const r of data.items) {
    if (
      !r ||
      r.duplicate_of != null ||
      r.type !== "PRODUCT" ||
      !sameCode(r.product_code, code) ||
      r.currency !== "USD" ||
      (r.price_per != null && r.price_per !== "UNIT") ||
      r.price_is_discounted !== false ||
      !Number.isSafeInteger(r.id) ||
      r.id < 1 ||
      !/^\d{4}-\d\d-\d\d$/.test(r.date) ||
      !Number.isFinite(Date.parse(r.date)) ||
      new Date(r.date).toISOString().slice(0, 10) !== r.date ||
      r.date > today ||
      !/^\d+(?:\.\d{1,3})?$/.test(String(r.price)) ||
      Number(r.price) <= 0 ||
      Number(r.price) > 1000000 ||
      Math.abs(Number(r.price) * 100 - Math.round(Number(r.price) * 100)) > 1e-6
    )
      continue;
    const kind = {
      PRICE_TAG: "Retail ask",
      RECEIPT: "Reported receipt",
      SHOP_IMPORT: "Retail ask",
    }[r.proof?.type];
    if (typeof kind !== "string") continue;
    const place = [
      text(r.location?.osm_address_city),
      text(r.location?.osm_address_country_code).toUpperCase(),
    ]
      .filter(Boolean)
      .join(", ");
    items.set(r.id, {
      kind,
      amount: Number(r.price),
      date: r.date,
      currency: "USD",
      confidence: "Low",
      source:
        "Open Prices · ODbL · " +
        (place || "Location unknown") +
        " · https://prices.openfoodfacts.org/api/v1/prices/" +
        r.id,
    });
  }
  return [...items.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export const openPrices = {
  async history(code) {
    const key = "prices:" + equivalentCodes(code)[0],
      cached = recent(key);
    if (cached) return cached;
    if (Date.now() < nextPrice) throw Error("Wait a moment and try again.");
    nextPrice = Date.now() + 2000;
    const r = await fetch(priceURL(code), options(7000));
    if (!r.ok) throw Error("Open Prices is unavailable.");
    return remember(key, observations(await r.json(), code));
  },
};
