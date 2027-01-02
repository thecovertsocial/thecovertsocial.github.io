// Offline audit only. Optionally check a local full-reader run and private
// response recordings against the reviewed, versioned public test manifest.
// No expected result or product metadata goes into the app's recognizer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { createRecognizer } from "../intelligence/recognition.js";
import { verifyCatalog } from "../intelligence/research.js";
import { mergeReadings } from "../view-evidence.js";
import { reviewVision } from "./vision-review.js";
import { readReply } from "./cloudflare-vision.js";
import codes from "../docs/off-codes.json" with { type: "json" };
import { validCode } from "../catalog.js";
const lines = (path) =>
  readFileSync(path, "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
const inputs = lines("docs/panel-12.jsonl");
const panel = inputs.filter((x) => x.view === 1);
const groups = new Set(panel.map((x) => x.group));
const ids = new Set(panel.map((x) => x.code));
assert.equal(panel.length, 31);
assert.equal(ids.size, panel.length);
assert.equal(new Set(inputs.map((x) => x.sha256)).size, 41);
const previous = lines("docs/label-panel.jsonl");
assert(
  !previous.some(
    (x) => ids.has(x.code) || inputs.some((p) => p.sha256 === x.sha256),
  ),
);
assert(
  codes.products.every((x) => validCode(x.barcode) && !ids.has(x.barcode)),
);
assert.equal(
  new Set(codes.products.map((x) => x.barcode)).size,
  codes.products.length,
);
const [file, folder] = process.argv.slice(2);
if (file) {
  const readings = new Map(lines(file).map((x) => [x.file, x.text]));
  const rec = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
  for (const entry of panel) {
    const views = inputs.filter((x) => x.code === entry.code);
    const text = mergeReadings(
      views.map((x) => {
        assert(readings.has(x.file), x.file);
        return readings.get(x.file);
      }),
    );
    const result = rec({}, text),
      first = result.candidates[0];
    const label =
      first &&
      !result.multiple &&
      !result.needsYear &&
      !result.conflict &&
      !first.family &&
      !first.brandOnly
        ? first.label
        : null;
    const message =
      "Re-review case " + entry.case + " before counting a changed result.";
    assert.equal(label, entry.offlineName, message);
    if (!folder) continue;
    const { v } = JSON.parse(
      readFileSync(join(folder, "blind" + (entry.case - 1) + ".reply"), "utf8"),
    );
    const doc = JSON.parse(
      await readReply(Response.json(v), () => {}, undefined, true),
    );
    for (const local of ["", text]) {
      const review = reviewVision(doc, local, rec);
      const fields = review.details || review.transcription;
      assert.equal(fields?.name ?? null, entry.visionName, message);
      assert.equal(fields?.type, entry.visionStyle, message);
      assert.equal(review.id ?? null, local ? entry.catalogId : null, message);
      if (local)
        assert.deepEqual(Object.keys(fields || {}), entry.fields, message);
    }
  }
  console.log(
    "Matched recorded results with current OCR rankings" +
      (folder ? " and response validation" : ""),
  );
}
const count = (key) =>
  ["exact", "incorrect", "uncertain"].map(
    (label) => panel.filter((x) => x[key] === label).length,
  );
const times = panel
  .map((entry) =>
    inputs
      .filter((x) => x.code === entry.code)
      .reduce((sum, x) => sum + x.ocrMs, 0),
  )
  .sort((a, b) => a - b);
const sorted = panel.map((x) => x.ms).sort((a, b) => a - b);
console.log("Recorded study", {
  inputs: inputs.length,
  codes: ids.size,
  groups: groups.size,
  multiple: inputs.filter((x) => x.view === 2).length,
  vision: count("vision"),
  expressionAndSize: count("expressionAndSize"),
  sizes: count("sizeCheck"),
  offlineMedianMs: times[15],
  offlineP95Ms: times[29],
  matchingBarcode: inputs.filter((x) => x.decodedCode === x.code).length,
  wrongBarcode: inputs.filter((x) => x.decodedCode && x.decodedCode !== x.code)
    .length,
  offline: count("offline"),
  corroborated: panel.filter((x) => x.catalogId).length,
  neurons: panel.reduce((s, x) => s + x.neurons, 0),
  medianMs: sorted[15],
  p95Ms: sorted[29],
});
