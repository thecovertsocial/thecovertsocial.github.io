import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { research, publicResearch, fill } from "./intelligence/research.js";
import { describe } from "./intelligence/firestore-queue.js";
import { configuration } from "./intelligence/firestore-worker.js";
import { dialogue } from "./intelligence/dialogue.js";
import { parseProduct, frontImages } from "./providers.js";
import { project } from "./projection.js";
import { validCode } from "./catalog.js";

const holdout = JSON.parse(readFileSync("docs/holdout.json"));
assert.equal(new Set(holdout.map((r) => r.barcode.padStart(14, "0"))).size, 39);
const expected = new Map([
  ["Glenkinchie", "12"],
  ["Pappy Van Winkle's Family Reserve", "15"],
  ["Loch Lomond", "12"],
  ["The Deveron", "12"],
  ["Oban", "14"],
]);
const counts = {};
for (const { name, barcode } of holdout) {
  assert(validCode(barcode));
  const info = research({ name });
  counts[info.status] = (counts[info.status] || 0) + 1;
  const { row } = fill({ name }, info);
  if (info.status !== "ready") {
    assert.deepEqual(row, { name });
    continue;
  }
  assert.equal(info.candidates[0].confidence, "Medium");
  assert.equal(expected.get(row.brand), row.age);
  assert(name.includes(row.brand) && name.includes(row.age));
  expected.delete(row.brand);
  for (const key of [
    "price",
    "value",
    "size",
    "abv",
    "proof",
    "year",
    "mashBill",
    "barcode",
  ])
    assert(!(key in row));
}
assert.equal(expected.size, 0);
assert.deepEqual(counts, { ready: 5, review: 16, manual: 18 });
console.log("PASS 39 unseen name-only cases", counts);
const name = "1792 Small Batch";
const priced = research({ name });
assert(
  priced.listing.entries.some(
    (e) => e.kind === "NC retail listing" && e.url.startsWith("https://"),
  ),
);
assert(!priced.observations.length);
for (const fields of [
  { size: 1000 },
  { proof: 20 },
  { edition: "private barrel" },
  { year: 2010 },
  { abv: "41" },
])
  assert(!research({ name, ...fields }).listing);
assert(research({ name: "Glenfiddich" }).related.length);
const code = "080244009236";
const photo =
  "https://images.openfoodfacts.org/images/products/008/024/400/9236/front_en.2.400.jpg";
const sample = { code, product_name: "Buffalo Trace", image_front_url: photo };
for (const val of [33.4172661870504, 40])
  assert.equal(
    parseProduct(
      {
        product: {
          ...sample,
          nutriments: { alcohol_value: val, alcohol_unit: "% vol" },
        },
      },
      code,
    ).abv,
    "",
  );
for (const dirty of [
  { product_name: "Bourbon (70CL)" },
  { brands: "Whiskey, Another brand" },
])
  assert.throws(() => parseProduct({ product: { ...sample, ...dirty } }, code));
assert.deepEqual(frontImages(sample, code), [photo]);
assert.deepEqual(frontImages(sample, "082184090466"), []);
const item = await publicResearch(code, async (u) => {
  if (u.includes("prices.")) throw Error("Unavailable");
  if (u === photo) return { bytes: Buffer.alloc(120), type: "image/jpeg" };
  return { bytes: Buffer.from(JSON.stringify({ product: sample })) };
});
assert(item.partial && !item.photo && item.product.name === "Buffalo Trace");
const [projected] = project(
  [
    {
      barcode: "082184090466",
      photo: "data:image/jpeg;base64,aA==",
      photoCredit:
        "Open Food Facts · ODbL · https://world.openfoodfacts.org/product/" +
        code +
        " · Rotated",
      source: "SECRET",
    },
  ],
  { photo: true },
);
assert(
  projected.source.includes(code) &&
    !projected.source.includes("SECRET") &&
    projected.source.endsWith("Rotated"),
);
console.log(
  "PASS dated price filters, catalog conflicts, photo rights, provider partial failure",
);
assert.throws(() =>
  configuration({
    RESEARCH_PROJECT: "production",
    RESEARCH_TARGET: "development",
    RESEARCH_API_KEY: "synthetic",
    RESEARCH_OWNER: "test",
  }),
);
assert.equal(
  configuration({ RESEARCH_TARGET: "emulator", RESEARCH_OWNER: "test" }).config
    .projectId,
  "demo-covert-social",
);
const bottle = { name: "Redbreast 12", id: "test" };
const job = {
  name: bottle.name,
  barcode: "",
  phase: "ready",
  token: crypto.randomUUID(),
  result: JSON.stringify(research(bottle)),
};
assert.equal(describe(job, bottle).status, "ready");
for (const patch of [{ proof: "100" }, { year: "1984" }, { brand: "Personal" }])
  assert.equal(describe(job, { ...bottle, ...patch }).status, "review");
