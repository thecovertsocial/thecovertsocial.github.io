import { waitForServer } from "./test-server.js";
// Uses an empty isolated server. Generated records and amounts exist only in this test.
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import bwip from "bwip-js";
import assert from "node:assert/strict";
import { checkLayout } from "./visual.js";
const dir = mkdtempSync(tmpdir() + "/covert-gallery-");
const url = "http://127.0.0.1:4194/";
console.log("Screenshots", dir);
const code = "1234567890128";
const image = await bwip.toBuffer({
  bcid: "ean13",
  text: code,
  scale: 4,
  height: 28,
  padding: 20,
  backgroundcolor: "FFFFFF",
});
// A monochrome Y4M camera stream without a system video encoder.
const png = PNG.sync.read(image);
const pixels = 640 * 480;
const frame = Buffer.alloc((pixels * 3) / 2, 128);
frame.fill(235, 0, pixels);
const scale = Math.min(600 / png.width, 360 / png.height);
const w = Math.floor(scale * png.width),
  h = Math.floor(scale * png.height);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const dark =
      png.data[
        4 * (Math.floor(y / scale) * png.width + Math.floor(x / scale))
      ] < 128;
    frame[
      (y + Math.floor((480 - h) / 2)) * 640 + x + Math.floor((640 - w) / 2)
    ] = dark ? 16 : 235;
  }
writeFileSync(
  dir + "/video.y4m",
  Buffer.concat([
    Buffer.from("YUV4MPEG2 W640 H480 F25:1 Ip A1:1 C420jpeg\n"),
    ...Array.from({ length: 25 }, () => [Buffer.from("FRAME\n"), frame]).flat(),
  ]),
);
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: 4194,
    ORIGIN: "",
    DB_FILE: ":memory:",
  },
  stdio: "inherit",
});
let browser;
try {
  await waitForServer(server, url);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--use-file-for-fake-video-capture=" + dir + "/video.y4m",
    ],
  });
  const mobile = { width: 390, height: 844 };
  const p = await browser.newPage({
    viewport: mobile,
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  const act = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  async function shot(name, page = p, fullPage = false) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(320);
    await checkLayout(page);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Overflow " + name,
    );
    await page.screenshot({
      path: dir + "/" + name + ".png",
      fullPage,
      style:
        "#toast{visibility:hidden}" +
        (fullPage
          ? "@media(max-width:960px){nav{position:absolute!important;top:calc(100% - 85px);bottom:auto!important}main{position:relative}}"
          : ""),
    });
  }
  const audit = async (name) => {
    if (!(await p.evaluate(() => !!window.axe)))
      await p.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa"],
        })
      ).violations.map((x) => [
        x.id,
        x.nodes[0].target,
        x.nodes[0].failureSummary,
      ]),
    );
    console.log("axe", name, issues);
    assert.deepEqual(issues, []);
  };
  const send = async (path, data = {}) => {
    const r = await p.request.post(url + path, {
      headers: { "x-vault": "2" },
      data,
    });
    assert(r.ok());
    return r.json();
  };
  await p.goto(url);
  await p.waitForSelector("#login");
  await shot("01-sign-in");
  await act("register");
  await shot("02-register");
  await act("login");
  await act("reset");
  await shot("03-recovery");
  await send("register", {
    email: "sample@example.test",
    password: crypto.randomUUID(),
  });
  await p.reload();
  await p.waitForSelector(".empty");
  await shot("04-empty");
  const rows = [
    ["North Orchard", "Irish whiskey", 85, 1],
    ["High Meadow", "Bourbon", 78, 1, "Wishlist"],
    ["Cypress & Lime", "Gin", 36, 1, "Opened"],
    ["Old Lantern", "Rum", 64, 2],
    ["Harbor House", "Scotch", 105, 1],
    ["Ember Reserve", "Bourbon", 72, 3, "Opened"],
  ].map(([name, category, value, qty, status = "Unopened"], i) => ({
    id: "test-" + i,
    name,
    brand: "Sample " + String.fromCharCode(65 + i),
    category,
    value,
    price: value - 12,
    qty,
    status,
    barcode: i === 5 ? code : "",
    favorite: i === 5,
    rating: i === 5 ? "4" : "",
    notes: "Private test note",
    history: [
      {
        amount: value - 5,
        kind: "Personal estimate",
        source: "Synthetic example",
        date: "2026-02-01",
      },
      {
        amount: value,
        kind: "Personal estimate",
        source: "Synthetic example",
        date: "2026-04-01",
      },
    ],
  }));
  await send("save", { rev: 0, rows });
  await act("refresh");
  await p.waitForSelector("article");
  await shot("05-collection");
  await act("view:5");
  await shot("06-detail");
  await audit("detail");
  await act("edit:5");
  await shot("07-editor");
  await audit("editor");
  await act("close");
  await act("filter");
  await shot("08-filter");
  await act("close");
  await act("Wishlist");
  await shot("09-wishlist");
  await act("Insights");
  await shot("10-insights", p, true);
  await audit("insights");
  await act("Settings");
  await shot("11-settings", p, true);
  await p.locator("[name=mode]").selectOption({ label: "Dark" });
  await act("Collection");
  await shot("12-dark");
  await act("scan");
  await p.waitForFunction(
    () => document.querySelector("[name=barcode]")?.value === "1234567890128",
  );
  await p.waitForSelector('[data-act="pick:0"]');
  await shot("13-scan");
  assert.equal((await send("load")).rows.length, rows.length);
  await act("pick:0");
  assert.equal(await p.locator("[name=name]").inputValue(), "Ember Reserve");
  await p.locator("#batch").check();
  p.once("dialog", (d) => d.accept());
  await p.locator("#editor button[type=submit]").click();
  await p.waitForFunction(
    () =>
      document.querySelector("[name=barcode]")?.value === "1234567890128" &&
      document.querySelector("[name=name]")?.value === "",
  );
  assert.equal((await send("load")).rows.length, rows.length + 1);
  await act("close");
  await send("save", { rev: 2, rows });
  await act("refresh");
  console.log("PASS fake camera stream, manual confirmation and next scan");
  const { code: link } = await send("link", { kind: "guest", options: {} });
  const guest = await browser.newPage({ viewport: mobile });
  await guest.goto(url + "#guest=" + link);
  await guest.waitForSelector("article");
  await shot("14-guest", guest);
  assert.doesNotMatch(
    await guest.locator("body").innerText(),
    /Private test note|\$/,
  );
  await guest.close();
  await act("Settings");
  await p.locator("[name=mode]").selectOption({ label: "Light" });
  await act("Collection");
  await p.setViewportSize({ width: 768, height: 1024 });
  await shot("15-tablet");
  await p.setViewportSize({ width: 1370, height: 960 });
  await shot("16-desktop");
  await act("Insights");
  await shot("17-analytics");
  await act("Settings");
  await shot("18-sharing", p, true);
  await act("Collection");
  await act("view:5");
  await act("toggle:5");
  await act("view:4");
  await act("toggle:4");
  await act("Insights");
  await act("compare");
  await shot("19-compare");
  await act("close");
  await act("blind");
  await shot("20-blind");
  assert.deepEqual(errors, []);
  console.log("PASS twenty screen captures, layout and accessibility checks");
} finally {
  await browser?.close();
  server.kill();
}
