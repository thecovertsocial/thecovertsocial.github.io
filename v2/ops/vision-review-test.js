import assert from "node:assert/strict";
import { conflictingDetails } from "../view-evidence.js";
import { ownPurchases } from "../intelligence/market.js";
import { visionRequest } from "./vision-request.js";
import { reviewVision } from "./vision-review.js";

const data = {
  brand: "North Gate",
  expression: "Single Barrel",
  category: "Kentucky Straight Bourbon Whiskey",
  size: "75 cl",
  abv: "45%",
  proof: "90 proof",
  age: "12 years",
  batch: "Batch #B21",
  releaseYear: "Release 2024",
  distillery: "River Distillery",
  country: "USA",
};
const input = { ...data, evidence: Object.values(data), ambiguous: [] };
const review = (overrides = {}, text = "", rec = () => null) =>
  reviewVision({ ...input, ...overrides }, text, rec);
const weak = review({}, "0fuX I 3");
assert.deepEqual(weak.transcription, {
  name: "North Gate Single Barrel",
  brand: "North Gate",
  category: "Bourbon",
  type: data.category,
  distillery: data.distillery,
  country: data.country,
  age: "12",
  size: "750",
  abv: "45",
  proof: "90",
  edition: "Batch B21",
  year: "2024",
});
assert(!weak.id && !weak.details);
for (const overrides of [
  { brand: null },
  { evidence: input.evidence.slice(1) },
  { evidence: input.evidence.concat("<script>") },
  { expression: "Unquoted special release" },
  { ambiguous: ["expression"] },
  { ambiguous: ["identity"] },
  { price: "300" },
]) {
  const result = review(overrides);
  assert(!result.transcription && !result.details);
}
const disputed = review({ ambiguous: ["age"], country: "France" }, "700 ml");
assert.deepEqual(disputed.withheld.sort(), ["age", "country", "size"]);
assert(!disputed.transcription.age && !disputed.transcription.size);
const wrong = review({
  proof: "100 proof",
  evidence: input.evidence.concat("100 proof"),
});
assert(!wrong.transcription.proof && !wrong.transcription.abv);
const other = "South Avenue";
assert.equal(
  review({}, other, () => ({
    candidates: [{ id: "test", fields: { brand: other } }],
  })).reason,
  "disagreement",
);
const imgs = ["front", "back", "detail"];
assert.deepEqual(
  visionRequest(imgs)
    .messages[0].content.slice(1)
    .map((x) => x.image_url.url),
  imgs,
);
assert.throws(() => visionRequest([]));
assert.throws(() => visionRequest([...imgs, "extra"]));
console.log(
  "PASS vision drafts, disagreement, units, uncertainty, evidence and request boundaries",
);

assert.deepEqual(conflictingDetails("700 mL 45% ABV", weak.transcription), [
  "size",
]);
assert.deepEqual(conflictingDetails("80 proof", weak.transcription).sort(), [
  "abv",
  "proof",
]);
assert.deepEqual(conflictingDetails("abv 40%", { proof: "90" }), ["proof"]);
assert.deepEqual(conflictingDetails("90 proof", weak.transcription), []);
const buy = {
  brand: "A",
  name: "A reserve",
  size: 700,
  price: 28,
  date: "2024-03-01",
};
assert.equal(ownPurchases(buy, [buy])[0].note, "Per bottle · $4.00 per 100 mL");
assert.deepEqual(ownPurchases(buy, [{ ...buy, size: 750 }]), []);
console.log("PASS local measurement conflicts and private unit pricing");
