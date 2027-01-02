import assert from "node:assert/strict";
import { accessCheck } from "./gemma-access.js";
import { previewFields } from "./gemma-preview.js";
import samples from "../docs/mixed-review.json" with { type: "json" };

// Frozen OCR and provider readings. Expected IDs are used for scoring only.
export async function checkMixed(recognize) {
  const totals = () => ({ exact: 0, wrong: 0, uncertain: 0 });
  const offline = totals(),
    review = totals();
  const score = (counts, expected, id) => {
    if (!expected || !id) counts.uncertain++;
    else if (id === expected) counts.exact++;
    else counts.wrong++;
  };
  for (const { doc, ocr, expected } of samples) {
    const {
      candidates: [first],
    } = recognize({}, ocr);
    score(
      offline,
      expected,
      first && !first.brandOnly && !first.family ? first.id : null,
    );
    const outcome = previewFields(doc, ocr, recognize);
    score(review, expected, outcome.id);
    if (!expected) assert.equal(outcome.id, undefined);
    if (outcome.id) assert.ok(outcome.details.name);
  }
  assert.deepEqual(review, { exact: 8, wrong: 0, uncertain: 9 });
  console.log("PASS 17 public label readings", { offline, review });
  for (const sample of samples.filter((s) =>
    ["4937", "8758", "4803"].includes(s.expected),
  )) {
    const { doc, ocr, expected } = sample;
    assert.equal(previewFields(doc, ocr, recognize).id, expected);
    for (const altered of [
      ocr + "\nBATCH 234",
      ocr + "\nPRIVATE PICK",
      ocr + "\n151 PROOF",
      ocr.split("\n")[0],
    ]) {
      assert.equal(
        previewFields(doc, altered, recognize).id,
        undefined,
        altered,
      );
    }
    for (const change of [
      { evidence: [] },
      { ambiguous: ["expression"] },
      { brand: "Other" },
      { expression: "Other" },
    ])
      assert.equal(
        previewFields({ ...doc, ...change }, ocr, recognize).id,
        undefined,
      );
  }
  let time = 1000,
    calls = 0,
    status = "active",
    expires = 2000;
  const env = { LAB_ACCOUNT: "0".repeat(32), LAB_AI_TOKEN: "fixture" };
  const check = accessCheck(
    async (url, init) => {
      calls++;
      assert.equal(init.method, "GET");
      assert.equal(init.redirect, "error");
      assert(url.endsWith("/tokens/verify"));
      assert(!init.body);
      return Response.json({
        success: true,
        result: {
          status,
          expires_on: expires === null ? null : new Date(expires).toISOString(),
        },
      });
    },
    () => time,
  );
  assert.deepEqual(await check(env), { ready: true, expires: 2000 });
  await check(env);
  assert.equal(calls, 1);
  time = 2000;
  assert.equal((await check(env)).ready, false);
  expires = 3000;
  status = "disabled";
  assert.equal((await check(env)).ready, false);
  status = "active";
  assert.equal((await check(env)).ready, true);
  await check(env, true);
  expires = null;
  assert.equal((await check(env)).ready, false);
  assert.equal(
    (
      await accessCheck(async () => {
        throw Error("offline");
      })(env)
    ).ready,
    false,
  );
}
