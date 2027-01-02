import assert from "node:assert/strict";
import { chromium } from "playwright";
import bwipjs from "bwip-js";
import { readFileSync } from "node:fs";
import { archive, readArchive } from "../archive.js";
import { shelfMatch } from "../shelf-search.js";
import { ownPurchases } from "../intelligence/market.js";
import { labelExtras, mergeReadings } from "../view-evidence.js";
import { readFacts } from "../label-facts.js";
import { previewFields } from "./gemma-preview.js";
import { createRecognizer } from "../intelligence/recognition.js";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "../intelligence/research.js";
const sample = {
  brand: "Café Reserve",
  name: "Café Blanco",
  size: "750",
  category: "Tequila",
  price: "25",
  date: "2024-04-20",
  proof: "80",
  location: "Third shelf",
};
assert(shelfMatch("blanco cafe 750ml third")(sample));
assert(shelfMatch("blanco tequila")(sample));
assert(!shelfMatch("blanco 700ml")(sample));
assert(shelfMatch("glenfidich")({ name: "Glenfiddich" }));
assert.equal(
  ownPurchases(sample, [
    sample,
    { ...sample, price: 34, size: 700 },
    { ...sample, year: "2020" },
    { ...sample, proof: "100" },
    { ...sample, date: "2099-01-01" },
  ]).length,
  1,
);
const text = mergeReadings([
  "North Gate\nSmall batch",
  "Distillery notes\n".repeat(70) + "750ml45%alc./vol\n",
  "90 proof\nBarrel No. B42",
]);
assert(text.length <= 600 && text.includes("North Gate"));
assert.deepEqual(labelExtras(text), {
  size: "750",
  abv: "45",
  proof: "90",
  type: "Small Batch",
  edition: "Barrel B42",
});
assert.deepEqual(labelExtras("Barrel proof\nSingle barrel"), {});
assert.deepEqual(labelExtras("45% abv\n80 proof"), {});
assert.deepEqual(readFacts("ABV: 41.5%\n12 ans d’âge").hints, {
  abv: "41.5",
  age: "12",
});
const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
for (const label of [
  "WOODFORD RESERVE",
  "WOODFORD RESERVE MALT WHISKEY",
  "WOODFORD RESERVE STRAIOHTMALTWHISKEY",
  "JAMESON SELECT RESERVE",
  "JACK DANIELS Tennessee Honey",
  "LICOR 43 ORIGINAL",
  "BACARDI COCONUT",
]) {
  assert(
    !recognize({}, label).candidates.some((c) =>
      ["5240", "5243", "10660", "7426", "8759", "9050"].includes(c.id),
    ),
  );
}
const doc = {
  brand: "North Gate",
  expression: "Silver Tequila",
  proof: null,
  age: null,
  abv: null,
  size: null,
  batch: "Batch #B21",
  releaseYear: "Release 2024",
  ambiguous: [],
  evidence: ["North Gate", "Silver", "Tequila", "Batch #B21", "Release 2024"],
};
const draft = previewFields(doc, "", recognize);
assert.equal(draft.transcription?.edition, "Batch B21");
assert.equal(draft.transcription.year, "2024");
assert(!previewFields(doc, "Batch #C34", recognize).transcription);
assert(
  !previewFields({ ...doc, evidence: doc.evidence.slice(1) }, "", recognize)
    .transcription,
);
const photo =
  "data:image/jpeg;base64," + Buffer.alloc(158000, 65).toString("base64");
