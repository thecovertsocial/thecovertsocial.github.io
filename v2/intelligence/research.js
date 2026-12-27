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
import { createMatcher } from "./matcher.js";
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
let matcher;
function choices(row) {
  matcher ??= createMatcher(JSON.parse(gunzipSync(verifyCatalog())));
  return matcher(row);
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
export async function retailResearch(code, readURL = read) {
  const response = await readURL(priceURL(code));
  if (!response) throw Error("Retail provider unavailable");
  return observations(JSON.parse(response.bytes), code);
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
