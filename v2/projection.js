export const options = ["photo", "price", "value", "notes", "qty", "finished"];
const basic = [
  "name",
  "brand",
  "category",
  "type",
  "edition",
  "age",
  "year",
  "proof",
  "abv",
  "size",
  "distillery",
  "country",
  "region",
  "status",
];
export function project(records, settings = {}) {
  return records
    .filter(
      (r) =>
        r &&
        !r.deleted &&
        r.status !== "Wishlist" &&
        (settings.finished || r.status !== "Finished"),
    )
    .map((r) => {
      const out = {};
      for (const k of [
        ...basic,
        ...options.filter((k) => k !== "finished" && settings[k] === true),
      ]) {
        const v = r[k];
        if (typeof v === "string" || typeof v === "number") {
          if (k === "status" && !["Opened", "Unopened", "Finished"].includes(v))
            continue;
          if (
            k === "photo" &&
            !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)
          )
            continue;
          if (
            k === "photo" &&
            [r.source, r.photoCredit].some(
              (s) =>
                typeof s === "string" && s.startsWith("Open Food Facts · ODbL"),
            )
          ) {
            const credit = [r.photoCredit, r.source].find((s) =>
              s?.startsWith?.("Open Food Facts · ODbL"),
            );
            const id =
              credit.match(/openfoodfacts\.org\/product\/(\d{8,14})\b/)?.[1] ||
              r.barcode;
            if (!/^\d{8,14}$/.test(id)) continue;
            out.source =
              "Open Food Facts · ODbL · image © contributors CC BY-SA 3.0 · https://world.openfoodfacts.org/product/" +
              id +
              (credit.includes(" · Rotated") ? " · Rotated" : "");
          }
          out[k] = v;
        }
      }
      return out;
    });
}
