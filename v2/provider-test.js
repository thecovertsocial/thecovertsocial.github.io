import { waitForServer } from "./test-server.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import bwip from "bwip-js";
import { parseMichigan, validCode, suggestions } from "./catalog.js";
import { reference } from "./reference.js";
import {
  equivalentCodes,
  volume,
  localPrice,
  parseProduct,
  observations,
  priceURL,
} from "./providers.js";

const cases = readFileSync("COVERAGE.md", "utf8")
  .split("\n")
  .map((row) => row.split("|").map((c) => c.trim()))
  .filter((row) => /^\d{12}$/.test(row[2]));
assert.equal(cases.length, 40);
assert.equal(new Set(cases.map((c) => c[2])).size, 40);
assert.equal(reference.length, 36);
assert.equal(reference.filter((r) => r.proof).length, 35);
assert.equal(validCode("00000000"), false);
assert.deepEqual(equivalentCodes("00080244009236"), [
  "0080244009236",
  "080244009236",
]);
assert.equal(volume("0,75 L"), "750");
assert.equal(volume("70 cl"), "700");
assert.equal(volume("6 x 750 ml"), "");
const code = cases[0][2],
  barcode = "0" + code;
assert.equal(localPrice(barcode, "700"), null);
assert.equal(localPrice(barcode, "750").kind, "Historical shelf price");
assert.throws(() =>
  parseProduct(
    { product: { code, quantity: "1 L", product_name: "Wrong size" } },
    barcode,
  ),
);
assert.throws(() =>
  parseProduct(
    { product: { code: cases[1][2], product_name: "Wrong code" } },
    barcode,
  ),
);
assert.equal(
  parseProduct(
    {
      product: {
        code,
        product_name: "Sample",
        nutriments: { alcohol_100g: 45 },
      },
    },
    code,
  ).abv,
  "",
);
assert.equal(
  new URL(priceURL(code)).searchParams.get("product_code__in"),
  barcode + "," + code,
);
const good = {
  id: 1,
  type: "PRODUCT",
  product_code: barcode,
  price: "20.000",
  currency: "USD",
  price_per: "UNIT",
  price_is_discounted: false,
  proof: { type: "PRICE_TAG" },
  date: "2025-01-10",
};
const rejected = [
  { duplicate_of: 3 },
  { product_code: cases[1][2] },
  { currency: "CAD" },
  { type: "CATEGORY" },
  { price_per: "LITER" },
  { price: null },
  { price: "19.999" },
  { price_is_discounted: true },
  { date: "2025-02-29" },
  { date: "2999-01-01" },
  { proof: null },
  { price: "-10.99" },
];
assert.deepEqual(
  observations(
    { items: rejected.map((a, i) => ({ ...good, ...a, id: i + 1 })) },
    code,
  ),
  [],
);
const prices = {
  items: [good, good, { ...good, id: 2, proof: { type: "RECEIPT" } }],
};
assert.deepEqual(
  observations(prices, code).map((a) => a.kind),
  ["Retail ask", "Reported receipt"],
);
console.log("PASS exact GTIN, volume, ABV units, dated prices and exclusions");

// The Michigan fixture uses a synthetic name, code and amount.
const bookLine =
  "00001" +
  "Fixture".padEnd(32) +
  " ".repeat(53) +
  "STRAIGHT BOURBON".padEnd(20) +
  "090.0 750 ML012" +
  " ".repeat(22) +
  "00000020.00" +
  "01234567890128" +
  "0".repeat(14) +
  "01012025";
