// Run against a locally packaged private preview. Synthetic identity and requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import pngjs from "pngjs";
const { PNG } = pngjs;
const png =
  "data:image/png;base64," +
  PNG.sync.write(new PNG({ width: 5, height: 5 })).toString("base64");
const origin = "https://example.invalid";
let calls = 0;
const actual = Date.now;
let now = 1798505200000;
Date.now = () => now;
globalThis.fetch = async () =>
  Response.json({
    success: true,
    result: { status: "active", expires_on: "2026-12-29T00:47:20Z" },
  });
const { default: worker } = await import(
  pathToFileURL(resolve(process.argv[2], "dist/server/index.js"))
);
for (const path of [
  "/",
  "/app.js",
  "/catalog.bin",
  "/eng.traineddata.gz",
  "/gemma-practice.json",
  "/sw.js",
]) {
  const response = await worker.fetch(new Request(origin + path), {});
  assert.equal(response.status, 200);
  const actual = Buffer.from(await response.arrayBuffer());
  if (path === "/sw.js") {
    const paths = JSON.parse(actual.toString().match(/files=(\[[^;]+\]);/)[1]);
    assert(!paths.includes("./vision-det.bin"));
    for (const key of paths) {
      const resource = await worker.fetch(
        new Request(new URL(key, origin)),
        {},
      );
      assert.equal(resource.status, 200, key);
      await resource.arrayBuffer();
    }
  } else
    assert(
      actual.equals(
        readFileSync("lab-dist" + (path === "/" ? "/index.html" : path)),
      ),
    );
}
assert.equal(
  (await worker.fetch(new Request(origin + "/.env"), {})).status,
  404,
);
console.log("PASS private lab, static fallback and catalog bytes");
const testEnv = {
  LAB_ACCOUNT: "0".repeat(32),
  LAB_AI_TOKEN: "private-fixture",
};
const req = (args = {}, session = true) =>
  new Request(origin + "/gemma-review", {
    headers: {
      "oai-authenticated-user-id": session ? "fixture" : "",
      "content-type": "application/json",
      origin,
      "x-label-consent": "cloudflare-once",
    },
    ...args,
  });
assert.equal((await worker.fetch(req({}, false), testEnv)).status, 403);
assert.equal((await worker.fetch(req(), testEnv)).status, 200);
now = 1798505240001;
assert.equal((await (await worker.fetch(req(), testEnv)).json()).ready, false);
now = 1798505200000;
globalThis.fetch = async (url, options) => {
  if (url.endsWith("/tokens/verify"))
    return Response.json({
      success: true,
      result: { status: "active", expires_on: "2026-12-29T00:47:20Z" },
    });
  calls++;
  assert.equal(
    url,
    "https://api.cloudflare.com/client/v4/accounts/" +
      "0".repeat(32) +
      "/ai/run/@cf/google/gemma-4-26b-a4b-it",
  );
  assert.ok(!options.body.includes("BUFFALO TRACE"));
  const content = JSON.stringify({
    brand: "BUFFALO TRACE",
    expression: "BOURBON",
    size: null,
    age: null,
    proof: null,
    abv: null,
    releaseYear: null,
    batch: null,
    evidence: ["BUFFALO TRACE", "BOURBON"],
    ambiguous: [],
  });
  return Response.json({
    success: true,
    errors: [],
    result: {
      id: "example",
      created: 123,
      object: "chat.completion",
      model: "@cf/google/gemma-4-26b-a4b-it",
      choices: [
        { finish_reason: "stop", message: { role: "assistant", content } },
      ],
    },
  });
};
const body = JSON.stringify({
  consent: true,
  png,
  text: "BUFFALO TRACE BOURBON",
});
const result = await worker.fetch(req({ method: "POST", body }), testEnv);
assert.equal(result.status, 200);
assert.equal((await result.json()).details.brand, "Buffalo Trace");
assert.equal(calls, 1);
console.log("PASS private auth, expiry, synthetic label, catalog agreement");
const other = req({ method: "POST", body });
other.headers.set("origin", "https://other.invalid");
assert.equal((await worker.fetch(other, testEnv)).status, 403);
now = 1798505240001;
assert.equal(
  (await worker.fetch(req({ method: "POST", body }), testEnv)).status,
  403,
);
now = 1798505210000;
assert.equal(
  (
    await worker.fetch(
      req({
        method: "POST",
        body: JSON.stringify({ png, text: "TEST", consent: false }),
      }),
      testEnv,
    )
  ).status,
  400,
);
assert.equal(calls, 1);
globalThis.fetch = async () => new Response(null, { status: 429 });
assert.equal(
  (await worker.fetch(req({ method: "POST", body }), testEnv)).status,
  429,
);
Date.now = actual;
console.log("PASS foreign origin, expired send, no consent, provider quota");
