import { build } from "esbuild";
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const demo = process.argv.includes("--firebase-demo");
const root = demo ? "firebase-dist" : "public";
if (demo) {
  mkdirSync(root, { recursive: true });
  for (const f of [
    "index.html",
    "style.css",
    "lounge.webp",
    "icon.png",
    "app.webmanifest",
  ])
    copyFileSync("public/" + f, root + "/" + f);
}
for (const font of ["fraunces", "manrope"])
  copyFileSync(
    "node_modules/@fontsource-variable/" +
      font +
      "/files/" +
      font +
      "-latin-wght-normal.woff2",
    root + "/" + font + ".woff2",
  );
await build({
  entryPoints: ["app.js"],
  bundle: true,
  define: {
    __FIREBASE__: String(demo),
    __GIFT_MODE__: '""',
    __GIFT_PROJECT__: '""',
  },
  minify: true,
  outfile: root + "/app.js",
  format: "esm",
  splitting: false,
});
const localOCR = {
  "label-worker.js": "tesseract.js/dist/worker.min.js",
  "label-core.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "eng.traineddata.gz":
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
};
for (const [name, file] of Object.entries(localOCR))
  copyFileSync("node_modules/" + file, root + "/" + name);
const files = [
  ...Object.keys(localOCR).map((k) => "/" + k),
  "/",
  "/app.js",
  "/style.css",
  "/lounge.webp",
  "/fraunces.woff2",
  "/manrope.woff2",
  "/app.webmanifest",
  "/icon.png",
];
const hash = createHash("sha256").update(readFileSync("worker.js"));
for (const f of files)
  hash.update(readFileSync(root + (f === "/" ? "/index.html" : f)));
writeFileSync(
  root + "/sw.js",
  "const files=" +
    JSON.stringify(files) +
    ',version="cs2-' +
    hash.digest("hex").slice(0, 16) +
    '";' +
    readFileSync("worker.js"),
);
