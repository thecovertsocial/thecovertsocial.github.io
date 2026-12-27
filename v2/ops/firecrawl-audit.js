// Offline audit of Firecrawl Local responses for the two authorized downloads.
// Never follow links in the data, publish a changed snapshot or modify a feed.
import { readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { parse } from "csv-parse/sync";
import { verifyFeeds } from "../intelligence/feeds.js";
import { indexPrices } from "../intelligence/listings.js";
import { printedListing } from "../intelligence/label-reference.js";
function check(valid, message) {
  if (!valid) throw Error(message);
}
function extract(path, extension, sha) {
  check(
    path && statSync(path).size < 1500000,
    "Supply two bounded Firecrawl Local responses",
  );
  const result = JSON.parse(readFileSync(path, "utf8"));
  const { rawHtml, source, metadata: m } = result.data || {};
  const expected = "https://barreldex.com/data/bottles." + extension;
  check(
    result.success === true &&
      source === "local" &&
      m?.engine === "local-fetch" &&
      m.creditsUsed === 0 &&
      m.statusCode === 200 &&
      m.sourceURL === expected &&
      m.url === expected &&
      m.contentType?.split(";")[0] ===
        (extension === "json" ? "application/json" : "text/csv") &&
      typeof rawHtml === "string",
    "Require a direct zero-credit download from the reviewed source",
  );
  check(
    createHash("sha256").update(rawHtml).digest("hex") === sha,
    "Snapshot changed. Review license and fields before updating.",
  );
  return rawHtml;
}
const rows = JSON.parse(
  extract(
    process.argv[2],
    "json",
    "efd741cf0b0d965b2e6340fb7a76f7e404106c546ae78d8514738b6c2a7c6d91",
  ),
);
const csv = parse(
  extract(
    process.argv[3],
    "csv",
    "f5ff326cf20c7826a1a6d8ff96e56eda1478e557be2d4e4eb426ec263a2d3cef",
  ),
  { columns: true },
);
const byId = new Map(csv.map((r) => [r.slug, r]));
check(
  rows.length === csv.length &&
    byId.size === rows.length &&
    new Set(rows.map((r) => r.slug)).size === rows.length,
  "Missing or ambiguous identifiers",
);
for (const row of rows) {
  const match = byId.get(row.slug);
  for (const field of [
    "name",
    "nc_code",
    "category",
    "proof",
    "size_ml",
    "age_years",
  ])
    check(
      match && match[field] === String(row[field] ?? ""),
      "Identity disagreement",
    );
  for (const key of ["NC", "VA", "PA", "MSRP"]) {
    const item =
      key === "MSRP" ? row.msrp : row.prices.find((p) => p.state === key);
    const amount = match[key.toLowerCase() + "_usd"];
    check(
      item?.amount_usd == null
        ? amount === ""
        : amount !== "" && Number(amount) === item.amount_usd,
      "Price disagreement",
    );
  }
}
const { prices } = JSON.parse(gunzipSync(verifyFeeds()));
const find = indexPrices(prices);
let checks = 0,
  labels = 0;
for (const p of prices) {
  const matched = rows.filter(
    (r) => r.name === p.name && r.size_ml === p.size && r.proof === p.proof,
  );
  check(matched.length === 1, "Catalog identity changed");
  const [r] = matched;
  for (const e of p.entries) {
    const original = e.kind.endsWith("MSRP")
      ? r.msrp
      : r.prices.find((t) => e.kind === t.state + " retail listing");
    check(
      original &&
        !original.unverified &&
        original.amount_usd === e.amount &&
        original.retrieved === e.date &&
        original.url === e.url &&
        original.source === e.source,
      "Dated price or attribution mismatch",
    );
    checks++;
  }
  const label = p.name + " " + p.proof + " proof " + p.size + " mL";
  if (printedListing({}, label, find)) labels++;
  check(!printedListing({}, label + " 1000 mL", find), "Conflicting volume");
}
console.log({
  downloadRows: rows.length,
  retained: prices.length,
  verifiedEntries: checks,
  exactSyntheticLabels: labels,
  secondaryRows: rows.filter((r) => r.secondary).length,
  creditsUsed: 0,
});
