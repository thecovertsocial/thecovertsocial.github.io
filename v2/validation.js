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
  "mashBill",
  "photoCredit",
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
const image = (value) =>
  typeof value === "string" &&
  /^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(value);
const role = (value) => ["Front", "Back", "Close-up"].includes(value);
function valid(x) {
  if (
    !x ||
    typeof x.id !== "string" ||
    !x.id.trim() ||
    x.deleted === true ||
    typeof x.name !== "string" ||
    !x.name.trim()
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
  if (x.photo && !image(x.photo)) return false;
  if (x.photoRole !== undefined && (!x.photo || !role(x.photoRole)))
    return false;
  if (
    x.extraPhotos !== undefined &&
    (!x.photo ||
      !Array.isArray(x.extraPhotos) ||
      x.extraPhotos.length > 2 ||
      !x.extraPhotos.every(
        (p) =>
          p &&
          image(p.photo) &&
          role(p.role) &&
          typeof p.credit === "string" &&
          p.credit.length <= 2000 &&
          Object.keys(p).length === 3,
      ) ||
      new TextEncoder().encode(JSON.stringify(x)).length > 850000)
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
