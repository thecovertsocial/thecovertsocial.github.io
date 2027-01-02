import assert from "node:assert/strict";
import { previewFields } from "./gemma-preview.js";
import samples from "../docs/independent-review.json" with { type: "json" };
import previous from "../docs/mixed-review.json" with { type: "json" };

export function checkIndependent(recognize) {
  const known = new Set(previous.map((s) => s.sha256));
  const totals = () => ({ exact: 0, incorrect: 0, uncertain: 0 });
  const offline = totals(),
    live = totals();
  const score = (counts, expected, id) => {
    if (!expected || !id) counts.uncertain++;
    else if (id === expected) counts.exact++;
    else counts.incorrect++;
  };
  for (const { doc, ocr, expected, sha256 } of samples) {
    assert(!known.has(sha256));
    known.add(sha256);
    const first = recognize({}, ocr).candidates[0];
    score(
      offline,
      expected,
      first && !first.family && !first.brandOnly ? first.id : null,
    );
    const review = previewFields(doc, ocr, recognize);
    score(live, expected, review.id);
    if (!expected) assert(!review.details);
    if (expected === "11618")
      assert.equal(review.details.name, "Absolut Vodka");
    if (expected === "507")
      assert.equal(review.details.name, "Ricard Pastis de Marseille");
    if (expected === "5226") assert.equal(review.reason, "transcription");
  }
  assert.deepEqual(offline, { exact: 7, incorrect: 0, uncertain: 2 });
  assert.deepEqual(live, { exact: 6, incorrect: 0, uncertain: 3 });
  console.log("PASS frozen mixed labels", { offline, live });
  const ids = (text) => recognize({}, text).candidates.map((c) => c.id);
  assert.deepEqual(ids("Rémy Martin 1738"), ["3868"]);
  assert.deepEqual(ids("Rémy Martin Extra"), ["4482"]);
  assert(!ids("Rémy Martin Fine Champagne Cognac").includes("4482"));
  assert(!ids("Rémy Martin XO 1738").includes("3868"));
  assert.equal(ids("Baileys Espresso Creme")[0], "7063");
  assert(
    !ids("Baileys Original Irish Cream Crème irlandaise").includes("7063"),
  );
  assert.deepEqual(ids("Jameson Triple Distilled Irish Whiskey"), ["5226"]);
  assert.deepEqual(ids("Jameson Triple Triple Irish Whiskey"), ["5233"]);
  assert.deepEqual(ids("Jameson Triple Distilled Black Barrel"), ["5227"]);
  assert.deepEqual(ids("Pastis 51 Marseille"), ["509"]);
  assert.deepEqual(ids("Ricard Pastis de Marseille"), ["507"]);
  assert.deepEqual(ids("Johnnie Walker Red Label Black Label"), []);
  assert.deepEqual(ids("Johnnie Walker Black Label Sherry Edition"), ["9303"]);
  assert(!ids("Johnnie Walker Black Label Scotch").includes("9303"));
  const { doc, ocr } = samples.find((s) => s.expected === "11618");
  for (const abv of ["15%", "15,5 %", "unreadable"]) {
    const altered = {
      ...doc,
      abv,
      proof: null,
      evidence: doc.evidence.map((x) => (x === doc.abv ? abv : x)),
    };
    assert(!previewFields(altered, ocr, recognize).details);
  }
}
