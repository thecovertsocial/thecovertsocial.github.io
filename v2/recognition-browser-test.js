// Isolated collector app only. No real camera, login, provider or photo.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const act = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const field = (k) => p.locator('#editor [name="' + k + '"]');
  const val = (k) => field(k).inputValue();
  const wait = (k, v) =>
    p.waitForFunction(
      ([k, v]) =>
        document.querySelector('#editor [name="' + k + '"]')?.value === v,
      [k, v],
    );
  const problems = [];
  p.setDefaultTimeout(25000);
  p.on("pageerror", () => problems.push("script"));
  await p.context().route("**/*", (route) => {
    if (new URL(route.request().url()).hostname === "127.0.0.1")
      return route.continue();
    problems.push("network");
    return route.abort();
  });
  await p.goto("http://127.0.0.1:4293/gift/");
  await act("register");
  await p.fill("[name=email]", crypto.randomUUID() + "@example.test");
  await p.fill("[name=password]", crypto.randomUUID());
  await p.click("button[type=submit]");
  await p.locator("nav").waitFor();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await act("Add bottle");
  await field("name").fill("1792 Small Batch");
  await wait("proof", "93.7");
  assert.equal(await val("barcode"), "");
  assert.equal(await val("size"), "");
  assert.match(await val("source"), /confidence/);
  assert.match(
    await p.locator("#listing").textContent(),
    /USD .*NC retail listing/,
  );
  assert.equal(await val("value"), "");
  await p.locator("summary").filter({ hasText: "Spirit & release" }).click();
  await field("size").fill("1000");
  await p.waitForTimeout(650);
  assert.equal(await p.locator("#listing").textContent(), "");
  await field("proof").fill("100");
  await p
    .getByText(/details disagree/)
    .first()
    .waitFor();
  assert.equal(await val("proof"), "100");
  await act("close");
  await act("Add bottle");
  const photo = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 880;
    c.height = 500;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f2e8dd";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#17170e";
    ctx.textAlign = "center";
    ctx.font = "bold 60px serif";
    ctx.fillText("REDBREAST", 440, 155);
    ctx.font = "52px sans-serif";
    ctx.fillText("12 YEARS OLD", 440, 248);
    ctx.fillText("40% ABV   700 mL", 440, 320);
    return c.toDataURL("image/png").split(",")[1];
  });
  const fixture = {
    name: "synthetic-label.png",
    mimeType: "image/png",
    buffer: Buffer.from(photo, "base64"),
  };
  await p.context().setOffline(true);
  await p.locator("#camera").setInputFiles(fixture);
  const choice = p
    .locator("#label-help button")
    .filter({ hasText: "Redbreast" })
    .first();
  await choice.waitFor();
  assert.equal(await val("name"), "");
  assert.equal(await val("brand"), "");
  assert.equal(await val("size"), "");
  assert(
    await p.evaluate(
      () =>
        document.querySelector("dialog").scrollWidth <=
        document.querySelector("dialog").clientWidth + 1,
    ),
  );
  if (process.env.RECOGNITION_CAPTURE) {
    await choice.scrollIntoViewIfNeeded();
    await p.screenshot({ path: process.env.RECOGNITION_CAPTURE });
  }
  await choice.click();
  assert.equal(await val("brand"), "Redbreast");
  assert.equal(await val("abv"), "40");
  assert.equal(await val("size"), "700");
  assert.equal(await val("age"), "12");
  assert.equal(await val("barcode"), "");
  assert.match(await val("source"), /CC BY 4.0/);
  assert.equal(await val("value"), "");
  assert.equal(await val("price"), "");
  await p.context().setOffline(false);
  await p.waitForFunction(() => navigator.onLine);
  await p.locator("#editor button[type=submit]").click();
  await p.locator("article").first().waitFor();
  await p.reload();
  await p.locator("article").first().waitFor();
  await act("Add bottle");
  await p.locator("#photo").setInputFiles(fixture);
  await choice.waitFor();
  await p.getByText("Review label text", { exact: true }).click();
  await p.locator("#label-text").fill("FOUR ROSES SMALL BATCH 45% ABV 750 ML");
  await p.locator("#rematch").click();
  await p
    .locator("#label-help button")
    .filter({ hasText: "Four Roses" })
    .first()
    .waitFor();
  assert.equal(await val("brand"), "");
  await field("name").fill("Four Roses");
  await p
    .locator("#label-help button")
    .filter({ hasText: /Four Roses/ })
    .first()
    .waitFor();
  assert.equal(await val("brand"), "");
  await field("name").fill("Buffalo Trace Bourbon");
  const find = p
    .locator("#label-help button")
    .filter({ hasText: "Find a photo" });
  await find.waitFor();
  p.once("dialog", (d) => d.dismiss());
  await find.click();
  assert.equal(await val("barcode"), "");
  await field("name").fill("Eagle Rare 17 Year");
  await p.getByRole("button", { name: "Enter release year" }).click();
  assert.equal(
    await field("year").evaluate((e) => e === document.activeElement),
    true,
  );
  assert.equal(await p.locator("#matches button").count(), 0);
  await field("year").fill("2019");
  const dated = p
    .locator("#label-help button")
    .filter({ hasText: "2019 Release" });
  await dated.waitFor();
  assert.equal(await val("edition"), "");
  await dated.click();
  assert.equal(await val("edition"), "2019 Release");
  assert.equal(await val("year"), "2019");
  await act("close");
  await act("Add bottle");
  const code = "080660001203";
  await field("barcode").fill(code);
  await wait("name", "1792 Small Batch");
  await p.locator("#editor button[type=submit]").click();
  await p.getByText("1792 Small Batch", { exact: true }).first().waitFor();
  const seen = [];
  for (const host of ["world.openfoodfacts.org", "prices.openfoodfacts.org"]) {
    await p.context().route("https://" + host + "/**", (r) => {
      const u = new URL(r.request().url());
      seen.push(u);
      return r.fulfill({
        headers: { "Access-Control-Allow-Origin": "*" },
        json: host.startsWith("prices")
          ? {
              items: [
                {
                  type: "PRODUCT",
                  product_code: code,
                  price_per: "UNIT",
                  price_is_discounted: false,
                  id: 123,
                  currency: "USD",
                  price: 24.11,
                  date: "2026-01-12",
                  proof: { type: "PRICE_TAG" },
                },
              ],
            }
          : {
              status: 1,
              product: {
                code,
                product_name: "1792 Small Batch",
                brands: "1792",
                quantity: "750 ml",
              },
            },
      });
    });
  }
  await act("Settings");
  assert.equal(seen.length, 0);
  await act("checkCatalogTab");
  await p.getByRole("button", { name: "Stop background checks" }).waitFor();
  await p
    .waitForResponse(
      (r) => r.url().startsWith("https://prices.openfoodfacts.org/"),
      { timeout: 5000 },
    )
    .catch(() => {});
  for (let i = 0; i < 20 && seen.length < 2; i++) await p.waitForTimeout(100);
  assert.equal(seen.length, 2);
  assert(
    seen.every(
      (u) =>
        u.href.includes(code) &&
        !u.href.includes("1792") &&
        !u.href.includes("example.test"),
    ),
  );
  await act("Collection");
  await p.getByText("1792 Small Batch", { exact: true }).first().click();
  await p.locator("#market").getByText("USD 24.11").waitFor();
  await act("close");
  await act("Settings");
  await act("checkCatalogTab");
  await act("Collection");
  await p.getByText("1792 Small Batch", { exact: true }).first().click();
  assert.equal(await p.locator("#market").getByText("USD 24.11").count(), 0);
  console.log(
    "PASS consent-scoped, barcode-only retail refresh and opt-out with simulated responses",
  );
  assert.deepEqual(problems, []);
  console.log(
    "PASS offline camera and upload OCR, explicit confirmation, preserved size and manual edits, synced reload, priced listing, photo consent",
  );
} finally {
  await browser.close();
}
