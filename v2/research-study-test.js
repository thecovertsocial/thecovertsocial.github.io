import { checkIndependent } from "./ops/independent-review-test.js";
import { checkMixed } from "./ops/mixed-review-test.js";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "./intelligence/research.js";
import { createRecognizer } from "./intelligence/recognition.js";
import { labelStudyConfig, reviewLabel } from "./intelligence/label-study.js";
import { auctionStudy } from "./intelligence/auction-study.js";
import { reference } from "./reference.js";
import { checkCloudflare } from "./ops/cloudflare-vision-test.js";
const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
assert.equal(labelStudyConfig.responseSchema.toJSON().required.length, 10);
const values = {
  brand: "Buffalo Trace",
  expression: "Bourbon",
  proof: "90 proof",
  size: "750 mL",
  abv: "45% ABV",
  age: null,
  releaseYear: null,
  batch: null,
};
const trial = {
  ...values,
  ambiguous: [],
  evidence: Object.values(values).filter(Boolean),
};
const text = trial.evidence.join("\n");
await checkCloudflare(recognize, trial);
await checkMixed(recognize);
checkIndependent(recognize);
const review = (extra = {}, ocr = text) =>
  reviewLabel(JSON.stringify({ ...trial, ...extra }), ocr, recognize);
assert(review().candidates.length);
const synthetic = {
  brand: "Example",
  expression: "Reserve",
  proof: "100 proof",
  age: "8 years",
  batch: "Batch A124",
  releaseYear: "Release 2024",
  size: null,
  abv: null,
  evidence: [
    "Example Reserve",
    "100 proof",
    "8 years",
    "Batch A124",
    "Release 2024",
  ],
};
const printed = synthetic.evidence.join("\n");
assert.equal(Object.keys(review(synthetic, printed).observations).length, 6);
for (const invalid of [
  { ...synthetic, expression: "Select" },
  {
    ...synthetic,
    evidence: ["Example Reserve Select", ...synthetic.evidence.slice(1)],
  },
  { ...synthetic, ambiguous: ["expression"] },
  { ...synthetic, proof: "90 proof" },
])
  assert.deepEqual(review(invalid, printed).observations, {});
assert.deepEqual(
  review(
    synthetic,
    printed.replace("Example Reserve", "Example Select Reserve"),
  ).observations,
  {},
);
assert.equal(review().observations.proof, "90 proof");
assert(!("fields" in review().candidates[0]));
for (const bad of [
  { unknown: 23 },
  { price: 100 },
  { ambiguous: ["brand"] },
  { proof: "90" },
  { size: "75" },
  { evidence: [] },
  { releaseYear: "2025" },
  { brand: "Trace" },
  { brand: "Buffalo Trace", evidence: ["Other brand"] },
])
  assert.deepEqual(review(bad).candidates, []);
assert.deepEqual(review({}, text + " 80 proof").candidates, []);
assert.deepEqual(reviewLabel("{", text, recognize).candidates, []);
assert.deepEqual(
  review({ proof: "100 proof", evidence: [...trial.evidence, "100 proof"] })
    .candidates,
  [],
);
const domains = ["auction.example"];
const [first, second, third] = reference;
const row = { ...first, notes: "private", owner: "sensitive", amount: 399 };
let calls = 0;
const search = async (request) => {
  calls++;
  assert(!/private|sensitive|399|080244009236/.test(JSON.stringify(request)));
  assert.match(request.query, /Buffalo Trace Bourbon.*750 ml.*90 proof/);
  return {
    results: [
      "https://auction.example/1",
      "https://auction.example/1",
      "https://other.example/1",
      "http://auction.example/2",
      "https://auction.example/3?secret=1",
    ].map((url) => ({ url, content: "sold for $123" })),
  };
};
assert.deepEqual(await auctionStudy({ search })(row, true), []);
const run = auctionStudy({ domains, search, limit: 1 });
assert.deepEqual(await run(row, false), []);
assert.deepEqual(await run({ ...row, edition: "Private" }, true), []);
assert.deepEqual(await run({ ...row, proof: 103 }, true), []);
assert.deepEqual(await run(row, true), [
  { url: "https://auction.example/1", review: true },
]);
assert.deepEqual(await run(row, true), []);
assert.deepEqual(await run(second, true), []);
assert.equal(calls, 1);
for (const failure of [
  () => {
    throw Error("provider");
  },
  () => ({ code: "limit", results: [] }),
]) {
  let attempts = 0;
  const fail = auctionStudy({
    domains,
    search: () => {
      attempts++;
      return failure();
    },
  });
  for (const item of [first, second, third])
    assert.deepEqual(await fail(item, true), []);
  assert.equal(attempts, 1);
}
console.log(
  "PASS local Firebase AI schema, untrusted reply review and bounded auction discovery with fixtures only",
);
