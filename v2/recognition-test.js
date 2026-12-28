import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "./intelligence/research.js";
import { verifyFeeds } from "./intelligence/feeds.js";
import { createRecognizer } from "./intelligence/recognition.js";
import { indexPrices } from "./intelligence/listings.js";
import { readFacts, labelCorrections } from "./label-facts.js";
import { reference } from "./reference.js";
const lookup = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
for (const label of [
  "SOUR MASH",
  "JACK OLD BRAND SOUR MASH",
  "DANIE JACK Old NO.N BRAND Sennessee SOURMASH WHISKEY",
  "Maker's Mark 46 French Oaked 45% ABV",
]) {
  assert.ok(lookup({}, label).candidates.every((c) => c.brandOnly || c.family));
}
assert.equal(
  lookup({}, "Maker's Mark 46 French Oaked 47% ABV").candidates[0]?.id,
  "2324",
);
assert.deepEqual(
  readFacts(
    "BATCH NO.\nC923\nRELEASE YEAR:\n2023\nAGED 12\nYEARS\nProof: 133.2\n66.6% ABV",
  ).hints,
  {
    edition: "Batch C923",
    year: "2023",
    age: "12",
    proof: "133.2",
    abv: "66.6",
  },
);
for (const label of ["PR00F: 112", "112 PR0OF", "112 PRO0F"]) {
  assert.deepEqual(readFacts(label).hints, {});
  assert.deepEqual(readFacts(label + "\n56% ABV").hints, {
    proof: "112",
    abv: "56",
  });
  assert.deepEqual(readFacts(label + "\n50% ABV"), {
    hints: {},
    ambiguous: true,
  });
}
assert.deepEqual(readFacts("56% ABV\n112 proof\nPR00F: 120").hints, {});
assert.deepEqual(readFacts("60% ABV\n120P1005").hints, { abv: "60" });
assert.equal(readFacts("Batch#8").hints.edition, "Batch 8");
assert(readFacts("Proof: 110\n90 proof").ambiguous);
assert(readFacts("Batch #A123\nBatch No.\nB524").ambiguous);
assert.deepEqual(readFacts("Barrel Proof 750 mL").hints, { size: "750" });
assert.deepEqual(readFacts("Small Batch\n90 PROOF").hints, { proof: "90" });
for (const text of [
  "10.5 years",
  "Proof: $52.99",
  "Release 2024-01-02",
  "112.001 proof",
  "55.001% ABV",
])
  assert.deepEqual(readFacts(text).hints, {});
assert.equal(
  lookup(
    {},
    "Maker's Mark Kentucky Straight Bourbon Whisky\nMAKERSMARK DISTILLERY",
  ).candidates[0]?.id,
  "2323",
);
const familyReview = lookup({}, "KNOB\nCREEK\nSINGLE BARREL RESERVE\n120P1005")
  .candidates[0];
assert.equal(familyReview.label, "Knob Creek · Single Barrel Reserve");
assert(familyReview.family && !familyReview.strong);
assert.deepEqual(Object.keys(familyReview.fields), ["brand", "category"]);
assert(
  !lookup({}, "KNOB CREEK SINGLE BARREL RESERVE 80 proof").candidates.some(
    (c) => c.id === "family-2311",
  ),
);
assert.equal(lookup({}, "JIMBEAM\nDEVIL'SCUT").candidates[0]?.id, "2301");
assert(
  !lookup({}, "JIMBEAM\nDEVIL'SCUT 70 proof").candidates.some(
    (c) => c.id === "2301",
  ),
);
const batchText =
  "Kentucky Bourbon\nBatch #A-124\nRelease 2024\n12 years\n112 proof";
assert.deepEqual(lookup({}, batchText).hints, {
  edition: "Batch A-124",
  year: "2024",
  age: "12",
  proof: "112",
});
for (const suffix of ["Batch #B22", "Release 2023"])
  assert(lookup({}, batchText + "\n" + suffix).conflict);
for (const row of [{ edition: "Batch B12" }, { year: "2022" }])
  assert(lookup(row, batchText).conflict);
