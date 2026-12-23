// Regenerate only from the pinned, reviewed release. Data is never executable.
import { parse } from "csv-parse/sync";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const raw = readFileSync(process.argv[2]);
const hash = createHash("sha256").update(raw).digest("hex");
if (hash !== "8711e4b3c0b4b8762ed4cf9c7afa8f02f09e8004b4412ff12c56c502f8385836")
  throw Error(
    "Source checksum mismatch. Review the manifest and license first.",
  );
const seen = new Map(),
  counts = {
    rows: 0,
    templates: 0,
    invalid: 0,
    duplicates: 0,
    weak: 0,
    conflicts: 0,
  };
const clean = (v) =>
  /^(null|n\/a|unknown|undisclosed|none|not disclosed|not specified|varies|—|-)(\b|$)/i.test(
    v.trim(),
  )
    ? ""
    : v.trim().replace(/\s+/g, " ");
for (const rawRow of parse(raw, {
  columns: true,
  bom: true,
  skip_empty_lines: true,
})) {
  counts.rows++;
  const r = Object.fromEntries(
    Object.entries(rawRow).map(([k, v]) => [k, clean(v)]),
  );
  if (r.is_template === "TRUE") {
    counts.templates++;
    continue;
  }
  const urls = r.source_urls
    .split(/;\s*(?=https?:\/\/)/i)
    .map((u) => u.trim())
    .filter((u) => {
      try {
        const parsed = new URL(u);
        return (
          parsed.protocol === "https:" &&
          !parsed.username &&
          !parsed.password &&
          parsed.hostname.includes(".") &&
          u.length < 600
        );
      } catch {
        return false;
      }
    });
  const source = urls.find((u) => new URL(u).pathname.length > 1) || urls[0];
  const date = r.last_verified;
  const validDate =
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    date <= "2026-10-04" &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date);
  const abv = Number(r.abv),
    proof = Number(r.proof);
  if (
    !source ||
    !validDate ||
    !r.spirit_name ||
    r.spirit_name.length > 180 ||
    !r.spirit_type ||
    (r.abv && !(abv > 0 && abv <= 100)) ||
    (r.proof && !(proof > 0 && proof <= 200)) ||
    (abv && proof && Math.abs(abv * 2 - proof) > 0.11)
  ) {
    counts.invalid++;
    continue;
  }
  const row = {
    brand: r.spirit_name,
    category: r.spirit_type,
    distillery: r.distillery,
    style: [
      ...new Set(
        r.special_designation
          .split(";")
          .map((x) => x.trim())
          .filter(
            (x) => x && !/[$£€]|\b(SRP|MSRP|USD|price|GBP|EUR)\b/i.test(x),
          ),
      ),
    ].join(" · "),
    age: r.age_statement.match(/^(\d+) Years?$/i)?.[1],
    abv: abv ? String(abv) : "",
    proof: proof ? String(proof) : "",
    mashBill: r.mash_bill,
    edition: [r.batch_lot, r.vintage && "Label year " + r.vintage]
      .filter(Boolean)
      .join(" · "),
    source,
    date,
  };
  const key = [
    row.brand,
    row.category,
    row.distillery,
    row.style,
    row.edition,
    row.age,
  ]
    .join("|")
    .normalize("NFKC")
    .toLowerCase();
  const prior = seen.get(key);
  if (prior) {
    counts.duplicates++;
    for (const field of ["proof", "abv", "mashBill"])
      if (row[field] && prior[field] && row[field] !== prior[field]) {
        prior[field] = "";
        prior.conflict = true;
      }
    if (prior.conflict) counts.conflicts++;
    continue;
  }
  if (new URL(source).pathname.length < 2) counts.weak++;
  seen.set(key, row);
}
const rows = [...seen.values()].map((r, i) =>
  Object.fromEntries(
    Object.entries({ id: String(i + 1), ...r }).filter(([, v]) => v),
  ),
);
const file = gzipSync(JSON.stringify(rows), { level: 9 });
writeFileSync(new URL("./inventory.json.gz", import.meta.url), file);
console.log({
  ...counts,
  kept: rows.length,
  sha256: createHash("sha256").update(file).digest("hex"),
});