for (const patch of [
  { barcode: code },
  { name: "Different" },
  { deleted: true },
])
  assert.equal(describe(job, { ...bottle, ...patch }).status, "manual");
for (const change of [
  { source: "javascript:void(0)" },
  { date: "2050-10-04" },
  { fields: { abv: "45", proof: "80" } },
  { fields: { notes: "x" } },
  { strong: false },
]) {
  const j = JSON.parse(job.result);
  Object.assign(j.candidates[0], change);
  assert.equal(
    describe({ ...job, result: JSON.stringify(j) }, bottle).status,
    "failed",
  );
}
for (const fake of [
  { status: "review" },
  {
    observations: [
      { amount: 100, kind: "Completed sale", source: "untrusted" },
    ],
  },
  {
    listing: {
      name: "Test",
      entries: [
        { amount: 110, kind: "Auction result", url: "https://example.test/" },
      ],
    },
  },
]) {
  const altered = { ...JSON.parse(job.result), ...fake };
  assert.equal(
    describe({ ...job, result: JSON.stringify(altered) }, bottle).status,
    "failed",
  );
}
assert.equal(
  fill(bottle, research(bottle), ["distillery"]).row.distillery,
  undefined,
);
console.log(
  "PASS development project boundary, stale jobs, conflicts, malformed worker replies",
);
let now = 0,
  reply = "Notice the aroma.",
  calls = [];
const chat = dialogue(
  {
    reply: async (q, prior, topic) => {
      calls.push({ q, prior, topic });
      return reply;
    },
  },
  () => now,
);
const request = {
  key: "one",
  conversation: crypto.randomUUID(),
  rows: [{ ...bottle, notes: "SECRET" }],
  question: "How should I taste Redbreast 12?",
  base: { title: "Collection", model: "Local" },
  rev: 1,
  permit: () => true,
};
const ask = (changes = {}) => chat.respond({ ...request, ...changes });
await ask();
await ask({ question: "And if it is too intense?" });
assert.equal(calls[1].prior.length, 1);
assert(!JSON.stringify(calls).includes("SECRET"));
await ask({ key: "two" });
assert.equal(calls.at(-1).prior.length, 0);
await ask({ rev: 2 });
assert.equal(calls.at(-1).prior.length, 0);
chat.forget("one");
await ask({ rev: 2 });
assert.equal(calls.at(-1).prior.length, 0);
now += 600001;
await ask({ rev: 2 });
assert.equal(calls.at(-1).prior.length, 0);
assert.match((await ask({ permit: () => false })).model, /limit/);
assert.equal(await ask({ question: "Compare the proof" }), request.base);
reply = "It costs $25.";
await assert.rejects(ask(), /Unsupported/);
console.log(
  "PASS conversational context, isolation, expiry, quota and factual fallback",
);

import { preflight, rollbackReview } from "./ops/preflight.js";
const prior = {
  id: "a",
  brand: "Synthetic",
  name: "Synthetic",
  notes: "Private",
};
const added = { ...prior, age: "12", distillery: "Synthetic" };
const later = { ...added, distillery: "Correction", notes: "Updated" };
const tomb = { id: "b", deleted: true };
assert(
  preflight([
    { id: "a", record: prior },
    { id: "b", record: tomb },
  ]).ok,
);
assert(
  !preflight([
    { id: "a", record: prior },
    { id: "a", record: { ...later, unsupported: "field" } },
  ]).ok,
);
assert.deepEqual(
  rollbackReview(prior, added, later, ["age", "distillery", "notes"]),
  { candidate: ["age"], preserve: ["distillery", "notes"] },
);
assert(rollbackReview(prior, added, { id: "a", deleted: true }, ["age"]).hold);
assert(
  rollbackReview(prior, added, { ...later, name: "Edited" }, ["age"]).hold,
);
console.log(
  "PASS migration preflight, tombstone safety, preserving later edits",
);
