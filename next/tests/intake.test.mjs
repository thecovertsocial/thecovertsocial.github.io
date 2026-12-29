import test from "node:test";
import assert from "node:assert/strict";

import { parseLine, parseList, duplicates, searchCollection } from "../engine/intake.js";

test("parses a receipt-style line", () => {
  const draft = parseLine("Weller Full Proof 2023 750ml $59.99 x2");
  assert.equal(draft.qty, 2);
  assert.equal(draft.price, 59.99);
  assert.equal(draft.size, 750);
  assert.match(draft.name, /WELLER/);
});

test("does not mistake a year for a price", () => {
  const draft = parseLine("Blanton's Single Barrel 2024");
  assert.equal(draft.price, undefined);
  assert.equal(draft.year, 2024);
});

test("does not mistake a bottle size for a price", () => {
  const draft = parseLine("Lagavulin 16 750ml");
  assert.equal(draft.price, undefined);
  assert.equal(draft.size, 750);
});

test("reads a dollar-marked price without decimals", () => {
  const draft = parseLine("Eagle Rare 17 $100");
  assert.equal(draft.price, 100);
});

test("parses a whole pasted list and skips comments", () => {
  const drafts = parseList(`
    # allocation haul
    Weller Full Proof 750ml $59.99
    Eagle Rare 17 $99.99
    Lagavulin 16 750ml $94.99
  `);
  assert.equal(drafts.length, 3);
  assert.deepEqual(
    drafts.map((d) => d.price),
    [59.99, 99.99, 94.99],
  );
});

test("detects duplicate lines in a collection", () => {
  const records = [
    { id: "1", name: "Weller Full Proof", brand: "Weller", size: 750, qty: 1 },
    { id: "2", name: "Weller Full Proof", brand: "Weller", size: 750, qty: 2 },
    { id: "3", name: "Lagavulin 16", brand: "Lagavulin", size: 750, qty: 1 },
  ];
  const groups = duplicates(records);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].records.length, 2);
  assert.equal(groups[0].qty, 3);
});

test("search forgives a typo the shipped substring search would miss", () => {
  const records = [
    { id: "1", name: "Weller Full Proof", brand: "Weller" },
    { id: "2", name: "Lagavulin 16", brand: "Lagavulin" },
  ];
  const hits = searchCollection(records, "weller ful proof");
  assert.equal(hits[0].id, "1");

  const fuzzy = searchCollection(records, "lagavuln");
  assert.equal(fuzzy[0].id, "2");
});

test("empty query returns the collection unchanged", () => {
  const records = [{ id: "1", name: "A" }];
  assert.equal(searchCollection(records, "").length, 1);
});