const [imported] = parseMichigan(bookLine);
assert.equal(imported.abv, "45");
assert.equal(imported.shelf.amount, 20);
assert.equal(imported.barcode, "1234567890128");
assert.throws(() => parseMichigan(bookLine + "\n" + bookLine));
assert.throws(() => parseMichigan(bookLine.slice(1)));
assert.throws(() => parseMichigan(bookLine.slice(0, -8) + "12312999"));
assert.throws(() =>
  parseMichigan(bookLine.replace("01234567890128", "01234567890120")),
);
const dir = mkdtempSync(tmpdir() + "/cs-catalog-");
const url = "http://127.0.0.1:4195/";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    ORIGIN: "",
    PORT: 4195,
    HOST: "127.0.0.1",
    DB_FILE: dir + "/synthetic.sqlite",
  },
  stdio: "inherit",
});
let browser;
try {
  await waitForServer(server, url);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const p = await ctx.newPage(),
    errors = [],
    external = [];
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => errors.push(e.message));
  await ctx.route("https://**/*", async (route) => {
    const r = route.request(),
      u = new URL(r.url()),
      h = await r.allHeaders();
    external.push(u.hostname);
    assert(!h.cookie && !h.authorization && !h.referer);
    const headers = { "access-control-allow-origin": "*" };
    if (u.hostname === "world.openfoodfacts.org") {
      assert.equal(u.pathname, "/api/v2/product/" + barcode + ".json");
      return route.fulfill({
        headers,
        json: {
          status: 1,
          product: {
            code: barcode,
            product_name: "Test listing",
            brands: "Fixture",
            quantity: "75 cl",
            categories: "Bourbon",
            nutriments: { alcohol_unit: "% vol", alcohol_value: 45 },
            image_front_url:
              "https://images.openfoodfacts.org/images/products/" +
              barcode +
              "/front_en.2.400.png",
          },
        },
      });
    }
    if (u.hostname === "images.openfoodfacts.org")
      return route.fulfill({
        headers,
        contentType: "image/png",
        body: readFileSync("public/icon.png"),
      });
    if (u.hostname === "prices.openfoodfacts.org") {
      assert.equal(u.href, priceURL(code));
      return route.fulfill({ headers, json: prices });
    }
    errors.push("Unexpected outbound request");
    return route.abort();
  });
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const field = (k) => p.locator('[name="' + k + '"]');
  const fit = async () =>
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector("dialog").scrollWidth <=
            document.querySelector("dialog").clientWidth + 1,
      ),
    );
  await p.goto(url);
  await click("register");
  await field("email").fill("test@example.test");
  await field("password").fill("abcdef");
  await p.locator("#register button[type=submit]").click();
  await click("Settings");
  await p.locator("#catalog").setInputFiles({
    name: "webprbk.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(bookLine),
  });
  await p.locator('[data-act="forgetCatalog"]').waitFor();
  await click("Collection");
  await click("Add bottle");
  await field("barcode").fill(imported.barcode);
  await click("pick:0");
  assert.equal(await field("name").inputValue(), "Fixture");
  assert.equal(await field("brand").inputValue(), "");
  await p.getByText("Purchase & valuation").click();
  await click("usePrice:0");
  assert.equal(await field("amount").inputValue(), "20");
  assert.equal(await field("value").inputValue(), "");
  await click("close");
  await click("Add bottle");
  let found = 0,
    replacements = 0;
  // The first scan adds a photo. Later scans must explicitly approve
  // replacing the previous synthetic fixture in this same open editor.
  const replacePhoto = async (dialog) => {
    assert.equal(dialog.message(), "Replace this bottle’s photo?");
    replacements++;
    await dialog.accept();
  };
  p.on("dialog", replacePhoto);
  for (const [, name, upc, , other] of cases) {
    const local = suggestions(reference, "0" + upc);
    assert(validCode(upc));
    assert.equal(local.length, other === "—" ? 0 : 1, name);
    const png = await bwip.toBuffer({
      bcid: "upca",
      text: upc,
      scale: 4,
      height: 25,
      padding: 20,
      backgroundcolor: "FFFFFF",
    });
    await p.locator("#photo").setInputFiles({
      name: upc + ".png",
      mimeType: "image/png",
      buffer: png,
    });
    await p.waitForFunction(
      (upc) =>
        document.querySelector("[name=barcode]").value.padStart(14, "0") ===
        upc.padStart(14, "0"),
      upc,
    );
    if (local.length) {
      assert.equal(local[0].name, name);
      assert.equal(local[0].size, "750");
      assert((await p.locator("#matches").innerText()).includes(name), name);
      found++;
    } else assert.equal(await p.locator("#matches button").count(), 0);
  }
  p.off("dialog", replacePhoto);
  assert.equal(replacements, cases.length - 1);
  assert.equal(found, 36);
  assert.equal(external.length, 0);
  console.log(
    "PASS 40/40 generated UPC images decoded, 36 checked matches and 4 manual fallbacks without network",
  );
  await click("close");
  await click("Add bottle");
  await field("barcode").fill(code);
  await click("pick:0");
  assert.equal(await field("name").inputValue(), cases[0][1]);
  assert.equal(await field("abv").inputValue(), "45");
  await click("lookup");
  await p.locator('[data-act="usePhoto:1"]').waitFor();
  await fit();
  await p.screenshot({ path: dir + "/suggestions.png" });
  await click("usePhoto:1");
  await p.locator("#preview img").waitFor();
  assert.match(await field("source").inputValue(), /CC BY-SA 3.0/);
  await click("rotatePhoto");
  await p.waitForFunction(() =>
    document.querySelector("#preview img")?.src.startsWith("data:image/jpeg;"),
  );
  await fit();
  assert.equal(await field("name").inputValue(), cases[0][1]);
  await p.getByText("Purchase & valuation").click();
  await click("prices");
  await p.locator('[data-act="usePrice:2"]').waitFor();
  await p.locator("#quotes").scrollIntoViewIfNeeded();
  await fit();
  await p.screenshot({ path: dir + "/prices.png" });
  await click("usePrice:1");
  assert.equal(await field("kind").inputValue(), "Retail ask");
  assert.equal(await field("value").inputValue(), "");
  assert.equal(await field("price").inputValue(), "");
  await p.locator("#editor button[type=submit]").click();
  await click("view:0");
  await p.locator(".quote").waitFor();
  assert.match(await p.locator(".quote").innerText(), /Open Prices/);
  assert.deepEqual(external, [
    "world.openfoodfacts.org",
    "images.openfoodfacts.org",
    "prices.openfoodfacts.org",
  ]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS simulated provider responses, photo attribution, opt-in quote and manual valuation separation",
    dir,
  );
} finally {
  await browser?.close();
  server.kill();
}
