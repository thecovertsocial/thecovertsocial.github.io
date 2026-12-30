// Accept only hash-checked local OCR output from ops/independent-ocr.js.
// Compare against reviewed suggestions. New/different IDs always require
// human review. Neither metadata nor expected IDs enter recognition.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createRecognizer } from "../intelligence/recognition.js";
import { verifyCatalog } from "../intelligence/research.js";
import { mergeReadings } from "../view-evidence.js";
const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
const lines = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
const ocr = new Map(
  process.argv
    .slice(2)
    .flatMap(lines)
    .map((x) => [x.file, x.text]),
);
const groups = new Map(),
  hashes = new Set();
for (const x of lines("docs/label-panel.jsonl")) {
  assert(!hashes.has(x.sha256));
  hashes.add(x.sha256);
  assert.equal(typeof ocr.get(x.file), "string", "Missing " + x.file);
  if (!groups.has(x.code)) groups.set(x.code, { x, parts: [] });
  groups.get(x.code).parts.push(ocr.get(x.file));
}
function top(text) {
  if (!text) return null;
  const r = recognize({}, text),
    c = r.candidates[0];
  if (!c || r.conflict || r.multiple || r.needsYear || c.family || c.brandOnly)
    return null;
  return Number(c.id);
}
const counts = {};
let review = 0;
for (const { x, parts } of groups.values()) {
  if (x.group === "mismatched") continue;
  for (const [which, t] of [
    ["first", parts[0]],
    ["combined", mergeReadings(parts)],
  ]) {
    const id = top(t);
    const key = x.group + " " + which;
    const c = (counts[key] ??= {
      exact: 0,
      incorrect: 0,
      uncertain: 0,
      review: 0,
    });
    if (id !== x[which]) {
      console.log("Recheck", x.code, which, x[which], "->", id);
      review++;
      c.review++;
    } else
      c[
        id === null ? "uncertain" : id === x.reviewedID ? "exact" : "incorrect"
      ]++;
  }
}
console.table(counts);
if (review) process.exitCode = 1;
