// Local private-preview exercise. Simulated Workers AI and generated labels only.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { previewFields } from "./gemma-preview.js";
import { createRecognizer } from "../intelligence/recognition.js";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "../intelligence/research.js";
import { project } from "../projection.js";
import { validInventory } from "../validation.js";
const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
const doc = {
  brand: "Elmer T. Lee",
  expression: "Single Barrel Kentucky Straight Bourbon Whiskey",
  proof: "90 PROOF",
  abv: "45% ALC/VOL",
  size: "750 mL",
  age: null,
  batch: null,
  releaseYear: null,
  ambiguous: [],
};
doc.evidence = Object.values(doc).filter((v) => typeof v === "string");
const review = previewFields(doc, "", recognize);
assert.equal(review.reason, "transcription");
assert.equal(review.transcription.category, "Bourbon");
assert.equal(review.transcription.abv, "45");
assert.equal(review.transcription.proof, "90");
assert.equal(review.transcription.size, "750");
assert(!previewFields(doc, "100 proof", recognize).transcription);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const origin = "http://127.0.0.1:3002",
    errors = [];
  let sends = 0,
    mode = "tentative";
  p.setDefaultTimeout(45000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.route("**/*", async (r) => {
    const req = r.request();
    if (new URL(req.url()).origin !== origin) return r.abort();
    if (!req.url().endsWith("/gemma-review")) return r.continue();
    if (req.method() === "GET")
      return r.fulfill({ json: { ready: true, expires: Date.now() + 600000 } });
    sends++;
    const body = req.postDataJSON();
    assert(body.consent && body.png.startsWith("data:image/png;base64,"));
    if (mode === "tentative") {
      // A cold device scan must not delay vision. Each view is sent once.
      assert.equal(body.additional.length, 2);
      assert.equal(new Set([body.png, ...body.additional]).size, 3);
      assert(
        body.additional.every((s) => s.startsWith("data:image/png;base64,")),
      );
      assert.equal(typeof body.text, "string");
    }
    return r.fulfill({
      json:
        mode === "tentative"
          ? review
          : {
              details: {
                name: "Test Reserve",
                brand: "Test",
                category: "Bourbon",
              },
            },
    });
  });
  await p.goto(origin);
  const act = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const choose = async (text, i) => {
    const bytes = await p.evaluate(
      ([text, i]) => {
        const c = document.createElement("canvas");
        c.width = 1600;
        c.height = 900;
        const g = c.getContext("2d");
        g.fillStyle = ["#fff", "#fdf5ca", "#f1f9ff"][i];
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "#121212";
        g.font = "bold 130px sans-serif";
        g.fillText(text, 90, 460);
        return c.toDataURL().split(",")[1];
      },
      [text, i],
    );
    await p.locator(i === 1 ? "#camera" : "#photo").setInputFiles({
      name: "fixture.png",
      mimeType: "image/png",
      buffer: Buffer.from(bytes, "base64"),
    });
    await p.locator("#preview img").nth(i).waitFor();
  };
  await act("Add bottle");
  await choose("ELMER T. LEE", 0);
  await choose("750 mL", 1);
  await choose("90 PROOF", 2);
  assert.equal(sends, 0);
  await p.getByText("Send 3 views to Cloudflare").click();
  await p.locator('[data-fact="category"]').waitFor();
  assert.equal(await p.inputValue('[data-fact="category"]'), "Bourbon");
  await p.locator('[data-fact="size"]').fill("700");
  await p.getByText("I verified these details").click();
  assert.equal(await p.inputValue("[name=size]"), "700");
  await act("mainPhoto");
  await p.locator("#editor [type=submit]").click();
  const card = p.locator("article").filter({ hasText: "Elmer" });
  await card.waitFor();
  assert.match(await card.locator("small").first().innerText(), /bourbon/i);
  await card.locator("button").first().click();
  await act("viewPhoto:2");
  await p
    .locator('[data-act="viewPhoto:2"][aria-pressed="true"]')
    .waitFor({ timeout: 5000 });
  assert.equal(
    await p.locator("#gallery .fullPhoto").getAttribute("alt"),
    "Back",
  );
  await act("close");
  await act("Settings");
  const download = async (a) => {
    const saved = p.waitForEvent("download");
    await act(a);
    return readFileSync(await (await saved).path());
  };
  const original = await download("backup");
  const records = JSON.parse(original),
    x = records.find((x) => x.brand === "Elmer T. Lee");
  assert(validInventory(records));
  assert.equal(x.photoRole, "Close-up");
  assert.equal(x.extraPhotos.length, 2);
  assert(
    !validInventory([
      {
        ...x,
        extraPhotos: [
          { ...x.extraPhotos[0], photo: "https://invalid.example" },
        ],
      },
    ]),
  );
  assert(!project([x], { photo: true })[0].extraPhotos);
  const excel = await download("excel");
  const restore = async (name, buffer) => {
    await p
      .locator("#restore")
      .setInputFiles({ name, buffer, mimeType: "application/octet-stream" });
    await p.waitForFunction(() => !document.querySelector("main[aria-busy]"));
    await p.getByText("Private backup", { exact: true }).waitFor();
  };
  await restore("export.xlsx", excel);
  const appended = JSON.parse(await download("backup"));
  assert.equal(appended.length, 4);
  const copy = appended.at(-1);
  assert.deepEqual(copy.extraPhotos, x.extraPhotos);
  assert.equal(copy.photo, x.photo);
  assert.equal(copy.photoRole, x.photoRole);
  await restore("backup.json", original);
  assert.deepEqual(JSON.parse(await download("backup")), records);
  await act("Collection");
  await card.locator("button").first().click();
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  await act("removePhoto");
  assert.equal(await p.locator("#preview img").count(), 2);
  await choose("OTHER ANGLE", 2);
  await p.locator("#editor [type=submit]").click();
  await card.waitFor();
  await act("Add bottle");
  mode = "checked";
  await choose("RESERVE", 0);
  await p.getByText("Send this crop to Cloudflare").click();
  await p.getByText("Save & scan next").click();
  await p.waitForFunction(
    () =>
      document.querySelector("#batch")?.checked &&
      !document.querySelector("#preview img"),
  );
  assert.equal(sends, 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS multi-view, merged OCR, review, gallery edits, scan next, XLSX and JSON, guest privacy",
    JSON.stringify(x).length,
  );
} finally {
  await browser.close();
}