for (const label of [
  "Small Batch 90 proof",
  "Batch 12-year old",
  "Batch 750ml",
  "Batch strength",
  "Est. 1792 Bottled 2024",
]) {
  assert(!readFacts(label).hints.year && !readFacts(label).hints.edition);
}
for (const [name, id] of [
  ["THE BALVENIE DOUBLEWOOD 12", "10398"],
  ["THE BALVENIE DOUBLE WOOD 12 YEARS", "10398"],
  ["The Balvenie Caribbean Cask 14", "10400"],
]) {
  const first = lookup({}, name).candidates[0];
  assert.equal(first.id, id);
  assert.match(first.label, /DoubleWood|Caribbean Cask/);
  assert.equal(first.strong, false);
}
for (const text of [
  "Doublewood 12",
  "Balvenie DoubleWood",
  "The Balvenie Doublewood 12 17",
  "The Balvenie DoubleWood 12 100 proof",
  "The Balvenie Doublewood 12 Caribbean Cask",
  "The Balvenie DoubleWood 12 Single Barrel",
]) {
  assert(
    !lookup({}, text).candidates.some((c) => c.label.includes("DoubleWood")),
  );
}
for (const [phrase, id] of [
  ["DEVIL'SCUT", "2301"],
  ["DISTILLER’SCUT", "2303"],
]) {
  const best = lookup({}, "JIM BEAM\n" + phrase).candidates[0];
  assert.equal(best.id, id);
  assert.equal(best.strong, false);
}
for (const phrase of [
  "DEVILSCUT",
  "JIM BEAM DEVILSCUTX",
  "JIM BEAM DEVILSCUT 70 proof",
]) {
  assert.notEqual(lookup({}, phrase).candidates[0]?.id, "2301");
}
const price = indexPrices(JSON.parse(gunzipSync(verifyFeeds())).prices);
const sample = JSON.parse(readFileSync("docs/recognition-sample.json"));
assert.equal(sample.length, 42);
let delivered = 0;
for (const { name, expected, abv, size } of sample) {
  const labels = lookup({ name }).candidates;
  assert(labels.length <= 3);
  if (labels.some((x) => x.id === expected)) delivered++;
  for (const x of labels.filter((c) => c.strong)) {
    assert.equal(x.id, expected);
    for (const field of [
      "size",
      "year",
      "edition",
      "abv",
      "proof",
      "barcode",
      "price",
      "value",
    ])
      assert(!x.fields[field]);
  }
  const viaPhoto = lookup(
    { name: "" },
    name + " " + abv + "% ABV " + size + " mL",
  );
  assert(!viaPhoto.candidates.some((x) => x.strong));
  assert.equal(+viaPhoto.hints.size, size);
  assert.equal(+viaPhoto.hints.abv, abv);
}
assert(delivered >= 22);
for (const name of [
  "Four Roses",
  "Eagle Rare 17 Year",
  "Barrel Proof",
  "Unlisted Private Pick 2025",
  "Eagle Rare 2022",
  "Hibiki",
  "Tequila",
  "Highland single malt",
  "Special Reserve",
  "Redbreast 12 private barrel",
]) {
  assert(!lookup({ name }).candidates.some((x) => x.strong), name);
}
const name = "Redbreast 12";
for (const extra of [
  { edition: "Single barrel" },
  { year: "2012" },
  { brand: "Private" },
  { barcode: "1234567890128" },
  { proof: "120" },
  { abv: "80" },
  { age: "21" },
])
  assert(!lookup({ name, ...extra }).candidates.some((c) => c.strong));
