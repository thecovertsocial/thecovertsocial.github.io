// Read public, hash-pinned photos locally. No product metadata reaches OCR.
// Run against serve-lab.js 3002. Diagnostics go to stdout, outside Git.
import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import assert from "node:assert/strict";
const [manifest, folder] = process.argv.slice(2);
const bundle = await build({
  stdin: {
    contents: `
import {readBottle} from './vision-reader.js';
import {compress} from './bottle-photos.js';
import {BrowserMultiFormatReader} from '@zxing/browser';
import {validCode} from './catalog.js';
window.readPhoto=async photo=>{
 const image=new Image();image.src=photo;await image.decode();
 const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
 c.getContext("2d").drawImage(image,0,0);
 const stored=compress(c);
 const start=performance.now();
 const text=await readBottle(stored);
 const ocrMs=Math.round(performance.now()-start);
 const input=new Image();input.src=stored;await input.decode();
 c.width=input.width;c.height=input.height;
 c.getContext("2d").drawImage(input,0,0);
 let code=null;
 try {
   const digits=new BrowserMultiFormatReader().decodeFromCanvas(c).getText();
   if(validCode(digits)) code=digits.padStart(13,"0");
 } catch { /* No code read. */ }
 return {text,ocrMs,code};
}`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "iife",
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const origin = "http://127.0.0.1:3002";
  const page = await browser.newPage({ serviceWorkers: "block" });
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== origin || r.request().method() !== "GET") return r.abort();
    if (u.pathname === "/")
      return r.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Offline study</title>",
      });
    return r.continue();
  });
  await page.goto(origin);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const row of readFileSync(manifest, "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))) {
    assert(/^\d{13}-[a-z0-9_.]+\.jpg$/.test(row.file));
    assert(
      row.source.startsWith(
        "https://images.openfoodfacts.org/images/products/",
      ),
    );
    const photo = readFileSync(join(folder, row.file));
    assert.equal(createHash("sha256").update(photo).digest("hex"), row.sha256);
    const result = await page.evaluate(
      (data) => window.readPhoto(data),
      "data:image/jpeg;base64," + photo.toString("base64"),
    );
    console.log(JSON.stringify({ file: row.file, ...result }));
  }
} finally {
  await browser.close();
}
