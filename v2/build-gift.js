import { build } from "esbuild";
import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdtempSync,
  renameSync,
  existsSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { stagingConfig } from "./gift-config.js";
import { gunzipSync } from "node:zlib";
import { verifyFeeds } from "./intelligence/feeds.js";
import { verifyCatalog } from "./intelligence/research.js";
const mode = process.argv.slice(2);
if (
  mode.length > 1 ||
  (mode.length && !["--pages", "--staging", "--lab"].includes(mode[0]))
)
  throw Error("Select exactly one gift target.");
const lab = mode[0] === "--lab";
const staging = mode[0] === "--staging";
const pages = mode[0] === "--pages";
if (pages && process.env.GIFT_WEB_CONFIG !== undefined)
  throw Error("Pages cannot accept a staging override.");
function webConfig() {
  try {
    return stagingConfig(
      JSON.parse(readFileSync(process.env.GIFT_WEB_CONFIG, "utf8")),
    );
  } catch {
    // JSON parser errors may include values from a mistakenly supplied credential.
    throw Error(
      "Set GIFT_WEB_CONFIG to a valid staging web config with only projectId, appId and apiKey.",
    );
  }
}
const config = pages
  ? (await import("./ops/pages-target.js")).pagesClient()
  : staging
    ? webConfig()
    : null;
const root = mkdtempSync(".gift-build-"),
  target = lab
    ? "lab-dist"
    : pages
      ? "pages-dist"
      : staging
        ? "gift-staging"
        : "gift-dist";
const name = lab ? "lab" : pages ? "pages" : staging ? "staging" : "emulator";
const project = lab ? "scan-lab" : config?.projectId || "demo-covert-gift";
const path = (f) => root + "/" + f;
const write = (f, val) => writeFileSync(path(f), val);
const copy = (source, file) => copyFileSync(source, path(file));
if (staging) write("firebase-web.json", JSON.stringify(config));
const backend = lab
  ? ""
  : staging || pages
    ? "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com"
    : "http://127.0.0.1:8398 http://127.0.0.1:9298";
// Restrict browser traffic even on a bare static server. Images are local,
// including credited catalog photos, so the SDK's connectivity GIF is blocked.
const policy = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "worker-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self' " +
    backend +
    " https://world.openfoodfacts.org https://images.openfoodfacts.org https://prices.openfoodfacts.org",
].join("; ");
const html = readFileSync("public/index.html", "utf8")
  .replace(
    "<head>",
    `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`,
  )
  .replaceAll('href="/', 'href="./')
  .replace('src="/app', 'src="./app')
  .replace(
    '<meta charset="utf-8" />',
    '<meta charset="utf-8" />\n<meta name="referrer" content="no-referrer"><meta name="apple-mobile-web-app-title" content="Covert Social"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">',
  )
  .replace(
    'rel="apple-touch-icon" href="./icon.png"',
    'rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png"',
  );
write("index.html", html);
write("guest.html", html);
const manifest = JSON.parse(readFileSync("public/app.webmanifest"));
Object.assign(manifest, {
  scope: "./",
  start_url: "./",
  id: "./",
  description: "A private spirits collection.",
});
const src = PNG.sync.read(readFileSync("public/icon.png"));
for (const size of [180, 192, 512]) {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at =
        4 *
        (Math.floor((y * src.height) / size) * src.width +
          Math.floor((x * src.width) / size));
      png.data.writeUInt32BE(src.data.readUInt32BE(at), 4 * (y * size + x));
    }
  write(
    size === 180
      ? "apple-touch-icon.png"
      : size === 192
        ? "icon-192.png"
        : "icon.png",
    PNG.sync.write(png),
  );
}
manifest.icons = [
  { src: "./icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "./icon.png", sizes: "512x512", type: "image/png" },
];
for (const file of ["manifest.webmanifest", "app.webmanifest"])
  write(file, JSON.stringify(manifest));
for (const file of ["style.css", "lounge.webp"]) copy("public/" + file, file);
for (const font of ["manrope", "fraunces"])
  copy(
    "node_modules/@fontsource-variable/" +
      font +
      "/files/" +
      font +
      "-latin-wght-normal.woff2",
    font + ".woff2",
  );
for (const [out, source] of Object.entries({
  "label-worker.js": "tesseract.js/dist/worker.min.js",
  "label-core.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "eng.traineddata.gz":
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
}))
  copy("node_modules/" + source, out);
write("catalog.bin", verifyCatalog());
// Large vision assets load on the first online label scan. The base
// install retains its offline Tesseract path without a 22 MB download.
const models = "node_modules/paddle-ocr-onnx-models/";
copy(models + "models/en_PP-OCRv3_det_infer.onnx", "vision-det.bin");
copy(models + "models/en_PP-OCRv4_rec.onnx", "vision-rec.bin");
copy(
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
  "vision-runtime.wasm",
);
write(
  "vision-notices.txt",
  [
    "PaddleOCR via RapidOCR and paddle-ocr-onnx-models. English detection v3 and recognition v4. Unmodified ONNX weights. English character table from PaddlePaddle/PaddleOCR.",
    readFileSync(models + "LICENSE", "utf8"),
    "ONNX Runtime Web",
    readFileSync(new URL("./docs/onnx-license.txt", import.meta.url), "utf8"),
  ].join("\n"),
);

await build({
  entryPoints: {
    "bottle-vision": "bottle-vision.js",
    app: "app.js",
    "gift-labels": "gift-labels.js",
  },
  bundle: true,
  outdir: root,
  format: "esm",
  target: "safari16.4",
  minify: true,
  splitting: true,
  chunkNames: "module-[hash]",
  define: {
    __BRANDS__: JSON.stringify([
      ...new Set(
        JSON.parse(gunzipSync(verifyCatalog()))
          .map((row) => row.brand)
          .filter(Boolean),
      ),
    ]),
    __LABEL_INDEX__: JSON.stringify(
      JSON.parse(gunzipSync(verifyFeeds())).labels,
    ),
    __PRICE_INDEX__: JSON.stringify(
      JSON.parse(gunzipSync(verifyFeeds())).prices,
    ),
    __GIFT_MODE__: JSON.stringify(name),
    __FIREBASE__: "true",
    __GIFT_PROJECT__: JSON.stringify(project),
    __PAGES_CONFIG__: JSON.stringify(pages ? config : null),
  },
});
// Keep source, tools, generated reports and test fixtures outside the site.
const files = [
  "./",
  ...readdirSync(root)
    .sort()
    .map((f) => "./" + f),
];
if (pages) write(".nojekyll", "");
const worker =
  "const privateLab=" + lab + ";\n" + readFileSync("gift-sw.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const file of files.slice(1))
  hash.update(file).update(readFileSync(path(file)));
const revision = hash.digest("hex").slice(0, 20);
write(
  "sw.js",
  "const revision=" +
    JSON.stringify(revision) +
    ",files=" +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
// Replace only generated output. Partial builds are never served as a release.
if (existsSync(target))
  renameSync(target, mkdtempSync(".gift-build-") + "/previous");
renameSync(root, target);
console.log("Built", name, target, "revision", revision);