const found = lookup({ name }).candidates[0];
assert(
  found.strong &&
    found.fields.distillery === "Midleton Distillery" &&
    !found.fields.size,
);
assert(
  !lookup({ name: "", size: "750" }, "Redbreast 12 year old 70 cl").candidates
    .length,
);
assert(
  !lookup(
    { name: "", barcode: "080244009236" },
    "Redbreast 12 year old 40% ABV",
  ).candidates.length,
);
assert(
  !lookup({ name: "", edition: "Spring 2026" }, "Four Roses").candidates.length,
);
assert.deepEqual(readFacts("12-YEAR OLD · 40,5% VOL · 81 PROOF · 0.7L").hints, {
  age: "12",
  abv: "40.5",
  proof: "81",
  size: "700",
});
for (const s of ["45% ABV 80 Proof", "1L 700 mL", "12 Year and 15 year"]) {
  assert(readFacts(s).ambiguous);
  assert(lookup({ name: "" }, "Redbreast " + s).conflict);
}
const known = { name: "1792 Small Batch" };
const checked = lookup(known).candidates[0];
assert.equal(checked.fields.abv, "46.85");
assert.equal(price({ ...known, ...checked.fields }).size, 750);
for (const c of [
  { proof: 85 },
  { abv: 45 },
  { age: 12 },
  { size: 700 },
  { year: 2024 },
  { edition: "Anniversary" },
  { brand: "Another label" },
  { barcode: "1234567890128" },
])
  assert.equal(price({ ...known, ...c }), undefined);
assert.equal(price({ name: "1792" }), undefined);
assert.equal(indexPrices([price(known), price(known)])(known), undefined);
let family = 0,
  expressions = 0;
for (const r of reference) {
  const auto = lookup({ name: r.name }).candidates.find((x) => x.strong);
  if (!auto) continue;
  assert.equal(auto.fields.brand, r.brand);
  assert.equal(auto.fields.category, r.category);
  assert(
    !auto.fields.size &&
      !auto.fields.price &&
      !auto.fields.value &&
      !auto.fields.barcode,
  );
  if (auto.family) family++;
  else {
    expressions++;
    assert.equal(auto.fields.abv, r.abv);
  }
}
console.log(
  "PASS ranked review",
  delivered,
  "of 42, conflicts and ambiguities, checked expressions",
  expressions,
  "additional family-only fills",
  family,
);

const fragment = lookup({ name: "" }, "GENTLEM JACK").candidates[0];
assert.equal(fragment.label, "Gentleman Jack");
assert(
  !fragment.strong &&
    fragment.family &&
    !fragment.fields.size &&
    !fragment.fields.proof,
);
assert(
  !lookup({ name: "" }, "GENTLEM JACK 95 proof").candidates.some(
    (x) => x.family,
  ),
);
assert(!lookup({ name: "" }, "ow xx 5").candidates.length);

const annual = { name: "Eagle Rare 17 Year" };
assert(lookup(annual).needsYear);
assert(!lookup(annual).candidates.length);
const narrowed = lookup({ ...annual, year: "2019" }).candidates;
assert.equal(narrowed.length, 1);
assert.equal(narrowed[0].fields.edition, "2019 Release");
assert(!narrowed[0].strong);
for (const [text, brand] of [
  ["JIMBEAM", "Jim Beam"],
  ["CownRoyal", "Crown Royal"],
  ["GENTLEMAN IACK", "Jack Daniel's"],
  ["WILD IURKEY 101", "Wild Turkey"],
  ["JOHNNIE WALKER BLACK LABEL", "Johnnie Walker"],
]) {
  const found = lookup({ name: "" }, text).candidates;
  assert(
    found.some((c) => c.fields.brand === brand),
    text,
  );
  assert(
    found.every((c) => !c.strong && !c.fields.barcode && !c.fields.proof),
    text,
  );
}
const competing = lookup({ name: "" }, "MACALLAN 12 JAMESO 40% ABV");
assert(competing.multiple && competing.candidates.length === 2);
assert.deepEqual(competing.hints, {});
for (const c of competing.candidates)
  assert.deepEqual(Object.keys(c.fields), ["brand"]);
assert(!lookup({ name: "", brand: "Sazerac" }, "CownRoyal").candidates.length);
assert(!lookup({ name: "" }, "JIMBEAM").candidates[0].fields.size);

for (const age of ["YEARS\n12\nAGED", "AGED12YEARSOLD", "12 YEARSOLD"])
  assert.equal(readFacts(age).hints.age, "12");
