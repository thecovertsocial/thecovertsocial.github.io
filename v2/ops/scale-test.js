// Local-only storage exercise. Use the hash-pinned public JPEG manifest.
// Generates independent inventory IDs with repeated image bytes, not a
// recognition dataset or an estimate of mobile browser storage capacity.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  readFileSync,
  createReadStream,
  createWriteStream,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
const [manifest, folder, total = "1000"] = process.argv.slice(2);
const n = Number(total);
assert(Number.isInteger(n) && n >= 500 && n <= 2000);
const dir = mkdtempSync(join(tmpdir(), "bottle-scale-"));
const source = join(dir, "shelf.json");
const photos = readFileSync(manifest, "utf8")
  .trim()
  .split("\n")
  .map((line) => {
    const r = JSON.parse(line);
    assert(
      /^\d{13}-[\d.]+jpg$/.test(r.file) &&
        r.source.startsWith("https://images.openfoodfacts.org/"),
    );
    const bytes = readFileSync(join(folder, r.file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), r.sha256);
    return "data:image/jpeg;base64," + bytes.toString("base64");
  })
  .filter((x) => x.length > 35000 && x.length <= 245000);
assert(photos.length >= 3);
const expected = createHash("sha256");
const out = createWriteStream(source);
let bytes = 0;
const put = async (s) => {
  expected.update(s);
  bytes += Buffer.byteLength(s);
  if (!out.write(s)) await once(out, "drain");
};
await put("[\n");
for (let i = 0; i < n; i++) {
  const view = (j) => photos[(3 * i + j) % photos.length];
  const row = {
    id: "load-" + i,
    name: "Scale test " + i,
    brand: "Study",
    category: "Rum",
    status: "Unopened",
    qty: 1,
    location: "Shelf " + (i % 20),
    photo: view(0),
    extraPhotos: ["Back", "Close-up"].map((role, j) => ({
      photo: view(j + 1),
      role,
      credit: "Open Food Facts contributors · CC BY-SA 3.0",
    })),
  };
  await put(JSON.stringify(row) + (i === n - 1 ? "\n" : ",\n"));
}
await put("]");
out.end();
await once(out, "close");
console.log(
  "Generated",
  n,
  "records",
  3 * n,
  "photos",
  photos.length,
  "distinct",
  bytes,
  "bytes",
);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    acceptDownloads: true,
  });
  p.setDefaultTimeout(150000);
  const origin = "http://127.0.0.1:3002";
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.route("**/*", (r) =>
    new URL(r.request().url()).origin === origin &&
    r.request().method() === "GET"
      ? r.continue()
      : r.abort(),
  );
  const click = (key) =>
    p
      .locator('[data-act="' + key + '"]')
      .first()
      .click();
  await p.goto(origin);
  await click("Settings");
  await click("keepLab");
  await p.waitForSelector('[data-act="forgetLab"]');
  const start = Date.now();
  await p.locator("#restore").setInputFiles(source);
  await p.waitForFunction(
    (s) => document.body.innerText.includes(s + " of"),
    (bytes / 1e6).toFixed(1),
  );
  const saved = Date.now();
  await p.reload();
  await p.waitForSelector("article");
  const loaded = Date.now();
  assert.equal(await p.locator("article").count(), 36);
  await p.waitForFunction(
    () => document.querySelector("article img").naturalWidth > 0,
  );
  await p.fill("#search", "Scale test " + (n - 1));
  await click("view:" + (n - 1));
  await click("viewPhoto:2");
  // Reading the selected gallery Blob and decoding its JPEG are asynchronous.
  // Wait for the pressed state and the actual close-up, then compare bytes.
  await p
    .locator('[data-act="viewPhoto:2"][aria-pressed="true"]')
    .waitFor({ timeout: 5000 });
  const photo = p.locator('.fullPhoto[alt="Close-up"]');
  await photo.evaluate((img) => img.decode(), null, { timeout: 5000 });
  const content = await photo.getAttribute("src");
  assert(
    content === photos[(3 * (n - 1) + 2) % photos.length],
    "Wrong gallery image",
  );
  await click("close");
  await click("Settings");
  const exporting = Date.now();
  const downloading = p.waitForEvent("download");
  await click("backup");
  const download = await downloading;
  const actual = createHash("sha256");
  for await (const part of createReadStream(await download.path()))
    actual.update(part);
  assert.equal(actual.digest("hex"), expected.digest("hex"));
  assert.deepEqual(errors, []);
  console.log("PASS full backup digest", {
    importMs: saved - start,
    reloadMs: loaded - saved,
    searchAndGalleryMs: exporting - loaded,
    downloadAndVerifyMs: Date.now() - exporting,
  });
} finally {
  await b.close();
  rmSync(dir, { recursive: true, force: true });
}