const rows = Array.from({ length: 52 }, (_, i) => ({
  ...sample,
  id: "bulk-" + i,
  name: "Blanco " + i,
  qty: 1,
  status: "Unopened",
  photo,
  extraPhotos: [
    { role: "Back", credit: "", photo },
    { role: "Close-up", credit: "", photo },
  ],
}));
const big = archive(rows);
assert(big.size > 31000000);
assert.deepEqual(await readArchive(big), rows);
await assert.rejects(readArchive(big.slice(0, -2)));
console.log(
  "PASS archive",
  big.size,
  "bytes, search, label merge, release and purchase guards",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const origin = "http://127.0.0.1:3002",
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
  const p = await context.newPage(),
    errors = [];
  p.setDefaultTimeout(60000);
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => errors.push(e.message));
  let post = 0;
  await context.route("**/*", (r) => {
    if (
      r.request().method() !== "GET" ||
      new URL(r.request().url()).origin !== origin
    ) {
      post++;
      return r.abort();
    }
    return r.continue();
  });
  const act = (key, tab = p) =>
    tab
      .locator('[data-act="' + key + '"]')
      .first()
      .click();
  await p.goto(origin);
  await act("Settings");
  await act("keepLab");
  await p.waitForSelector('[data-act="forgetLab"]');
  await p.locator("#restore").setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(await big.arrayBuffer()),
  });
  await p.waitForFunction(
    (size) => document.body.innerText.includes(size + " of"),
    (big.size / 1000000).toFixed(1),
  );
  await p.reload();
  await p.waitForSelector("article");
  assert.equal(await p.locator("article").count(), 36);
  await act("moreRows:36");
  assert.equal(await p.locator("article").count(), 52);
  await p.fill("#search", "cafe blanco 51");
  assert.equal(await p.locator("article").count(), 1);
  await act("Settings");
  const download = async () => {
    const d = p.waitForEvent("download");
    await act("backup");
    return JSON.parse(readFileSync(await (await d).path()));
  };
  assert.deepEqual(await download(), rows);
  await p.locator("#restore").setInputFiles({
    name: "small.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([{ ...sample, id: "first", qty: 1, status: "Unopened" }]),
    ),
  });
  await p.waitForFunction(() => document.body.innerText.includes("0.0 of"));
  await p.reload();
  const other = await context.newPage();
  await other.goto(origin);
  await act("view:0", other);
  await act("view:0");
  await context.setOffline(true);
  await act("increase:0");
  await p.waitForFunction(() => !document.querySelector("dialog[open]"));
  await context.setOffline(false);
  await act("increase:0", other);
  await other
    .getByText(/Another tab changed/)
    .first()
    .waitFor({ state: "attached" });
  await other.close();
  await p.reload();
  await act("Settings");
  assert.equal(+(await download())[0].qty, 2);
  const extra = { ...rows[0], id: "second" };
  await p.locator("#mergeLab").setInputFiles({
    name: "another-device.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([
        { ...sample, id: "first", qty: 9, status: "Unopened" },
        extra,
      ]),
    ),
  });
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  await p.reload();
  await act("Settings");
  const merged = await download();
  assert.equal(merged.length, 2);
  assert.equal(+merged[0].qty, 2);
  assert.deepEqual(merged[1], extra);
  // Replace only the second row with the v11 inline format in this
  // isolated test profile. The new reader must not lose its gallery.
  await p.evaluate(
    (old) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("covert-lab-device-1", 1);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("items", "readwrite");
          tx.objectStore("items").put(old);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    extra,
  );
  await p.reload();
  await act("Settings");
  assert.deepEqual(await download(), merged);
  await act("forgetLab");
  await p.waitForSelector('[data-act="keepLab"]');
  await p.reload();
  await p.getByText("Sample Reserve", { exact: true }).first().waitFor();
  await act("Add bottle");
  await p.fill("#editor [name=barcode]", "4062400115483");
  await p
    .locator("#matches button")
    .filter({ hasText: "Sierra Tequila Silver" })
    .first()
    .click();
  assert.equal(await p.inputValue("#editor [name=size]"), "700");
  await act("close");
  await act("Add bottle");
  const bytes = await bwipjs.toBuffer({
    bcid: "upca",
    text: "080244009236",
    scale: 4,
    height: 25,
    padding: 10,
    backgroundcolor: "ffffff",
  });
  const f = { name: "code.png", mimeType: "image/png", buffer: bytes };
  await p.locator("#photo").setInputFiles([f, f, f]);
  await p.locator("#preview img").nth(2).waitFor();
  await p.getByRole("button", { name: /Check barcode .* offline/ }).click();
  assert.equal(
    await p.inputValue("#editor [name=name]"),
    "Buffalo Trace Bourbon",
  );
  await p.locator(".photoNames summary").click();
  await act("viewRole:Front");
  assert.equal(
    await p
      .locator("#preview .photoStrip [aria-pressed=true]")
      .innerText()
      .then((s) => s.includes("Front")),
    true,
  );
  await act("close");
  await act("Add bottle");
  const otherCode = await bwipjs.toBuffer({
    bcid: "ean13",
    text: "4062400115483",
    scale: 4,
    height: 25,
    padding: 10,
    backgroundcolor: "ffffff",
  });
  await p.locator("#photo").setInputFiles([f, { ...f, buffer: otherCode }]);
  await p.getByText(/Different barcodes detected/).waitFor();
  await p.getByText(/Remove the unrelated view/).waitFor();
  assert.equal(await p.locator("#live-label button").count(), 0);
  assert.equal(await p.inputValue("#editor [name=name]"), "");
  assert.equal(post, 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS additive transfer, v11 photos, community barcode, 52 records, device opt-in, reload, offline save, stale tab, removal, photo picker and local barcode",
  );
} finally {
  await browser.close();
}
