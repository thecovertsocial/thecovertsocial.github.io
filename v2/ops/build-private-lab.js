// Package only a prepared lab build. No credentials, upload or deployment.
// Usage from v2: node ops/build-private-lab.js <new temporary directory>
import { build } from "esbuild";
import { readFileSync as read, mkdirSync, cpSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { extname } from "node:path";
import { PNG } from "pngjs";
import { gemmaBody } from "./cloudflare-vision.js";
import {
  labelInstruction,
  labelStudyConfig,
} from "../intelligence/label-study.js";
import assert from "node:assert/strict";

assert(process.argv.length === 3, "Specify a new output directory");
const target = resolve(process.argv[2]);
const root = process.cwd();
assert(
  !target.startsWith(root + "/"),
  "Package outside the development checkout",
);
const practice = read("lab-dist/gemma-practice.json");
assert.equal(
  createHash("sha256").update(practice).digest("hex"),
  "81af63f87edf6c63c91dc2ae058d026eb52758af41d61b3474db989c88acff9d",
  "Restore the approved public replay samples before packaging",
);
const mime = {
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain",
  ".gz": "application/gzip",
  ".wasm": "application/wasm",
};
const files = {};
const neural = (key) => /vision-[^/]+\.(bin|wasm)$/.test(key);
// A host without a static binding needs the catalog and the standard reader.
// Keep the larger neural models in the static package. In embedded mode the
// service worker must still be able to cache all of its required assets.
const sw = read("lab-dist/sw.js", "utf8");
const manifest = sw.match(/files=(\[[^;]+\]);/)[1];
const paths = JSON.parse(manifest);
for (const file of readdirSync("lab-dist").sort()) {
  assert(
    paths.includes("./" + file) ||
      file === "gemma-practice.json" ||
      file === "sw.js",
    "Unexpected lab file " + file,
  );
  if (neural(file)) continue;
  const type = mime[extname(file)];
  assert(type, "Unknown lab file type " + file);
  const data =
    file === "sw.js"
      ? sw.replace(manifest, JSON.stringify(paths.filter((k) => !neural(k))))
      : read("lab-dist/" + file);
  files["/" + file] = [type, gzipSync(data, { level: 9 }).toString("base64")];
}
const tpl = JSON.parse(
  gemmaBody(
    labelInstruction,
    PNG.sync.write(new PNG({ width: 1, height: 1 })).toString("base64"),
  ),
);
tpl.messages[0].content[1].image_url.url = "";
// The study harness uses Node and Firebase. Share its pure reader and
// validation functions without shipping those dependencies into the Worker.
// Fail at build time if the boundary or required adapters have changed.
function section(file, start, end) {
  const source = read(file, "utf8");
  const a = source.indexOf(start),
    b = source.indexOf(end, a + start.length);
  assert(a !== -1 && b > a, file);
  return source.slice(a, b);
}
function adapt(input, pattern, replacement) {
  const out = input.replace(pattern, replacement);
  assert(out !== input, "Review private Worker adapter before repackaging");
  return out;
}
let parser = section(
  "ops/cloudflare-vision.js",
  "function modelFailure",
  "export function gemmaBody",
);
parser = adapt(parser, "export async function", "async function");
parser = adapt(
  parser,
  'Buffer.concat(chunks).toString("utf8")',
  "await new Response(new Blob(chunks)).text()",
);
parser = adapt(
  parser,
  'createHash("sha256").update(result.model).digest("hex")',
  "await digest(result.model)",
);
let review = section(
  "ops/gemma-preview.js",
  "const clean =",
  "// Select browser-safe",
);
review = adapt(
  review,
  /export async function previewReview[\s\S]*?export function previewFields/,
  "function previewFields",
);
const src =
  'import {accessCheck} from "./ops/gemma-access.js";const checkAccess=accessCheck();import {createRecognizer} from "./intelligence/recognition.js";import {readFacts} from "./label-facts.js"; const catalog=' +
  JSON.stringify(read("lab-dist/catalog.bin").toString("base64")) +
  ",template=" +
  JSON.stringify(tpl) +
  ",model=template.model,fields=" +
  JSON.stringify(
    labelStudyConfig.responseSchema
      .toJSON()
      .required.filter((k) => !["ambiguous", "evidence"].includes(k)),
  ) +
  ";\n" +
  parser +
  review +
  read("ops/private-worker.js.in", "utf8") +
  "\nconst labFiles=" +
  JSON.stringify(files) +
  ";";
mkdirSync(target);
mkdirSync(target + "/dist/server", { recursive: true });
await build({
  stdin: { contents: src, resolveDir: root },
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: target + "/dist/server/index.js",
});
cpSync("lab-dist", target + "/dist/client", { recursive: true });
