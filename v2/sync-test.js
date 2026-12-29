import { waitForServer } from "./test-server.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { reconcile } from "./merge.js";
import { parseCatalog, suggestions, validCode } from "./catalog.js";
import { lookup } from "./providers.js";
import { labelHints } from "./recognize.js";

const remote = { id: "x", name: "Cloud" },
  before = { ...remote, name: "Old" };
assert.deepEqual(reconcile([before], [before], []).rows, []);
assert.equal(reconcile([before], [], [remote]).conflicts.length, 1);
assert.deepEqual(
  reconcile([before], [], [remote], new Map([["x", "local"]])).rows,
  [],
);
assert.equal(validCode("1234567890128"), true);
assert.equal(validCode("1234567890123"), false);
assert.deepEqual(labelHints("12 years old 45% ABV 90 proof 70 cl"), {
  age: "12",
  proof: "90",
  abv: "45",
  size: "700",
});
assert.equal(
  suggestions([{ name: "Test", barcode: "0123456789012" }], "123456789012")[0]
    .name,
  "Test",
);
const csv = await parseCatalog(
  new File(
    [
      "Whisky Name,Price,Reviewer Username\nFixture,20,private\nFixture,35,secret",
    ],
    "fixture.csv",
  ),
);
assert.deepEqual(csv, [
  { name: "Fixture", source: "Local whisky name index · unverified" },
]);
const appFetch = global.fetch;
let calls = 0;
global.fetch = async () => {
  calls++;
  return Response.json({
    product: {
      code: "1234567890128",
      product_name: "Fixture",
      brands: "Test only",
      categories: "Irish whiskey",
      quantity: "700 ml",
      nutriments: { alcohol_100g: 40 },
    },
  });
};
try {
  const item = await lookup("1234567890128");
  assert.equal(item.category, "Irish whiskey");
  assert.equal(item.size, "700");
  assert.equal(item.abv, ""); // A nutrient per 100 g cannot establish ABV.
  await lookup(item.barcode);
  assert.equal(calls, 1);
} finally {
  global.fetch = appFetch;
}

const dir = mkdtempSync(tmpdir() + "/sync-test-");
console.log("Test captures", dir);
const url = "http://127.0.0.1:4191/";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: 4191,
    HOST: "127.0.0.1",
    ORIGIN: "",
    DB_FILE: dir + "/preview.sqlite",
  },
  stdio: "inherit",
});
const email = "synthetic@example.test",
  password = crypto.randomUUID();
const settled = (p) =>
  p.locator("main[aria-busy=true]").waitFor({ state: "detached" });
const act = async (p, a) => {
  await settled(p);
  await p
    .locator('[data-act="' + a + '"]')
    .first()
    .click();
  await settled(p);
};
const fill = (p, name, value) =>
  p
    .locator('[name="' + name + '"]')
    .first()
    .fill(value);
