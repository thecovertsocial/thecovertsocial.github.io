// Separate synthetic camera benchmark. No accounts, live data or network APIs.
// Build the gift bundle first. No sample names are compiled into that bundle.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "playwright";
import { gunzipSync } from "node:zlib";
import { createMatcher } from "./intelligence/matcher.js";
import { createRecognizer } from "./intelligence/recognition.js";
import { reference } from "./reference.js";
import { verifyCatalog } from "./intelligence/research.js";
const sample = JSON.parse(readFileSync("docs/recognition-sample.json"));
const original = createMatcher(JSON.parse(gunzipSync(verifyCatalog())));
const next = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
// Compare expressions, not GTIN or volume. The original photo route
// searched the checked US codes, not the full global inventory.
const codeToId = new Map(
  reference.map(({ name, barcode }) => [
    barcode,
    original({ name }).find((x) => x.strong)?.id,
  ]),
);
const bundle = (
  await build({
    stdin: {
      contents: `
import {recognize} from "./recognize.js";
import {suggestions} from "./catalog.js";
import {reference} from "./reference.js";
const worker=new Worker("./gift-labels.js",{type:"module"});
window.query=(text)=>new Promise((resolve,reject)=>{
 const ticket=crypto.randomUUID();
 worker.onerror=()=>reject(Error("worker"));
 worker.onmessage=({data})=>{if(data.ticket===ticket)resolve(data)};
 worker.postMessage({ticket,row:{name:""},text});
});
window.test=async(photo)=>{
 const start=performance.now(), text=await recognize(photo);
 const base=suggestions(reference,text);
 const before=performance.now();
 const result=await window.query(text);
 return {text,result,base:base.map(x=>x.barcode),old:before-start,ms:performance.now()-start};
};`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: "esm",
  })
).outputFiles[0].contents;
const files = new Set(readdirSync("gift-dist"));
const server = createServer((req, res) => {
  const path = req.url.slice(1);
  if (!path) {
    res.setHeader("Content-Type", "text/html");
    return res.end(
      '<!doctype html><meta name="viewport" content="width=device-width"><script type=module src="/test.js"></script>',
    );
  }
  res.setHeader(
    "Content-Type",
    path.endsWith(".js") ? "text/javascript" : "application/octet-stream",
  );
  if (path === "test.js") return res.end(bundle);
  if (files.has(path)) return res.end(readFileSync("gift-dist/" + path));
  res.writeHead(404);
  res.end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const host = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const results = [];
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  let external = 0;
  await page.route("**/*", (r) => {
    if (new URL(r.request().url()).origin === host) return r.continue();
    external++;
    return r.abort();
  });
  await page.goto(host);
  await page.waitForFunction(() => !!window.test);
  const startup = await page.evaluate(async () => {
    const t = performance.now();
    const r = await window.query("Test");
    if (r.unavailable) throw Error("No catalog");
    return performance.now() - t;
  });
  console.log("worker startup ms", Math.round(startup));
  for (const [i, item] of sample.entries()) {
    const { name, size, abv, expected } = item;
    const light = ["clear", "dim", "tilted"][i % 3];
    const photo = await page.evaluate(
      ({ name, size, abv, light }) => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        canvas.width = light === "tilted" ? 570 : 950;
        canvas.height = canvas.width * 0.68;
        ctx.scale(canvas.width / 950, canvas.width / 950);
        ctx.fillStyle = light === "dim" ? "#635746" : "#fbf3df";
        ctx.fillRect(0, 0, 950, 650);
        ctx.translate(475, 310);
        if (light === "tilted") ctx.rotate(-0.07);
        ctx.textAlign = "center";
        ctx.fillStyle = light === "dim" ? "#30291c" : "#30200d";
        ctx.font = "bold 46px serif";
        const lines = [""];
        for (const w of name.toUpperCase().split(/\s+/)) {
          if (ctx.measureText(lines.at(-1) + " " + w).width > 840)
            lines.push(w);
          else lines[lines.length - 1] = (lines.at(-1) + " " + w).trim();
        }
        lines.forEach((l, n) =>
          ctx.fillText(l, 0, (n - lines.length / 2) * 65),
        );
        ctx.font = "38px sans-serif";
        ctx.fillText(
          abv + "% ABV     " + size + " mL",
          0,
          lines.length * 32 + 56,
        );
        return canvas.toDataURL("image/jpeg", 0.79);
      },
      { name, size, abv, light },
    );
    const { result, old, ms, text, base } = await page.evaluate(
      (photo) => window.test(photo),
      photo,
    );
    assert(!result.unavailable && !result.candidates.some((x) => x.strong));
    const hit = (arr) => arr.slice(0, 3).some((x) => x.id === expected);
    const before = original({ name }),
      after = next({ name }).candidates;
    const auto = after.find((c) => c.strong);
    const row = {
      i,
      light,
      group: item.group,
      nameOld: hit(before),
      nameNew: hit(after),
      auto: auto?.id || null,
      wrong: !!auto && auto.id !== expected,
      baseOffers: base.length,
      photoOld:
        expected !== null &&
        base.slice(0, 3).some((code) => codeToId.get(code) === expected),
      photo: hit(result.candidates),
      first: result.candidates[0]?.id === expected,
      empty: !result.candidates.length,
      old,
      ms,
      fields: {},
    };
    for (const field of ["abv", "size"]) {
      const v = result.hints[field];
      row.fields[field] = !v
        ? "missing"
        : Number(v) === item[field]
          ? "correct"
          : "wrong";
    }
    results.push(row);
    if (process.env.DETAIL)
      console.log(
        JSON.stringify({
          ...row,
          text,
          ranked: result.candidates.map((c) => c.id),
          base,
        }),
      );
  }
  assert.equal(external, 0);
} finally {
  await browser.close();
  server.close();
}
for (const group of [
  "all",
  "standard",
  "allocated",
  "ON",
  "clear",
  "dim",
  "tilted",
]) {
  const subset = results.filter(
    (r) => group === "all" || r.light === group || r.group === group,
  );
  const counts = Object.fromEntries(
    [
      "nameOld",
      "nameNew",
      "auto",
      "wrong",
      "photoOld",
      "photo",
      "first",
      "empty",
    ].map((k) => [k, subset.filter((r) => r[k]).length]),
  );
  for (const field of ["abv", "size"])
    for (const flag of ["correct", "wrong"])
      counts[field + flag] = subset.filter(
        (r) => r.fields[field] === flag,
      ).length;
  for (const k of ["old", "ms"])
    counts[k] = [0.5, 0.95].map((q) =>
      Math.round(
        subset.map((x) => x[k]).sort((a, b) => a - b)[
          Math.ceil(q * subset.length) - 1
        ],
      ),
    );
  console.log(group, subset.length, JSON.stringify(counts));
}
assert(
  !results.some((x) => x.wrong),
  "Unexpected automatic product assignment",
);
