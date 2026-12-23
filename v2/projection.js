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
            ) &&
            /^\d{8,14}$/.test(r.barcode)
          )
            out.source =
              "Open Food Facts · ODbL · image CC BY-SA · https://world.openfoodfacts.org/product/" +
              r.barcode;
          out[k] = v;
        }
      }
      return out;
    });
}
