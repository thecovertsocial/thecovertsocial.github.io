import test from "node:test";
import assert from "node:assert/strict";

import { valueBottle, portfolio, matchTier, recencyWeight, weightedMedian } from "../engine/valuation.js";
import { MARKET_TIERS } from "../data/market.js";

const TODAY = Date.parse("2026-12-29");

test("matches the longest tier so proof variants stay separate", () => {
  assert.equal(
    matchTier({ brand: "Colonel E.H. Taylor Jr.", edition: "Small Batch" }, MARKET_TIERS).low,
    110,
  );
  assert.equal(
    matchTier({ brand: "Colonel E.H. Taylor Jr.", edition: "Barrel Proof" }, MARKET_TIERS).low,
    320,
  );
});

test("finds a tier through an age, not just a name", () => {
  const tier = matchTier({ brand: "Pappy Van Winkle's Family Reserve", age: 15 }, MARKET_TIERS);
  assert.ok(tier, "expected a 15-year tier");
  assert.equal(tier.low, 1400);
});

test("comps outrank the curated tier and set confidence", () => {
  const value = valueBottle(
    {
      brand: "Weller",
      edition: "Full Proof",
      comps: [
        { amount: 240, source: "auction", date: "2026-06-01" },
        { amount: 260, source: "group", date: "2026-09-01" },
      ],
    },
    { tiers: MARKET_TIERS, today: TODAY },
  );
  assert.equal(value.basis, "comps");
  assert.equal(value.confidence, "High");
  assert.ok(value.point >= 240 && value.point <= 260, `point was ${value.point}`);
  assert.ok(value.low < value.point && value.high > value.point);
});

test("a single comp is Medium confidence, not High", () => {
  const value = valueBottle(
    { brand: "Blanton's", comps: [{ amount: 120, source: "receipt", date: "2026-11-01" }] },
    { tiers: MARKET_TIERS, today: TODAY },
  );
  assert.equal(value.confidence, "Medium");
});

test("stale comps are down-weighted but not discarded", () => {
  const fresh = recencyWeight("2026-12-01", TODAY);
  const old = recencyWeight("2024-01-01", TODAY);
  assert.ok(fresh > old);
  assert.ok(old > 0);
});

test("falls back to cost basis and says so", () => {
  const value = valueBottle(
    { brand: "Some Local Bottle", price: 60, date: "2025-01-01" },
    { tiers: MARKET_TIERS, today: TODAY },
  );
  assert.equal(value.basis, "cost");
  assert.equal(value.confidence, "Low");
  assert.equal(value.point, 60);
  assert.match(value.reasons[0].detail, /what you paid/);
});

test("never invents a value when there is nothing to go on", () => {
  const value = valueBottle({ brand: "Mystery Bottle" }, { tiers: MARKET_TIERS, today: TODAY });
  assert.equal(value.point, undefined);
  assert.equal(value.confidence, "None");
});

test("weighted median follows recency weights", () => {
  assert.equal(weightedMedian([{ amount: 100, weight: 3 }, { amount: 200, weight: 1 }]), 100);
  assert.equal(weightedMedian([{ amount: 100, weight: 1 }, { amount: 200, weight: 3 }]), 200);
});

test("portfolio totals, gain and concentration add up", () => {
  const records = [
    { id: "1", name: "Weller Full Proof", brand: "Weller", edition: "Full Proof", qty: 2, price: 60, distillery: "Buffalo Trace" },
    { id: "2", name: "Lagavulin 16", brand: "Lagavulin", age: 16, qty: 1, price: 95, distillery: "Lagavulin" },
    { id: "3", name: "Mystery", brand: "Unknown", qty: 1, distillery: "Unknown" },
  ];
  const roll = portfolio(records, { tiers: MARKET_TIERS, today: TODAY });
  assert.equal(roll.bottles, 4);
  assert.equal(roll.lines, 3);
  assert.equal(roll.cost, 215);
  assert.ok(roll.point > roll.cost, "allocated bourbon should value above cost");
  assert.equal(roll.byConfidence.None, 1);
  assert.equal(roll.unpriced.length, 1);
  assert.ok(roll.concentration > 0.5, "Weller x2 should dominate this tiny portfolio");
  assert.equal(roll.low <= roll.point && roll.point <= roll.high, true);
});
