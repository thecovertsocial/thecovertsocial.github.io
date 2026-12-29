import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { parseLabel, createIndex, search, mergeCandidate } from "../engine/recognize.js";
import { normalizeText, skeleton } from "../engine/text.js";

const here = dirname(fileURLToPath(import.meta.url));
const rows = JSON.parse(gunzipSync(readFileSync(join(here, "../../catalog.bin"))).toString("utf8"));
const index = createIndex(rows);

const top = (text) => search(index, parseLabel(text), { limit: 5 })[0];

test("catalogue index covers the shipped data set", () => {
  assert.equal(rows.length, 12473);
  assert.ok(index.postings.size > 8000, `inverted index had ${index.postings.size} tokens`);
});

test("parses proof, age, size and ABV from a label", () => {
  const parsed = parseLabel(`EAGLE RARE\n17 YEARS OLD\nKENTUCKY STRAIGHT BOURBON\n101 PROOF\n750 ML`);
  assert.equal(parsed.fields.proof, 101);
  assert.equal(parsed.fields.age, 17);
  assert.equal(parsed.fields.size, 750);
  assert.equal(parsed.fields.category, "Bourbon");
});

test("converts 43% ALC/VOL and 1.75 L correctly", () => {
  const parsed = parseLabel("LAGAVULIN 16 YEARS 43% ALC/VOL 1.75 L");
  assert.equal(parsed.fields.abv, 43);
  assert.equal(parsed.fields.size, 1750);
  assert.equal(parsed.fields.age, 16);
});

test("withholds a proof that disagrees with its ABV", () => {
  // 50% ABV is 100 proof, so the printed 90 is wrong. The shipped 2.1 reader
  // now owns this check and withholds both fields rather than keeping either.
  const parsed = parseLabel("HOUSE BOURBON 90 PROOF 50% ALC/VOL");
  assert.equal(parsed.fields.proof, undefined);
  assert.equal(parsed.fields.abv, undefined);
  assert.equal(parsed.warnings.length, 1);
  assert.match(parsed.warnings[0], /more than one way/);
});

test("reads OCR confusions: PRO0F, ANT1QUE, WEL1ER", () => {
  assert.equal(skeleton(normalizeText("PRO0F")), skeleton("PROOF"));
  assert.equal(skeleton(normalizeText("ANT1QUE")), skeleton("ANTIQUE"));
  assert.equal(skeleton(normalizeText("WEL1ER")), skeleton("WELLER"));
  const parsed = parseLabel("WEL1ER ANT1QUE 107\n107 PRO0F\n750ML");
  assert.equal(parsed.fields.proof, 107);
});

test("identifies Weller Full Proof from label text", () => {
  const result = top(`WELLER\nFULL PROOF\nKENTUCKY STRAIGHT BOURBON WHISKEY\n114 PROOF · 750 ML\nBUFFALO TRACE DISTILLERY`);
  assert.match(result.entry.brand, /Weller/i);
  assert.equal(result.entry.proof, "114");
  assert.equal(result.band, "strong");
  assert.ok(result.score > 0.6, `score was ${result.score}`);
});

test("identifies Lagavulin 16 and matches its age", () => {
  const result = top(`LAGAVULIN\nAGED 16 YEARS\nISLAY SINGLE MALT SCOTCH WHISKY\n43% ALC/VOL\n750 ML`);
  assert.match(result.entry.brand, /Lagavulin/i);
  assert.equal(result.entry.age, "16");
  assert.equal(result.entry.category, "Scotch");
});

test("identifies Blanton's by proof when the name is split across lines", () => {
  const result = top(`BLANTON'S\nORIGINAL SINGLE BARREL\nKENTUCKY STRAIGHT BOURBON\n93 PROOF\n750 ML`);
  assert.match(result.entry.brand, /Blanton/i);
  assert.equal(result.entry.proof, "93");
});

test("still finds the family when the exact age is not in the catalogue", () => {
  // The catalogue has Eagle Rare 10 and the 20-year releases, not a 17.
  const result = top(`EAGLE RARE\n17 YEARS OLD\nKENTUCKY STRAIGHT BOURBON\n101 PROOF\n750 ML`);
  assert.match(result.entry.brand, /Eagle Rare/i);
  assert.ok(["strong", "possible"].includes(result.band));
});

test("resolves a store pick read with OCR noise", () => {
  const results = search(
    index,
    parseLabel(`WELLER ANT1QUE 107\nSTORE PICK - SELECTED BY MAIN ST WINE\n107 PRO0F   750ML\nAGED 7 YEARS`),
    { limit: 5 },
  );
  assert.ok(results.length > 0);
  assert.ok(
    results.slice(0, 3).some((r) => /Weller/i.test(r.entry.brand) && r.entry.proof === "107"),
    `top brands were ${results.map((r) => r.entry.brand).join(", ")}`,
  );
});

test("returns nothing confident for nonsense text", () => {
  const results = search(index, parseLabel("LOT 42 BARREL 7 RICKHOUSE B"), { limit: 5 });
  assert.ok(results.every((r) => r.band !== "strong"), "nonsense should not be a strong match");
});

test("merging a candidate fills blanks but never overwrites label facts", () => {
  const parsed = parseLabel("WELLER FULL PROOF 114 PROOF 750 ML");
  const candidate = search(index, parsed, { limit: 1 })[0];
  const { record, applied } = mergeCandidate({ id: "x", qty: 1, proof: 120 }, candidate, parsed);
  assert.equal(record.proof, 114, "parsed label proof wins");
  assert.ok(applied.includes("brand"));
  assert.equal(record.id, "x");
});

test("index build and query stay fast", () => {
  const started = performance.now();
  const fresh = createIndex(rows);
  const buildMs = performance.now() - started;
  const queryStart = performance.now();
  for (let i = 0; i < 20; i++) search(fresh, parseLabel("WELLER FULL PROOF 114 PROOF 750 ML"));
  const perQuery = (performance.now() - queryStart) / 20;
  assert.ok(buildMs < 4000, `index build took ${buildMs} ms`);
  assert.ok(perQuery < 60, `query took ${perQuery} ms`);
});
