import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
for (const font of ["fraunces", "manrope"])
  copyFileSync(
    "node_modules/@fontsource-variable/" +
      font +
      "/files/" +
      font +
      "-latin-wght-normal.woff2",
    "public/" + font + ".woff2",
  );
await build({
  entryPoints: ["app.js"],
  bundle: true,
  minify: true,
  outfile: "public/app.js",
  format: "esm",
  splitting: false,
});
const files = [
  "/",
  "/app.js",
  "/style.css",
  "/lounge.webp",
  "/fraunces.woff2",
  "/manrope.woff2",
  "/app.webmanifest",
  "/icon.png",
];
const hash = createHash("sha256");
for (const f of files)
  hash.update(readFileSync("public" + (f === "/" ? "/index.html" : f)));
writeFileSync(
  "public/sw.js",
  "const files=" +
    JSON.stringify(files) +
    ',version="cs2-' +
    hash.digest("hex").slice(0, 16) +
    '";' +
    readFileSync("worker.js"),
);
