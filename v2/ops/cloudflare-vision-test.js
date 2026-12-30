import assert from "node:assert/strict";
import { photoScore, transcriptionScore } from "./photo-score.js";
import { previewReview, previewFields, repairClip } from "./gemma-preview.js";
import { PNG } from "pngjs";
import { crc32, gunzipSync } from "node:zlib";
import { verifyFeeds } from "../intelligence/feeds.js";
import { indexPrices } from "../intelligence/listings.js";
import { cloudflareStudy } from "./cloudflare-vision.js";
import { preflight } from "./cloudflare-preflight.js";
import { trial as compareTrial, scoreFields } from "./gemma-trial.js";

export async function checkCloudflare(recognize, trial) {
  // Synthetic transcriptions, no photos or live provider calls.
  for (const expression of [
    "Blanco",
    "Dark Rum",
    "London Dry Gin",
    "Vodka",
    "Cognac",
    "Mezcal",
    "Amaro",
    "Orange Liqueur",
    "Brandy",
    "Baijiu",
    "Pisco",
    "Aquavit",
  ]) {
    const brand = expression === "Blanco" ? "Corazón de Agave" : "Test Orchard";
    const doc = {
      ...trial,
      brand,
      expression,
      proof: null,
      abv: null,
      size: null,
      evidence: [brand, expression],
    };
    const result = previewFields(doc, "x9 4 7 zz", recognize);
    assert.equal(result.reason, "transcription");
    assert.equal(result.details, undefined);
    const category = expression.match(
      /Rum|Gin|Vodka|Cognac|Mezcal|Liqueur|Brandy|Baijiu|Pisco|Amaro|Aquavit/,
    )?.[0];
    assert.deepEqual(result.transcription, {
      ...(category ? { category } : {}),
      name: brand + " " + expression,
      brand,
    });
    for (const invalid of [
      { evidence: [brand] },
      { ambiguous: ["brand"] },
      { batch: "Batch A", evidence: [brand, expression, "Batch A"] },
    ])
      assert.equal(
        previewFields({ ...doc, ...invalid }, "", recognize).transcription,
        undefined,
      );
    assert.equal(
      previewFields(doc, "BUFFALO TRACE BOURBON", recognize).transcription,
      undefined,
    );
  }
  const short = "PENDLETO\nWHISKY";
  const full = "PENDLETON\nWHISKY";
  assert.equal(
    repairClip(short, full, recognize).toLowerCase(),
    full.toLowerCase(),
  );
  for (const retry of [
    "PENDLETON",
    "PENDLETON\nWHISKY\n44% ABV",
    "TALISKER\nWHISKY",
  ]) {
    assert.equal(repairClip(short, retry, recognize), short);
  }
  const scotch =
    "Glenfarla\nHIGHLAND\nSINGLEMALT\nSCOTCH WHISKY\nYEARS\n12\nAGED";
  const complete = scotch.replace("Glenfarla", "Glenfarclas");
  assert.equal(repairClip(scotch, complete, recognize), complete);
  assert.equal(
    repairClip(scotch, complete.replace("12", "15"), recognize),
    scotch,
  );
  assert.equal(
    repairClip(scotch.replace("YEARS", ""), complete, recognize),
    scotch.replace("YEARS", ""),
  );
  const ids = ["1"];
  const rank = (candidate) => () => ({ candidates: [candidate] });
  const exact = rank({ id: "1" });
  assert.equal(photoScore(exact, ids, "label"), "exact");
  assert.equal(photoScore(exact, [], "label"), "unscored");
  assert.equal(photoScore(rank({ id: "2" }), ids, "label"), "incorrect");
  for (const flag of ["family", "brandOnly"]) {
    assert.equal(
      photoScore(rank({ id: "1", [flag]: true }), ids, "label"),
      "uncertain",
    );
  }
  const scoringDoc = {
    brand: "Example",
    expression: null,
    abv: null,
    proof: null,
    size: null,
    age: null,
    releaseYear: null,
    batch: null,
    evidence: ["Example"],
    ambiguous: [],
  };
  assert.equal(transcriptionScore(exact, ids, scoringDoc), "exact");
  for (const change of [
    { ambiguous: ["age"] },
    { extra: true },
    { proof: 120 },
    { brand: null },
  ]) {
    assert.equal(
      transcriptionScore(exact, ids, { ...scoringDoc, ...change }),
      "uncertain",
    );
  }
  const find = indexPrices(JSON.parse(gunzipSync(verifyFeeds())).prices);
  const model = "@cf/google/gemma-4-26b-a4b-it";
  const account = "a".repeat(32);
  const probe = async (overrides = {}, response = [{ name: model }]) => {
    const urls = [];
    const report = await preflight({
      account,
      token: "fixture-only",
      request: async (url, init) => {
        assert.equal(init.method, "GET");
        assert.equal(init.redirect, "error");
        assert.equal(init.headers.authorization, "Bearer fixture-only");
        assert.equal(init.body, undefined);
        urls.push(url);
        return Response.json({
          success: true,
          result: urls.length === 1 ? { status: "active" } : response,
        });
      },
      ...overrides,
    });
    assert(
      !JSON.stringify(report).includes(account) &&
        !JSON.stringify(report).includes("fixture-only"),
    );
    assert.equal(report.inference, false);
    return { urls, report };
  };
  let catalogId;
  const catalog = await probe(
    {
      onCatalogId(id) {
        catalogId = id;
      },
    },
    [
      { name: model + "-other", id: "other" },
      { name: model, id: "private-catalog-marker" },
    ],
  );
  assert.equal(catalogId, "private-catalog-marker");
  assert(!JSON.stringify(catalog.report).includes(catalogId));
  const ok = await probe();
  assert.equal(ok.report.model, "listed");
  assert.deepEqual(ok.urls, [
    "https://api.cloudflare.com/client/v4/user/tokens/verify",
    "https://api.cloudflare.com/client/v4/accounts/" +
      account +
      "/ai/models/search?search=gemma-4-26b-a4b-it",
  ]);
  for (const id of [undefined, "../wrong", " "])
    assert.equal((await probe({ account: id })).urls.length, 1);
  assert.equal((await probe({ token: undefined })).urls.length, 0);
  assert.equal(
    (await probe({}, [{ name: model + "-other" }])).report.model,
    "unverified",
  );
  assert.equal(
    (
      await probe({}, [
        {
          name: model,
          properties: [{ property_id: "vision", value: "false" }],
        },
      ])
    ).report.model,
    "vision unavailable",
  );
  for (const request of [
    () => {
      throw Error("fixture-only");
    },
    () => new Response("fixture-only", { status: 403 }),
    () => Response.json({ success: true, result: { status: "expired" } }),
  ])
    assert.equal((await probe({ request })).report.model, "unchecked");
  const crop = PNG.sync.write({
    width: 48,
    height: 26,
    data: Buffer.alloc(48 * 26 * 4, 255),
  });
  const encode = (b) => "data:image/png;base64," + b.toString("base64");
  const text = Buffer.from("tEXtComment\0private-marker");
  const chunk = Buffer.alloc(text.length + 8);
  chunk.writeUInt32BE(text.length - 4);
  text.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(text), text.length + 4);
  const tagged = Buffer.concat([
    crop.subarray(0, 33),
    chunk,
    crop.subarray(33),
  ]);
  assert.equal(PNG.sync.read(tagged).width, 48);
  const input = {
    labelOnly: true,
    rightsCleared: true,
    consent: true,
    canvas: {
      width: 48,
      height: 26,
      toDataURL: () => encode(tagged),
    },
    transcript: trial.evidence.join(" "),
    owner: "private-marker",
  };
  const choice = {
    finish_reason: "stop",
    message: {
      role: "assistant",
      refusal: null,
      content: JSON.stringify(trial),
    },
  };
  const reply = (choices = [choice], id = model) =>
    Response.json({
      success: true,
      errors: [],
      result: { model: id, choices },
    });
  const sampleCandidate = {
    id: "1",
    label: "Example Reserve",
    fields: { brand: "Example", category: "Bourbon", proof: "100" },
  };
  const example = rank(sampleCandidate);
  const completion = (model) =>
    Response.json({
      success: true,
      errors: [],
      result: {
        id: "test",
        created: 1,
        object: "chat.completion",
        model,
        choices: [
          {
            ...choice,
            message: { ...choice.message, content: JSON.stringify(scoringDoc) },
          },
        ],
      },
    });
  assert.equal(
    (await previewReview(completion(model), "EXAM PLE", example)).id,
    "1",
  );
  for (const name of [
    model + "-abcdefgh",
    model + "-experimental",
    null,
    "another",
  ]) {
    assert.equal(
      (await previewReview(completion(name), "Example", example)).reason,
      "provider",
    );
  }
  assert.equal(
    (await previewReview(reply(), "Example", example)).reason,
    "provider",
  );
  for (const change of [
    { ambiguous: ["age"] },
    { extra: 1 },
    { evidence: [] },
    { brand: "Other", evidence: ["Other"] },
    { proof: "120 proof", evidence: ["Example", "120 proof"] },
    { batch: "Batch A", evidence: ["Example", "Batch A"] },
  ]) {
    assert.equal(
      previewFields({ ...scoringDoc, ...change }, "Example", example).details,
      undefined,
    );
  }
  assert.equal(
    previewFields(
      scoringDoc,
      "Example",
      rank({ ...sampleCandidate, family: true }),
    ).reason,
    "local",
  );
  assert.equal(
    previewFields(scoringDoc, "local", (_, t) => ({
      candidates: [{ ...sampleCandidate, id: t }],
    })).reason,
    "disagreement",
  );
  const calls = [];
  const quota = () => ({
    account,
    model,
    plan: "Workers Free",
    paidRoute: false,
    dailyLimit: 10000,
    used: 32,
    checkedAt: Date.now(),
  });
  const fixture = {
    account,
    readQuota: async () => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return quota();
    },
    termsVerified: true,
    recognize,
    find,
    async authorizedFetch(url, init) {
      calls.push({ url, init });
      return reply();
    },
  };
  const blocked = { review: true, candidates: [], observations: {} };
  for (const gate of [
    "termsVerified",
    "readQuota",
    "account",
    "authorizedFetch",
  ]) {
    const disabled = cloudflareStudy({ ...fixture, [gate]: undefined });
    assert.deepEqual(await disabled.read(input), blocked);
  }
  const study = cloudflareStudy(fixture);
  for (const change of [
    { plan: "Workers Paid" },
    { paidRoute: true },
    { model: "other" },
    { account: "other" },
    { dailyLimit: 20000 },
    { used: 10000 },
    { used: 9901 },
    { used: undefined },
    { used: -1 },
    { checkedAt: Date.now() - 86400000 },
    { checkedAt: Date.now() + 60000 },
  ]) {
    const refused = cloudflareStudy({
      ...fixture,
      readQuota: () => ({ ...quota(), ...change }),
    });
    assert.deepEqual(await refused.read(input), blocked);
  }
  const stopped = cloudflareStudy(fixture);
  const checking = stopped.read(input);
  stopped.stop();
  assert.deepEqual(await checking, blocked);
  for (const gate of ["consent", "rightsCleared", "labelOnly"])
    assert.deepEqual(await study.read({ ...input, [gate]: false }), blocked);
  for (const bytes of [
    Buffer.from("invalid"),
    Buffer.concat([crop, Buffer.from("private-marker")]),
    Buffer.alloc(1_500_001),
    PNG.sync.write({ width: 1101, height: 1, data: Buffer.alloc(4404) }),
  ]) {
    const invalid = cloudflareStudy(fixture);
    assert.deepEqual(
      await invalid.read({
        ...input,
        canvas: { ...input.canvas, toDataURL: () => encode(bytes) },
      }),
      blocked,
    );
  }
  assert.equal(calls.length, 0);
  const result = await study.read(input);
  assert(result.review && result.candidates.length);
  assert.equal(result.matchedLabel, "Buffalo Trace Bourbon");
  const { url, init } = calls[0];
  assert.equal(
    url,
    "https://api.cloudflare.com/client/v4/accounts/" +
      account +
      "/ai/run/" +
      model,
  );
  assert.equal(init.redirect, "error");
  assert.equal(init.method, "POST");
  assert(!/private-marker|Buffalo Trace|agreement|gateway/i.test(init.body));
  const request = JSON.parse(init.body);
  assert.deepEqual(Object.keys(request).sort(), [
    "chat_template_kwargs",
    "max_tokens",
    "messages",
    "model",
    "response_format",
    "stream",
    "temperature",
  ]);
  assert.equal(request.model, model);
  assert.equal(request.messages.length, 1);
  assert.equal(request.messages[0].content.length, 2);
  assert.equal(request.messages[0].content[1].image_url.url, encode(crop));
  assert.equal(request.chat_template_kwargs.enable_thinking, false);
  assert.deepEqual(
    await study.read({ ...input, transcript: "Something else" }),
    blocked,
  );
  await study.read(input);
  assert.deepEqual(await study.read(input), blocked);
  assert.equal(calls.length, 3);
  let sent = 0;
  const snapshot = {
    ...quota(),
    checkedAt: Math.floor(Date.now() / 86400000) * 86400000,
  };
  const reused = cloudflareStudy({
    ...fixture,
    readQuota: () => snapshot,
    authorizedFetch: () => {
      sent++;
      return reply();
    },
  });
  assert((await reused.read(input)).candidates.length);
  assert((await reused.read(input)).candidates.length);
  assert((await reused.read(input)).candidates.length);
  assert.deepEqual(await reused.read(input), blocked);
  assert.equal(sent, 3);
  for (const maxRequests of [0, -1, 1.5, Infinity, NaN, "4"])
    assert.throws(
      () => cloudflareStudy({ ...fixture, maxRequests }),
      /Invalid study size/,
    );
  for (const maxRequests of [1, 4]) {
    let count = 0,
      checks = 0;
    const bounded = cloudflareStudy({
      ...fixture,
      maxRequests,
      readQuota() {
        checks++;
        return quota();
      },
      authorizedFetch() {
        count++;
        return reply();
      },
    });
    for (let i = 0; i < maxRequests; i++)
      assert((await bounded.read(input)).candidates.length);
    assert.deepEqual(await bounded.read(input), blocked);
    assert.equal(count, maxRequests);
    assert.equal(checks, maxRequests);
  }

  for (const failure of [
    ...[5016, 5035, 3036, 3040, 3007].map(
      (code) => () =>
        Response.json(
          { success: false, errors: [{ code }] },
          { status: code === 3007 ? 408 : code >= 5000 ? 403 : 429 },
        ),
    ),
    () => {
      throw Error("private-marker");
    },
    () => Response.json({ success: false, errors: [{ code: 3036 }] }),
    () =>
      new Response("malformed", {
        headers: { "content-type": "application/json" },
      }),
    () => reply([choice], "other"),
    () => reply([choice, choice]),
    () => reply([{ ...choice, finish_reason: "length" }]),
    () =>
      reply([
        { ...choice, message: { ...choice.message, refusal: "declined" } },
      ]),
    () =>
      reply([{ ...choice, message: { ...choice.message, tool_calls: [{}] } }]),
    () =>
      reply([
        {
          ...choice,
          message: { ...choice.message, content: "x".repeat(40000) },
        },
      ]),
  ]) {
    let attempts = 0;
    const failed = cloudflareStudy({
      ...fixture,
      authorizedFetch: () => {
        attempts++;
        return failure();
      },
    });
    assert.deepEqual(await failed.read(input), blocked);
    assert.deepEqual(await failed.read(input), blocked);
    assert.equal(attempts, 1);
  }
  const pending = Promise.withResolvers();
  let signal;
  const slow = cloudflareStudy({
    ...fixture,
    readQuota: quota,
    authorizedFetch: (_, options) => {
      signal = options.signal;
      return pending.promise;
    },
  });
  const waiting = slow.read(input);
  assert.deepEqual(await slow.read(input), blocked);
  const sample = {
    ...input,
    id: "2048",
    expected: trial,
    text: input.transcript,
    png: encode(tagged),
    width: 48,
    height: 26,
  };
  let requests = 0;
  const options = {
    catalogId,
    account,
    recognize,
    token: "test-secret",
    check: quota,
    request: async (url, init) => {
      requests++;
      assert.equal(init.headers.authorization, "Bearer test-secret");
      assert(
        !init.body.includes("test-secret") &&
          !init.body.includes("Buffalo Trace"),
      );
      return reply();
    },
  };
  const messageReply = (fields) =>
    reply([{ ...choice, message: { ...choice.message, ...fields } }]);
  const emptyTools = await compareTrial({
    ...options,
    request: () => messageReply({ tool_calls: [] }),
  })(sample);
  assert.equal(emptyTools.raw.fields.proof, "hit");
  for (const [request, stage] of [
    [
      () => {
        throw Error("private-marker");
      },
      "transport",
    ],
    [
      () => new Response("private-marker", { status: 403 }),
      "HTTP 403 response headers",
    ],
    [
      () => reply([choice], catalogId),
      "HTTP 200 catalog ID instead of model name",
    ],
    [
      () => reply([choice], model + "-private-marker"),
      "HTTP 200 model has unverified suffix",
    ],
    [
      () => reply([choice], model + "-abcdefgh"),
      "HTTP 200 model has unverified suffix",
    ],
    [() => reply([choice], "private-marker"), "HTTP 200 model mismatch"],
    [
      () => reply([choice], model.slice(4)),
      "HTTP 200 model missing @cf prefix",
    ],
    [
      () => reply([choice], model.split("/").at(-1)),
      "HTTP 200 model name only",
    ],
    [() => reply([choice], null), "HTTP 200 missing model"],
    [() => reply([choice], " "), "HTTP 200 blank model"],
    [
      () => reply([choice], { id: "private-marker" }),
      "HTTP 200 non-string model",
    ],
    ...[
      [{ result: null }, "invalid result object"],
      [{ model, result: { choices: [choice] } }, "model on envelope only"],
      [
        { result: { response: { model, choices: [choice] } } },
        "model inside response only",
      ],
      [
        { result: { response: "private-marker" } },
        "legacy text response without model",
      ],
    ].map(([body, reason]) => [
      () => Response.json({ success: true, errors: [], ...body }),
      "HTTP 200 " + reason,
    ]),
    [
      () => reply([choice], model.toUpperCase()),
      "HTTP 200 model formatting mismatch",
    ],
    [
      () => reply([{ ...choice, finish_reason: "length" }]),
      "HTTP 200 truncated completion",
    ],
    [
      () => messageReply({ tool_calls: [{ name: "private-marker" }] }),
      "HTTP 200 assistant message",
    ],
    [() => messageReply({ content: "private-marker" }), "label JSON"],
    [() => messageReply({ content: "{}" }), "label fields"],
  ]) {
    const attempt = compareTrial({ ...options, request });
    await assert.rejects(attempt(sample), {
      message:
        "Trial stopped at " + stage + ". Check usage before any new trial.",
    });
    await assert.rejects(attempt(sample), /Study closed/);
  }
  const comparison = await compareTrial(options)(sample);
  assert.deepEqual(comparison.raw.checks, {
    schemaKeys: true,
    separateEvidence: true,
    transcript: true,
  });
  const combined = await compareTrial({
    ...options,
    request: () =>
      messageReply({
        content: JSON.stringify({
          ...trial,
          evidence: [trial.evidence.join(" ")],
        }),
      }),
  })(sample);
  assert.equal(comparison.reviewStatus, "accepted");
  assert.equal(combined.reviewStatus, "brand missing evidence");
  // Exercise the same trial across two reads to catch stale rejection state.
  const replay = compareTrial({
    ...options,
    request: () => messageReply({ content: JSON.stringify(trial) }),
  });
  const missed = await replay({
    ...sample,
    text: sample.text.replace(trial.brand, "private-marker"),
  });
  assert.equal(missed.raw.fields.brand, "hit");
  assert.equal(missed.reviewStatus, "brand absent from OCR");
  assert.equal(missed.corroborated.proof, "missing");
  assert(!JSON.stringify(missed).includes("private-marker"));
  assert.equal((await replay(sample)).reviewStatus, "accepted");
  for (const [extra, reason] of [
    [{ "private-marker": true }, "invalid schema"],
    [{ ambiguous: ["proof"] }, "proof ambiguous"],
    [
      {
        proof: "private-marker",
        evidence: [...trial.evidence, "private-marker"],
      },
      "proof absent from OCR",
    ],
  ]) {
    const rejected = await compareTrial({
      ...options,
      request: () =>
        messageReply({ content: JSON.stringify({ ...trial, ...extra }) }),
    })(sample);
    assert.equal(rejected.reviewStatus, reason);
    assert(!JSON.stringify(rejected).includes("private-marker"));
  }
  assert.equal(combined.raw.checks.separateEvidence, false);
  assert.equal(combined.corroborated.brand, "missing");
  assert.equal(comparison.raw.fields.proof, "hit");
  assert.equal(comparison.corroborated.brand, "hit");
  assert(!JSON.stringify(comparison).includes("Buffalo Trace"));
  assert.equal(scoreFields({ proof: "9.0 proof" }, trial).proof, "different");
  assert.equal(scoreFields({ batch: "Batch B23" }, trial).batch, "unverified");
  for (const check of [
    () => null,
    () => ({ ...quota(), used: 10000 }),
    () => ({ ...quota(), paidRoute: true }),
  ])
    await assert.rejects(compareTrial({ ...options, check })(sample));
  await assert.rejects(
    compareTrial(options)({ ...sample, rightsCleared: false }),
  );
  assert.equal(requests, 1);
  slow.stop();
  assert(signal.aborted);
  pending.resolve(reply());
  assert.deepEqual(await waiting, blocked);
  assert.deepEqual(await slow.read(input), blocked);
  console.log(
    "PASS Workers AI Gemma REST fixtures, pixel-only request, consent, cancellation, evidence and quota gates. Zero live calls.",
  );
}
