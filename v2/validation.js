// Firebase email/password accepts a six-character minimum by default.
export const passwordMin = 6;
export const passwordMax = 256;
export const validPassword = (value) =>
  typeof value === "string" &&
  value.length >= passwordMin &&
  value.length <= passwordMax;

const strings = [
  "brand",
  "name",
  "category",
  "status",
  "type",
  "edition",
  "distillery",
  "country",
  "region",
  "date",
  "location",
  "notes",
  "custom",
  "barcode",
  "source",
  "tasting",
  "valueSource",
  "confidence",
];
const numbers = [
  "qty",
  "price",
  "value",
  "age",
  "year",
  "proof",
  "abv",
  "size",
  "rating",
];
function valid(x) {
  if (
    !x ||
    typeof x.id !== "string" ||
    !x.id.trim() ||
    x.deleted === true ||
    typeof x.name !== "string" ||
    typeof x.brand !== "string" ||
    !x.name.trim() ||
    !x.brand?.trim()
  )
    return false;
  if (strings.some((k) => x[k] != null && typeof x[k] !== "string"))
    return false;
  if (
    numbers.some(
      (k) =>
        x[k] != null &&
        (!["number", "string"].includes(typeof x[k]) ||
          !Number.isFinite(+x[k]) ||
          +x[k] < 0),
    )
  )
    return false;
  if (
    !Number.isSafeInteger(Number(x.qty || 0)) ||
    +x.abv > 100 ||
    +x.rating > 5
  )
    return false;
  if (
    x.photo &&
    (typeof x.photo !== "string" ||
      !/^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(
        x.photo,
      ))
  )
    return false;
  if (
    x.history &&
    (!Array.isArray(x.history) ||
      !x.history.every(
        (h) =>
          h &&
          Number.isFinite(h.amount) &&
          h.amount >= 0 &&
          ["date", "source", "kind"].every((k) => typeof h[k] === "string"),
      ))
  )
    return false;
  return true;
}
export function validInventory(rows) {
  return (
    Array.isArray(rows) &&
    rows.length <= 20000 &&
    rows.every(valid) &&
    new Set(rows.map((x) => x.id)).size === rows.length
  );
}
