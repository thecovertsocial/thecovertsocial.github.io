import { execFileSync } from "node:child_process";
// Local-only study. Usage and sampling protocol in REAL-PHOTOS.md.
// No image bytes, OCR transcripts or URLs in the report.
import { chromium } from "playwright";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const [manifest, dir, baseline, mode = "normal"] = process.argv.slice(2);
const sample = JSON.parse(readFileSync(manifest));
const base = resolve(baseline || ".", "gift-dist");
const files = new Set(readdirSync(base));
const source = baseline
  ? 'import {recognize as reader} from "./recognize.js";'
  : 'import {readBottle as reader} from "./vision-reader.js";';
const script = (
  await build({
    stdin: {
      contents:
        source +
        `
 import {readFacts,labelCorrections} from "./label-facts.js";
 const worker=new Worker("./gift-labels.js",{type:"module"});
 const query=text=>new Promise((resolve,reject)=>{
  worker.onmessage=({data})=>data.unavailable?reject(Error("Missing catalog")):resolve(data.candidates);
  worker.onerror=()=>reject(Error("Catalog error"));
  worker.postMessage({text,row:{name:""}});
 });
 window.ready=query("test");
 window.scan=async (photo,mode)=>{
   const t=performance.now();
   if(mode!=="normal"){
    const img=new Image();img.src=photo;await img.decode();
    const w=img.width,h=img.height,c=document.createElement("canvas");
    c.width=w;c.height=h;
    const ctx=c.getContext("2d");
    if(mode==="upside-down"){
      ctx.translate(w,h);
      ctx.rotate(Math.PI);
    }
    if(mode==="contrast"||mode==="combined")ctx.filter="contrast(140%)";
    if(mode==="crop"||mode==="combined")ctx.drawImage(img,.1*w,.22*h,w*.8,h*.64,0,0,w,h);
    else ctx.drawImage(img,0,0);
    photo=mode==="editor"?c.toDataURL("image/jpeg",0.79):c.toDataURL("image/png");
   }
   const text=await reader(photo);
   const options=text.trim()?await query(text):[];
   const {hints}=readFacts(text);
   return {age:!!hints.age,proof:!!hints.proof,review:labelCorrections(text).map(e=>e.field),ms:Math.round(performance.now()-t), options:options.map(c=>({id:c.id,brand:c.fields.brand,auto:c.strong,partial:!!(c.brandOnly || c.family)}))};
 };`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
  })
).outputFiles[0].contents;
const server = createServer((req, res) => {
  const file = req.url.slice(1);
  if (!file)
    return res.end(
      '<!doctype html><script type="module" src="./bench.js"></script>',
    );
  res.setHeader(
    "Content-Type",
    file.endsWith(".js")
      ? "text/javascript"
      : file.endsWith(".wasm")
        ? "application/wasm"
        : "application/octet-stream",
  );
  if (file === "bench.js") return res.end(script);
  if (files.has(file)) return res.end(readFileSync(resolve(base, file)));
  res.writeHead(404);
  res.end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
const launch = await chromium.launchServer({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const browser = await chromium.connect(launch.wsEndpoint());
const results = [];
function rss(pid) {
  if (process.platform !== "linux") return 0;
  const processes = execFileSync("ps", ["-e", "-o", "pid=,ppid=,rss="], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((s) => s.trim().split(/\s+/).map(Number));
  const total = (parent) =>
    processes.reduce(
      (n, [id, ppid, kb]) => n + (ppid === parent ? kb + total(id) : 0),
      0,
    );
  return total(pid) + (processes.find(([id]) => id === pid)?.[2] || 0);
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
let timer;
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  let external = 0;
  await p.route("**/*", (route) => {
    if (new URL(route.request().url()).origin === origin)
      return route.continue();
    external++;
    return route.abort();
  });
  await p.goto(origin);
  await p.evaluate(() => window.ready);
  const usage = () => rss(launch.process().pid);
  const start = usage();
  let peak = start;
  timer = setInterval(() => (peak = Math.max(peak, usage())), 100);
  for (const row of sample) {
    assert(/^\d{8,14}$/.test(row.code));
    const file = row.name ?? row.code + ".jpg";
    assert(/^\d{8,14}(?:-(?:front_[a-z_]+|\d+))?\.jpg$/.test(file));
    assert.equal(file.split(/[.-]/)[0], row.code);
    const bytes = readFileSync(resolve(dir, file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), row.sha256);
    const { ms, options, age, proof, review } = await p.evaluate(
      ([photo, mode]) => window.scan(photo, mode),
      ["data:image/jpeg;base64," + bytes.toString("base64"), mode],
    );
    assert(options.length <= 3 && !options.some((c) => c.auto));
    const brand = (c) => norm(c.brand) === norm(row.brand);
    const exact = (c) => !c.partial && row.ids.includes(c.id);
    // Only count a wrong expression against an assigned ID. A different
    // brand can also be detected on unassigned examples (audit manually).
    const first = options[0];
    const outcome = !first
      ? "empty"
      : first.partial
        ? "partial"
        : !row.ids.length
          ? "unscored"
          : exact(first)
            ? "exact"
            : "incorrect";
    const result = {
      outcome,
      incorrectAlternatives: row.ids.length
        ? options.slice(1).filter((c) => !c.partial && !exact(c)).length
        : 0,
      age,
      proof,
      review,
      code: row.code,
      ms,
      brand1: options.some((c, i) => i === 0 && brand(c)),
      brand3: options.some(brand),
      expression1: options.some((c, i) => i === 0 && exact(c)),
      expression3: options.some(exact),
      empty: !options.length,
      ids: options.map((c) => c.id),
    };
    results.push(result);
    console.log(JSON.stringify(result));
  }
  assert.equal(external, 0);
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const counts = Object.fromEntries(
    ["brand1", "brand3", "expression1", "expression3", "empty"].map((k) => [
      k,
      results.filter((r) => r[k]).length,
    ]),
  );
  console.log(
    JSON.stringify({
      n: results.length,
      incorrectAlternatives: results.reduce(
        (sum, r) => sum + r.incorrectAlternatives,
        0,
      ),
      outcomes: Object.fromEntries(
        ["exact", "incorrect", "partial", "empty", "unscored"].map((key) => [
          key,
          results.filter((r) => r.outcome === key).length,
        ]),
      ),
      mode,
      ...counts,
      assigned: sample.filter((r) => r.ids.length).length,
      cold: results[0].ms,
      median: times[Math.ceil(0.5 * times.length) - 1],
      p95: times[Math.ceil(0.95 * times.length) - 1],
      peakDeltaMiB: start ? Math.round((peak - start) / 1024) : null,
      auto: 0,
      external,
    }),
  );
} finally {
  clearInterval(timer);
  await browser.close();
  await launch.close();
  server.close();
}
