// Offline imports only. A changed digest requires a source and license review.
import { parse } from "csv-parse/sync";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
const sha = (b) => createHash("sha256").update(b).digest("hex");
function pinned(file, hash) {
  const b = readFileSync(file);
  if (sha(b) !== hash) throw Error("Unexpected input digest");
  return b.toString();
}
const shelves = JSON.parse(
  pinned(
    process.argv[2],
    "efd741cf0b0d965b2e6340fb7a76f7e404106c546ae78d8514738b6c2a7c6d91",
  ),
);
const dram = parse(
  pinned(
    process.argv[3],
    "043ebd5eda6489bd7858cf2ebd46f65b922be28e359cb442cb54a85afc2f5c4d",
  ),
  { columns: true },
);
const norm = (s) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const valid = (s) =>
  s && s.length <= 150 && !/[<>…\x00-\x1F]|\.\.\.|https?:|www\./i.test(s);
const listings = new Map();
for (const row of shelves) {
  const { name, proof, size_ml: size } = row;
  if (
    !valid(name) ||
    row.flags.some((x) => x.includes("name truncated")) ||
    ![700, 750].includes(size) ||
    !Number.isFinite(proof) ||
    proof <= 0 ||
    proof > 200
  )
    continue;
  const entries = [];
  for (const p of [...row.prices, row.msrp]) {
    if (
      !p ||
      p.unverified ||
      !p.url?.startsWith("https://") ||
      !p.source ||
      !Number.isFinite(p.amount_usd) ||
      p.amount_usd <= 0 ||
      p.amount_usd > 50000 ||
      !/^\d{4}-\d\d-\d\d$/.test(p.retrieved) ||
      new Date(p.retrieved).toISOString().slice(0, 10) !== p.retrieved ||
      p.retrieved > "2026-12-24"
    )
      continue;
    const kind =
      p === row.msrp
        ? {
            official: "Official MSRP",
            "press-reported": "Press-reported MSRP",
          }[p.type]
        : p.state === "NC" && p.note.startsWith("Uniform NC statewide")
          ? "NC retail listing"
          : p.state === "VA" && p.note.endsWith("matched on name + proof")
            ? "VA retail listing"
            : "";
    if (!kind || entries.some((e) => e.kind === kind)) continue;
    entries.push({
      kind,
      amount: p.amount_usd,
      date: p.retrieved,
      url: p.url,
      source: p.source,
      edition: p === row.msrp ? p.note : undefined,
    });
  }
  if (!entries.length) continue;
  const key = norm(name);
  // An ambiguous name is never resolved by source order.
  listings.set(key, listings.has(key) ? null : { name, proof, size, entries });
}
const labels = new Map();
for (const r of dram) {
  const name = r.name.trim().replace(/\s+/g, " ");
  if (
    !valid(name) ||
    !/^\d+$/.test(r.id) ||
    /\b(?:rum|vodka|gin|tequila|wine|beer|cognac|brandy|liqueur)\b/i.test(name)
  )
    continue;
  if (!/\b(?:whisk(?:e?y|ies)|bourbon|rye|scotch|single malt)\b/i.test(name))
    continue;
  const key = norm(name);
  if (key.length >= 6 && !labels.has(key)) labels.set(key, name);
}
const prices = [...listings.values()].filter(Boolean);
const result = gzipSync(
  JSON.stringify({ prices, labels: [...labels.values()] }),
  { level: 9 },
);
writeFileSync(new URL("./feeds.json.gz", import.meta.url), result);
console.log(
  sha(result),
  prices.length,
  labels.size,
  prices
    .flatMap((x) => x.entries)
    .reduce(
      (stats, e) => ({ ...stats, [e.kind]: (stats[e.kind] || 0) + 1 }),
      {},
    ),
);