async function wait(p, s) {
  try {
    await p.locator(s).first().waitFor();
  } catch (e) {
    const flags = await p.evaluate(() => ({
      online: navigator.onLine,
      hidden: document.hidden,
      editor: !!document.querySelector("#editor"),
      conflict: !!document.querySelector(".choices"),
      pending: !!document.querySelector(".syncState"),
      busy: !!document.querySelector("main[aria-busy]"),
      count: document.querySelectorAll("article").length,
    }));
    console.error("::error::Expected " + s + " " + JSON.stringify(flags));
    throw e;
  }
}
const errors = [];
async function signin(p, reg) {
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(url);
  if (reg) await act(p, "register");
  await fill(p, "email", email);
  await fill(p, "password", password);
  await p.locator("button[type=submit]").click();
  await wait(p, "nav");
  await settled(p);
}
async function add(p, name) {
  await act(p, "Add bottle");
  await fill(p, "name", name);
  await fill(p, "brand", "Fixture");
  await p.locator("#editor button[type=submit]").click();
  await p.locator("dialog").waitFor({ state: "hidden" });
  await settled(p);
}
async function snapshot(p) {
  const response = await p.request.post(url + "load", {
    headers: { "X-Vault": "2" },
    data: {},
  });
  return (await response.json()).rows;
}
const offline = async (p) => {
  await settled(p);
  await p.bringToFront();
  await p.context().setOffline(true);
  await p.reload();
  await wait(p, ".syncState");
};
const online = async (p) => {
  await settled(p);
  await p.bringToFront();
  await p.context().setOffline(false);
  await p.waitForFunction(() => navigator.onLine);
};
let browser;
try {
  await waitForServer(server, url);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const a = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const b = await browser.newPage();
  await signin(a, true);
  await add(a, "Test Reserve");
  await act(a, "Settings");
  await act(a, "trust");
  await wait(a, '[aria-label="Remove offline copy"]');
  await a.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await signin(b, false);
  await offline(a);
  await act(a, "Add bottle");
  const png = await a.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 920;
    c.height = 280;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, 920, 280);
    g.fillStyle = "black";
    g.font = "bold 76px sans-serif";
    g.fillText("TEST RESERVE", 35, 110);
    g.fillText("90 PROOF", 35, 220);
    return c.toDataURL().split(",")[1];
  });
  await a.locator("#photo").setInputFiles({
    name: "label.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await a.locator('[data-act="pick:0"]').waitFor({ timeout: 35000 });
  assert.match(await a.locator("#matches").innerText(), /Test Reserve/);
  for (const id of ["camera", "photo"]) {
    const before = await a.locator("#preview img").count();
    await a
      .locator("#" + id)
      .setInputFiles({
        name: "label.png",
        mimeType: "image/png",
        buffer: Buffer.from(png, "base64"),
      });
    await a.locator("#preview img").nth(before).waitFor();
  }
  await act(a, "mainPhoto");
  await fill(a, "name", "Offline addition");
  await fill(a, "brand", "Fixture");
  await a.locator("#editor button[type=submit]").click();
  await a.locator("dialog").waitFor({ state: "hidden" });
  await settled(a);
  await a.reload();
  await wait(a, "article:nth-child(2)");
  await act(b, "fav:0");
  await wait(b, ".liked");
  await online(a);
  await a.locator(".syncState").waitFor({ state: "detached" });
  const merged = await snapshot(b);
  assert.equal(merged.length, 2);
  assert(merged[0].favorite);
  const bottle = merged.find((r) => r.name === "Offline addition");
  assert.equal(bottle.photoRole, "Close-up");
  assert.deepEqual(
    bottle.extraPhotos.map((p) => p.role),
    ["Front", "Back"],
  );
  assert(
    bottle.photo && bottle.extraPhotos.every((p) => p.photo === bottle.photo),
  );
  console.log("PASS on-device offline OCR, queue reload and two-device merge");
  await act(b, "refresh");
  await wait(b, "article:nth-child(2)");
  await offline(a);
  await act(a, "view:0");
  await act(a, "increase:0");
  await act(b, "view:0");
  await act(b, "delete:0");
  await b.locator("dialog").waitFor({ state: "hidden" });
  await online(a);
  await wait(a, "[data-act=cloudChoice]");
  await a.waitForTimeout(350);
  await a.screenshot({ path: dir + "/conflict.png" });
  await act(a, "cloudChoice");
  await a.locator(".syncState").waitFor({ state: "detached" });
  assert.equal((await snapshot(b)).length, 1);
  await offline(a);
  await act(a, "view:0");
  await act(a, "delete:0");
  await wait(a, ".empty");
  await online(a);
  await a.locator(".syncState").waitFor({ state: "detached" });
  assert.equal((await snapshot(b)).length, 0);
  console.log(
    "PASS edit/delete review, no resurrection and offline deletion sync",
  );
  await act(a, "Settings");
  await act(a, "recovery");
  await fill(a, "password", password);
  await a.locator("#recovery button[type=submit]").click();
  const code = await a.locator("dialog textarea").inputValue();
  await act(a, "close");
  await act(a, "logout");
  await wait(a, "#login");
  await act(a, "reset");
  await fill(a, "email", email);
  await fill(a, "code", code);
  await fill(a, "password", "123456");
  await a.locator("#reset button[type=submit]").click();
  await wait(a, ".empty");
  assert.equal(
    (
      await b.request.post(url + "load", {
        headers: { "X-Vault": "2" },
        data: {},
      })
    ).status(),
    401,
  );
  assert.equal(
    (
      await b.request.post(url + "reset", {
        headers: { "X-Vault": "2" },
        data: { email, password, code },
      })
    ).status(),
    403,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS self-service recovery, session invalidation and replay denial",
  );
} catch (e) {
  for (const ctx of browser?.contexts() || [])
    for (const p of ctx.pages())
      console.error(
        (await p.locator("body").innerText())
          .slice(-280)
          .replace(/[a-f0-9]{40,}/g, "[redacted]"),
      );
  console.log(errors);
  throw e;
} finally {
  await browser?.close();
  server.kill();
}
