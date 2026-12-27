// COLA Cloud LLC (2026), Whiskey, Beer and California Wine Label Metadata.
// CC BY 4.0. Use the exact source in REAL-PHOTOS.md. No OCR or prices imported.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { validCode } from "../catalog.js";
import { reference } from "../reference.js";
const input = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(input).digest("hex") !==
  "d54398f6c022eee8c49107ec7f05e2bc0fe9df5f778e0cd1d0819b43b4b4772b"
)
  throw Error("Review the dataset version before importing");
const rows = parse(input, { columns: true });
const code = (r) => r.BARCODE_VALUE.padStart(14, "0");
const seen = new Set(reference.map((r) => r.barcode.padStart(14, "0")));
const records = [];
for (const row of rows) {
  if (
    row.SAMPLE_COHORT !== "whisky_class_100_199" ||
    row.APPLICATION_STATUS !== "approved" ||
    !validCode(row.BARCODE_VALUE) ||
    seen.has(code(row)) ||
    rows.filter((x) => code(x) === code(row)).length !== 1
  )
    continue;
  const brand = row.BRAND_NAME.trim(),
    product = row.PRODUCT_NAME.trim();
  if (
    !brand ||
    !product ||
    /[<>\r\n]/.test(brand + product) ||
    !/^\d{14}$/.test(row.TTB_ID)
  )
    continue;
  const name = product.toLowerCase().startsWith(brand.toLowerCase())
    ? product
    : brand + " " + product;
  records.push({
    brand,
    name,
    barcode: row.BARCODE_VALUE,
    approval: row.TTB_ID,
    date: row.APPROVAL_DATE,
  });
  seen.add(code(row));
}
writeFileSync(
  new URL("./approvals.json", import.meta.url),
  JSON.stringify(records, null, 2) + "\n",
);
console.log("Unique review-only approvals", records.length);
