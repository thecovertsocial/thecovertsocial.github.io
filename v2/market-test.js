import assert from "node:assert/strict";
import {
  readMarketFile,
  marketSources,
  checkedSKU,
  openPriceCards,
} from "./intelligence/market.js";
import { createRefresh, compatiblePhoto } from "./intelligence/refresh.js";
import { relatedLabels } from "./intelligence/related.js";
import { reviewedImage } from "./reviewed-photo.js";
import { reference } from "./reference.js";
import { verifyFeeds } from "./intelligence/feeds.js";
import { gunzipSync } from "node:zlib";
import { printedListing } from "./intelligence/label-reference.js";
import { indexPrices } from "./intelligence/listings.js";
const findPrice = indexPrices(JSON.parse(gunzipSync(verifyFeeds())).prices);
const label = "1792 Small Batch 93.7 PROOF 750 mL";
assert.equal(
  printedListing({}, label, findPrice).listing.name,
  "1792 Small Batch",
);
assert.equal(
  printedListing({}, "1792 Small Batch 46.85% ABV 75 cl", findPrice).listing
    .proof,
  93.7,
);
for (const bad of [
  "1792 Small Batch",
  "1792 Small Batch 750 mL",
  label + " 45% ABV",
  label + " Private",
  label + " 2024",
  label.replace("750", "700"),
  label.replace("93.7", "90"),
])
  assert(!printedListing({}, bad, findPrice));
for (const patch of [
  { age: "17" },
  { name: "1792" },
  { year: "2017" },
  { edition: "Pick" },
  { barcode: "080660001203" },
  { size: "700" },
  { proof: "100" },
])
  assert(!printedListing(patch, label, findPrice));
assert(!findPrice({ name: "Benchmark Old #8", age: "8" }));
assert(findPrice({ name: "1792 12 Year", age: "12" }));
const row = {
  name: "Example expression",
  brand: "Example",
  edition: "Edition B",
  year: "2014",
  age: "12",
  proof: 98,
  size: "750",
  value: "10",
};
const quote = {
  ...row,
  size: 750,
  type: "secondary",
  source: "Test source",
  amount: 50,
  currency: "USD",
  date: "2026-03-02",
  low: 40,
  high: 55,
  samples: 4,
};
const doc = (quotes) => ({ schema: "covert-quotes-1", quotes });
const load = (...quotes) => readMarketFile(row, doc(quotes), "2026-03-05");
const values = load(
  quote,
  quote,
  { ...quote, type: "hammer", currency: "GBP" },
  { ...quote, source: "Source B", type: "inclusive" },
);
assert.equal(values.length, 3);
assert.deepEqual(
  values.map((v) => v.kind),
  ["Secondary estimate", "Auction · hammer", "Auction · fees included"],
);
assert.equal(values[1].currency, "GBP");
assert.equal(values[0].samples, 4);
assert.equal(row.value, "10");
for (const patch of [
  { name: "Other" },
  { brand: "Wrong" },
  { age: "13" },
  { year: "" },
  { edition: "Edition C" },
  { size: 700 },
  { proof: 99 },
  { amount: 0 },
  { samples: 0 },
  { low: 51 },
  { high: 49 },
  { date: "2026-02-31" },
  { date: "2026-04-01" },
  { currency: "" },
  { source: "" },
  { type: "guess" },
  { barcode: "0082184080900" },
]) {
  assert.equal(load({ ...quote, ...patch }).length, 0, JSON.stringify(patch));
}
assert.throws(() => load(...Array(501).fill(quote)));
assert.equal(load({ ...quote, url: "javascript:alert(1)" })[0].url, undefined);
const { prices, labels } = JSON.parse(gunzipSync(verifyFeeds()));
const base = marketSources(prices);
const mi = {
  name: "Olmeca Altos Plata",
  brand: "Olmeca Altos",
  size: 375,
  proof: 80,
};
const shelf = (row) =>
  base(row).filter((x) => x.kind === "Minimum shelf price");
