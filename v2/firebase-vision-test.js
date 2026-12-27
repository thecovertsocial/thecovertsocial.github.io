// Exercise the actual web SDK in Chromium with an intercepted, synthetic
// Gemini exchange. No credentials, App Check registration or live traffic.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "./intelligence/research.js";
import { verifyFeeds } from "./intelligence/feeds.js";
import { PNG } from "pngjs";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {initializeApp} from "firebase/app";
import {getAI,GoogleAIBackend,getGenerativeModel} from "firebase/ai";
import {CustomProvider,initializeAppCheck} from "firebase/app-check";
import {labelStudyConfig} from "./intelligence/label-study.js";
import {labelExperiment} from "./intelligence/vision-experiment.js";
import {createRecognizer} from "./intelligence/recognition.js";
import {indexPrices} from "./intelligence/listings.js";
window.setup=({rows,prices})=>{
  const app=initializeApp({apiKey:"fixture",appId:"1:12345:web:demo",projectId:"demo-covert-vision"});
  app.automaticDataCollectionEnabled=false;
  let id=0;
  initializeAppCheck(app,{provider:new CustomProvider({
    getToken:async()=>({token:"synthetic-"+(++id),expireTimeMillis:Date.now()+3600000})
  }),isTokenAutoRefreshEnabled:false});
  const ai=getAI(app,{backend:new GoogleAIBackend(),useLimitedUseAppCheckTokens:true});
  const model=getGenerativeModel(ai,{model:"gemini-3.5-flash-lite",generationConfig:labelStudyConfig});
  const study=labelExperiment({recognize:createRecognizer(rows),find:indexPrices(prices),
      generate:parts=>model.generateContent(parts,{timeout:4000})});
  const source=document.createElement("canvas");
  source.width=680;source.height=340;
  const ctx=source.getContext("2d");
  ctx.fillStyle="red";ctx.fillRect(0,0,680,340);
  ctx.fillStyle="white";ctx.fillRect(100,100,480,140);
  ctx.fillStyle="black";ctx.font="bold 32px serif";ctx.fillText("Buffalo Trace Bourbon",115,150);
  ctx.fillText("90 proof  750 mL",115,205);
  const canvas=document.createElement("canvas");
  canvas.width=480;canvas.height=140;
  canvas.getContext("2d").drawImage(source,-100,-100);
  window.runStudy=(overrides={})=>study.read({consent:true,rightsCleared:true,labelOnly:true,
    canvas, transcript:"Buffalo Trace Bourbon 90 proof 750 mL",
    owner:"sensitive-marker", ...overrides});
  window.cancelStudy=()=>study.stop();
};`,
  },
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({ serviceWorkers: "block" });
  const calls = [],
    other = [];
  const sample = {
    brand: "Buffalo Trace",
    expression: "Bourbon",
    abv: null,
    proof: "90 proof",
    size: "750 mL",
    age: null,
    batch: null,
    releaseYear: null,
    evidence: ["Buffalo Trace", "Bourbon", "90 proof", "750 mL"],
    ambiguous: [],
  };
  const origin = "http://127.0.0.1:41239";
  await p.route("**/*", async (route) => {
    const r = route.request();
    if (r.url() === origin + "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<!DOCTYPE html><title>Local fixture</title>",
      });
    const u = new URL(r.url());
    if (
      u.hostname !== "firebasevertexai.googleapis.com" ||
      !u.pathname.includes("/projects/demo-covert-vision/") ||
      !u.pathname.endsWith("/models/gemini-3.5-flash-lite:generateContent")
    ) {
      other.push(u.hostname);
      return route.abort();
    }
    const headers = {
      "access-control-allow-origin": origin,
      "access-control-allow-headers": "*",
    };
    if (r.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    calls.push({
      body: r.postDataJSON(),
      headers: r.headers(),
      path: u.pathname,
    });
    if (calls.length === 3)
      return route.fulfill({
        status: 429,
        headers,
        json: {
          error: {
            message: "Test limit",
            status: "RESOURCE_EXHAUSTED",
            code: 429,
          },
        },
      });
    const data =
      calls.length === 1
        ? sample
        : {
            ...sample,
            age: "18 years",
            evidence: [...sample.evidence, "18 years"],
          };
    return route.fulfill({
      headers,
      json: {
        candidates: [
          {
            finishReason: "STOP",
            content: { role: "model", parts: [{ text: JSON.stringify(data) }] },
          },
        ],
      },
    });
  });
  await p.goto(origin);
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.evaluate((rows) => window.setup(rows), {
    rows: JSON.parse(gunzipSync(verifyCatalog())),
    prices: JSON.parse(gunzipSync(verifyFeeds())).prices,
  });
  const scan = (x) => p.evaluate((opts) => window.runStudy(opts), x);
  for (const gate of ["consent", "rightsCleared", "labelOnly"])
    assert.deepEqual((await scan({ [gate]: false })).candidates, []);
  assert.equal(calls.length, 0);
  const result = await scan({});
  assert.deepEqual(other, []);
  assert.equal(calls.length, 1);
  const { body, headers, path } = calls[0];
  assert.equal(
    path,
    "/v1beta/projects/demo-covert-vision/models/gemini-3.5-flash-lite:generateContent",
  );
  assert.equal(headers.authorization, undefined);
  assert.match(headers["x-firebase-appcheck"], /^synthetic-/);
  assert(!/sensitive-marker|Buffalo Trace/.test(JSON.stringify(body)));
  assert.equal(body.tools, undefined);
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.equal(body.generationConfig.responseSchema.required.length, 10);
  assert.equal(body.contents.length, 1);
  assert.equal(body.contents[0].parts.length, 2);
  const png = PNG.sync.read(
    Buffer.from(body.contents[0].parts[1].inlineData.data, "base64"),
  );
  assert.deepEqual([png.width, png.height], [480, 140]);
  for (let i = 0; i < png.data.length; i += 4)
    assert.equal(png.data[i], png.data[i + 1]);
  assert(result.review && result.candidates.length);
  assert.equal(result.matchedLabel, "Buffalo Trace Bourbon");
  assert.equal(result.observations.proof, "90 proof");
  assert.deepEqual((await scan({})).candidates, []);
  assert.notEqual(
    calls[1].headers["x-firebase-appcheck"],
    headers["x-firebase-appcheck"],
  );
  assert.deepEqual((await scan({})).candidates, []);
  assert.deepEqual((await scan({})).candidates, []);
  assert.equal(calls.length, 3);
  assert.deepEqual(other, []);
  console.log(
    "PASS Firebase AI Logic web SDK on intercepted demo origin, cropped pixels, synthetic App Check, model conflict, quota and opt-in. Zero live calls.",
  );
} finally {
  await browser.close();
}
