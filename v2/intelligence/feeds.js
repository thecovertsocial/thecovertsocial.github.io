import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
export function verifyFeeds() {
  const bytes = readFileSync(new URL("./feeds.json.gz", import.meta.url));
  if (
    createHash("sha256").update(bytes).digest("hex") !==
    "eb5f63cfa3a4badb6c2891451730502d951a6eff5f4df3a7b0b268b3c7575066"
  )
    throw Error("Unexpected price or label index");
  return bytes;
}
const key = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(?:years?|yrs?|yo)\b(?: old\b)?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
let cache;
function load() {
  if (cache) return cache;
  const { prices, labels } = JSON.parse(gunzipSync(verifyFeeds()));
  const indexed = new Map(),
    starts = new Map();
  for (const p of prices) {
    const k = key(p.name);
    indexed.set(k, indexed.has(k) ? null : p);
  }
  for (const label of labels) {
    const name = key(label),
      [first] = name.split(" ");
    if (!starts.has(first)) starts.set(first, []);
    starts.get(first).push({ name, label });
  }
  return (cache = { indexed, starts });
}
// Never attach these to an inventory valuation or use them to fill fields.
// The worker can only see the name and GTIN. Repeat checks on the owner client.
export function references(row, hints) {
  const { indexed, starts } = load();
  const name = key(row.name),
    listing = indexed.get(name),
    out = {};
  if (listing) out.listing = listing;
  if (!hints || name.length < 5) return out;
  const numbers = (s) => (s.match(/\d+/g) || []).join(",");
  const [first] = name.split(" ");
  const related = (starts.get(first) || [])
    .filter(
      (r) =>
        r.name !== name &&
        r.name.startsWith(name + " ") &&
        numbers(r.name) === numbers(name),
    )
    .sort((a, b) => a.name.length - b.name.length)
    .slice(0, 3)
    .map((r) => r.label);
  if (related.length) out.related = related;
  return out;
}