assert(readFacts("YEARS\n12\nAGED\n10 YEARS").ambiguous);
for (const label of ["120P1005", "120PH00F", "120PR00F"]) {
  const text = "KNOB\nCREEK\nSINGLE BARREL RESERVE\n" + label;
  const [edit] = labelCorrections(text);
  assert.equal(edit.replacement, "120 PROOF");
  assert.equal(readFacts(text).hints.proof, undefined);
  assert.equal(readFacts(edit.corrected).hints.proof, "120");
  for (const t of [text, edit.corrected]) {
    const first = lookup({}, t).candidates[0];
    assert(first.family && !first.strong);
  }
  const first = lookup({}, edit.corrected + "\n9 YEARS").candidates[0];
  assert.equal(first.id, "2311");
  assert(!first.strong);
}
assert.equal(labelCorrections("AGED I2 YEARS")[0].replacement, "12 YEARS");
assert.equal(labelCorrections("1O Y3ARS")[0].replacement, "10 YEARS");
assert.equal(
  labelCorrections("100PRO0\n50%ALC/VOL")[0].replacement,
  "100 PROOF",
);
for (const t of [
  "Batch 120P1005",
  "Lot #\n120P1005",
  "120P1005\n50% ABV",
  "120P1005\n90 proof",
  "120P1005\n110PR00F",
  "201P1005",
  "100PRO0",
  "SKU 12",
  "AGED\nYEARS",
  "12 YEARS\n1O YEARS",
  "95.56PROOP",
])
  assert.deepEqual(labelCorrections(t), [], t);
for (const t of [
  "FANTLY SMOOTH\nKENTUCKY STRAIGHT BOURBON WHISKEY",
  "Royal\nron\nEXCEPTIONAL SMOOTHNESS",
])
  assert(!lookup({}, t).candidates.some((c) => !c.family && !c.brandOnly));

// Alternatives must have distinguishing evidence, even within one family.
for (const [text, id] of [
  ["JIM BEAM DEVIL'SCUT", "2301"],
  ["TALISKER PORT RUIGHE", "9719"],
  ["KNOB CREEK SINGLE BARREL RESERVE", "family-2311"],
  ["THE BALVENIE DOUBLEWOOD 12", "10398"],
  ["MAKER'S MARK 46 FRENCH OAKED", "2324"],
  ["BULLEIT BOURBON FRONTIER WHISKE BOURBON WHISKEY", "1960"],
  ["BULLEIT BOURBON BARREL STRENGTH", "2026"],
])
  assert.deepEqual(
    lookup({}, text).candidates.map((c) => c.id),
    [id],
    text,
  );
const competingStyles = lookup({}, "Talisker Storm Skye").candidates;
assert.deepEqual(
  new Set(competingStyles.map((c) => c.id)),
  new Set(["9717", "9718"]),
);
assert(competingStyles.every((c) => !c.strong));
const clipped = "REBE\n100\nKENTUCKY STRAIGHT\nBOURBON WHISKEY\n50%ALC/VOL";
const recovered = lookup({}, clipped).candidates[0];
assert.equal(recovered.id, "1886");
assert(!recovered.strong);
assert.deepEqual(Object.keys(recovered.fields), ["brand", "category"]);
for (const label of [
  clipped.replace("50%", "40%"),
  clipped.replace("50%ALC/VOL", ""),
  clipped.replace("100", "101"),
  clipped.replace("BOURBON", "RYE"),
  clipped.replace("REBE", "RE"),
  clipped + "\n6 Years",
  clipped + "\nCask Finish",
  clipped + "\nBatch B523",
  clipped + "\nMaker's Mark",
  clipped + "\nSingle Barrel",
  clipped + "\n80 proof",
]) {
  assert(!lookup({}, label).candidates.some((c) => c.id === "1886"), label);
}
for (const text of [
  "Glenfarclas 12 Years Cask Strength",
  "Glenfarclas 12 Years Barrel Strength",
])
  assert(
    !lookup({}, text).candidates.some(
      (c) => c.id === "10371" || c.id === "10372",
    ),
  );
for (const [text, id] of [
  ["Glenfarclas 12 Years Cask Strength Batch 4", "10372"],
  ["Maker's Mark Cask Strength", "2325"],
  ["Jim Beam Double Oak", "2300"],
  ["Jim Beam Black", "2299"],
])
  assert.equal(lookup({}, text).candidates[0]?.id, id, text);
