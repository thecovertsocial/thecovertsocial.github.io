import { relatedLabels } from "./intelligence/related.js";
import { printedListing } from "./intelligence/label-reference.js";
// Public, pinned reference data only. No inventory or account access.
import { createRecognizer } from "./intelligence/recognition.js";
import { indexPrices } from "./intelligence/listings.js";
const price = indexPrices(__PRICE_INDEX__);
async function initialize() {
  const response = await fetch("./catalog.bin", {
    credentials: __GIFT_MODE__ === "lab" ? "same-origin" : "omit",
    redirect: "error",
  });
  if (!response.ok) throw Error("Catalog unavailable");
  const raw = await response.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    hash !== "591c31d9a1adae3435eaae5eefdbd321dee4843ae01bb7d77aad91c91f6c5c6c"
  )
    throw Error("Catalog changed");
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return createRecognizer(await new Response(stream).json());
}
let ready;
self.onmessage = async ({ data: { ticket, row, text } }) => {
  try {
    const lookup = await (ready ??= initialize().catch((error) => {
      ready = null;
      throw error;
    }));
    const result = lookup(row, text);
    if (text && !result.conflict && !result.multiple && !result.needsYear)
      result.printed = printedListing(row, text, price);
    if (
      !text &&
      !result.candidates.length &&
      !result.needsYear &&
      !result.conflict
    )
      result.related = relatedLabels(__LABEL_INDEX__, row);
    self.postMessage({ ticket, ...result, listing: price(row) });
  } catch {
    self.postMessage({ ticket, unavailable: true });
  }
};