if (new Date().toISOString().slice(0, 10) >= "2026-11-01") {
  assert.equal(shelf(mi)[0].amount, 12.99);
  assert.equal(shelf({ ...mi, size: 750 })[0].amount, 24.99);
  assert.equal(
    shelf({ ...mi, name: "Olmeca Altos Reposado" })[0].amount,
    14.96,
  );
  for (const change of [
    { brand: "Other" },
    { edition: "Special" },
    { proof: 81 },
    { size: 700 },
    { barcode: "123" },
    { category: "Gin" },
    { abv: 41 },
  ])
    assert.equal(shelf({ ...mi, ...change }).length, 0);
  const gin = {
    name: "Bombay Sapphire",
    brand: "Bombay",
    proof: 94,
    size: 750,
  };
  assert.equal(shelf(gin)[0].amount, 24.99);
  assert.equal(shelf({ ...gin, proof: 80 }).length, 0);
}
const example = {
  name: "1792 Small Batch",
  size: 750,
  brand: "1792",
  proof: 93.7,
};
assert.equal(base(example).length, 2);
for (const change of [
  { size: "" },
  { size: 1000 },
  { proof: 92 },
  { edition: "2025" },
  { year: "2024" },
  { brand: "Other" },
])
  assert.equal(base({ ...example, ...change }).length, 0);
const r = reference[0],
  pic = {
    ...r,
    source:
      "Open Food Facts · ODbL · photo © Open Food Facts contributors · CC BY-SA 3.0",
    photo: "data:image/jpeg;base64,AA==",
  };
assert(checkedSKU(r) && compatiblePhoto(r, pic));
assert(!compatiblePhoto({ ...r, size: 375 }, pic));
assert(!compatiblePhoto(r, { ...pic, name: "Private pick" }));
assert(!compatiblePhoto(r, { ...pic, barcode: reference[1].barcode }));
assert(!(await reviewedImage("080686001409", pic.photo)));
const observation = {
  kind: "Retail ask",
  amount: 30,
  date: "2026-01-02",
  source: "Open Prices · Test",
  currency: "USD",
};
assert.equal(
  openPriceCards(r, [observation, { ...observation, kind: "Auction result" }])
    .length,
  1,
);
assert(!openPriceCards({ ...r, edition: "Limited" }, [observation]).length);
let t = 1,
  n = 0;
const test = createRefresh({
  lookup: async (code) => {
    assert.equal(code, r.barcode);
    n++;
    return pic;
  },
  history: async (code) => {
    assert.equal(code, r.barcode);
    return [observation];
  },
  now: () => t,
});
const state = { me: "own", owner: "own", rows: [r, r] };
await test.tick(state);
assert.equal(n, 0);
test.start("own");
await test.tick({ ...state, owner: "other" });
await test.tick({ ...state, pending: true });
await test.tick({ ...state, rows: [{ ...r, year: "2024" }] });
assert.equal(n, 0);
await Promise.all([test.tick(state), test.tick(state)]);
assert.equal(n, 1);
assert.equal(test.read("own", r).prices[0].amount, 30);
assert(!test.read("other", r));
assert(!test.read("own", { ...r, proof: 2 }));
t += 60000;
await test.tick(state);
assert.equal(n, 1);
t += 900000;
assert(!test.read("own", r));
for (let i = 0; i < 20; i++) {
  t += 900000;
  await test.tick(state);
}
assert.equal(n, 16);
test.stop();
assert(!test.read("own", r));
let resolve,
  attempts = 0;
const retry = createRefresh({
  lookup: async () => {
    attempts++;
    throw Error("offline");
  },
  history: async () => [observation],
  now: () => t,
});
retry.start("own");
await retry.tick(state);
assert.equal(retry.read("own", r).prices.length, 1);
t += 60000;
await retry.tick(state);
assert.equal(attempts, 1);
t += 60000;
await retry.tick(state);
assert.equal(attempts, 2);
const revoke = createRefresh({
  lookup: () => new Promise((r) => (resolve = r)),
  history: async () => [],
});
revoke.start("own");
const wait = revoke.tick(state);
revoke.stop();
resolve(pic);
await wait;
revoke.start("own");
assert(!revoke.read("own", r));
const related = relatedLabels(
  [
    "Example Reserve",
    "Example Reserve 12",
    "Example Reserve Private",
    "Example Reserve Release",
  ],
  { name: "Example" },
);
assert.deepEqual(related, ["Example Reserve"]);
assert.equal(
  relatedLabels(labels, { name: "Example", edition: "2014" }).length,
  0,
);
console.log(
  "PASS exact market comparisons, ranges, currencies, fee types, photo eligibility, expiry, account boundaries, retries, opt-out and budget",
);
