import { waitForServer } from "./test-server.js";
import { checkLayout } from "./visual.js";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { lookup } from "./providers.js";
import bwip from "bwip-js";
import { catalogRows, quotes, suggestions } from "./catalog.js";
import { project } from "./projection.js";
const dir = mkdtempSync(tmpdir() + "/covert-"),
  env = {
    ...process.env,
    DB_FILE: dir + "/test.sqlite",
    PORT: 4189,
    HOST: "127.0.0.1",
    ORIGIN: "",
  };
console.log("Test artifacts", dir);
const url = "http://127.0.0.1:4189/";
const server = spawn(process.execPath, ["server.js"], {
  env,
  stdio: "inherit",
});
let browser;
// Record fixture phases only. CI annotations may be the only available
// diagnostics when Playwright or the browser returns no caller frame.
let phase = "server startup";
try {
  await waitForServer(server, url);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const p = await ctx.newPage(),
    errors = [];
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  const click = (s) =>
    p
      .locator('[data-act="' + s + '"]')
      .first()
      .click();
  const fill = (s, v) => p.locator('[name="' + s + '"]').fill(v);
  const wait = (s) => p.locator(s).first().waitFor();
  const submit = async () => p.locator("button[type=submit]").first().click();
  const snap = async (name) => {
    phase = "layout " + name;
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Overflow " + name,
    );
    await checkLayout(p);
    await p.screenshot({ path: dir + "/" + name + ".png" });
  };
  async function audit() {
    phase += " accessibility";
    if (!(await p.evaluate(() => !!window.axe)))
      await p.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
    const violations = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa"],
        })
      ).violations.map((v) => [
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]),
    );
    console.log("axe", violations);
    assert.deepEqual(violations, []);
  }
  const email = "owner@example.test",
    password = "aaaaaa";
  await p.goto(url);
  await wait("#login");
  await snap("welcome");
  await audit();
  await p.setViewportSize({ width: 320, height: 720 });
  await snap("compact");
  await p.setViewportSize({ width: 390, height: 844 });
  phase = "registration";
  const pw = p.locator("[name=password]");
  assert.equal(await pw.getAttribute("autocomplete"), "current-password");
  await click("reset");
  assert.equal(await pw.getAttribute("minlength"), "6");
  assert.equal(await pw.getAttribute("autocomplete"), "new-password");
  await click("login");
  await click("register");
  assert.equal(await pw.getAttribute("autocomplete"), "new-password");
  await fill("password", "aaaaa");
  assert(await pw.evaluate((el) => el.validity.tooShort));
  assert.equal(await pw.getAttribute("minlength"), "6");
  await fill("email", email);
  await fill("password", password);
  await submit();
  await wait(".empty");
  await snap("empty");
  phase = "catalog import";
  await click("Settings");
  const product = {
    brand: "Synthetic",
    name: "Test Reserve",
    category: "Bourbon",
    source: "Test fixture",
    notes: "never copy",
  };
  assert.equal(catalogRows([product, product]).length, 1);
  assert.equal(catalogRows([product])[0].notes, undefined);
  await p.locator("#catalog").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([product])),
  });
  await wait("[data-act=forgetCatalog]");
  phase = "catalog selection and save";
  await click("Collection");
  await click("Add bottle");
  await fill("name", "Reserve");
  await click("pick:0");
  assert.equal(await p.locator("[name=name]").inputValue(), "Test Reserve");
  assert.equal(await p.locator("[name=brand]").inputValue(), "Synthetic");
  await fill("name", "Test Reserve");
  await fill("brand", "Synthetic");
  await fill("category", "Bourbon");
  await p.getByText("Purchase & valuation").click();
  await fill("price", "20");
  await fill("value", "35");
  await p.getByText("Organization & notes").click();
  await fill("notes", "PRIVATE_TEST");
  await submit();
  await wait("article");
  await click("fav:0");
  await wait(".liked");
  phase = "barcode image";
  await click("Add bottle");
  const barcode = await bwip.toBuffer({
    bcid: "ean13",
    text: "123456789012",
    scale: 4,
    height: 24,
    padding: 18,
    backgroundcolor: "FFFFFF",
  });
  await p.locator("#photo").setInputFiles({
    name: "code.png",
    mimeType: "image/png",
    buffer: barcode,
  });
  await wait("#preview img");
  assert.equal(await p.locator("[name=barcode]").inputValue(), "1234567890128");
  await fill("name", "Test Rye");
  await fill("brand", "Synthetic");
  await fill("category", "Rye");
  await submit();
  await wait("article:nth-child(2)");
  await snap("mobile");
  await audit();
  await p.setViewportSize({ width: 768, height: 1024 });
  await snap("tablet");
  await p.setViewportSize({ width: 1280, height: 840 });
  await snap("desktop");
  await click("view:0");
  await snap("detail");
  phase = "quantity and insights";
  await click("edit:0");
  await fill("qty", "2");
  await submit();
  await wait("article");
  await click("Insights");
  await wait(".panels");
  assert.match(await p.innerText("body"), /\$70.00/);
  phase = "guest link";
  await click("Settings");
  await p.locator("#guest button[type=submit]").click();
  await wait("img.qr");
  assert.match(
    await p.locator("dialog textarea").inputValue(),
    /#guest=[a-f0-9]{48}$/,
  );
  await click("close");
  await p.locator('[data-act^="revoke:"]').first().click();
  await p.locator('[data-act^="revoke:"]').waitFor({ state: "detached" });
  await p.locator("[name=mode]").selectOption({ label: "Dark" });
  await snap("settings");
  await audit();
  await click("Collection");
  await click("layout");
  await snap("list");
  phase = "filter and restock";
  await p.locator("#search").fill("Bourbon");
  assert.equal(await p.locator("article").count(), 1);
  await click("tab:Favorites");
  await click("view:0");
  await click("decrease:0");
  await wait("article");
  await click("view:0");
  await click("decrease:0");
  await wait('[data-act="tab:Finished"]');
  await click("tab:Finished");
  await wait("article");
  await click("view:0");
  await click("increase:0");
  await click("tab:In stock");
  await wait("article");
  await click("Settings");
  await click("trust");
  phase = "backup downloads";
  await wait('[aria-label="Remove offline copy"]');
  const download = async (a) => {
    const done = p.waitForEvent("download");
    await click(a);
    return (await done).path();
  };
  const json = await download("backup"),
    xlsx = await download("excel");
  const records = JSON.parse(readFileSync(json));
  assert.equal(records.length, 2);
  assert(records[0].favorite);
  p.on("dialog", (d) => d.accept());
  phase = "spreadsheet restore";
  const saved = p.waitForResponse((r) => r.url() === url + "save");
  await p.locator("#restore").setInputFiles({
    name: "book.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: readFileSync(xlsx),
  });
  assert.equal((await saved).status(), 200);
  await click("Collection");
  await wait("article:nth-child(4)");
  phase = "JSON restore";
  await click("Settings");
  const restored = p.waitForResponse((r) => r.url() === url + "save");
  await p.locator("#restore").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: readFileSync(json),
  });
  assert.equal((await restored).status(), 200);
  await wait("[data-act=trust]");
  await click("Collection");
  assert.equal(await p.locator("article").count(), 2);
  phase = "offline reload";
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await ctx.setOffline(true);
  await p.reload();
  await wait("article");
  assert.match(await p.innerText("body"), /Offline/);
  await ctx.setOffline(false);
  phase = "online recovery";
  await p.reload();
  await wait("article");
  console.log(
    "PASS mobile, desktop, barcode image, CRUD, totals, Excel, JSON and offline reload",
  );
  function client() {
    let cookie = "";
    return async (path, data = {}, status = 200) => {
      phase = "loopback " + path;
      const r = await fetch(url + path, {
        method: "POST",
        headers: { cookie, "content-type": "application/json", "x-vault": "2" },
        body: JSON.stringify(data),
      });
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      const body = await r.json();
      assert.equal(r.status, status, path + " " + body.error);
      return body;
    };
  }
  const owner = client(),
    manager = client(),
    stranger = client(),
    anon = client();
  await anon("load", {}, 401);
  await owner("login", { email, password });
  if (process.env.TEST_OCR) {
    const photo = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 800;
      c.height = 160;
      const g = c.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, 800, 160);
      g.fillStyle = "black";
      g.font = "bold 76px sans-serif";
      g.fillText("TEST RESERVE", 35, 108);
      return c.toDataURL("image/jpeg");
    });
    assert.match((await owner("ocr", { photo })).text, /RESERVE/i);
    console.log("PASS Tesseract synthetic label");
  }
  await manager("register", { email: "manager@example.test", password });
  await stranger("register", { email: "other@example.test", password });
  const data = await owner("load");
  assert.equal(
    (await owner("load", { knownRevision: data.rev })).rows,
    undefined,
  );
  const personal = await owner("link", {
    kind: "guest",
    options: { qty: true, notes: true, custom: true },
  });
  const allowed = (await anon("guest", personal)).rows[0];
  assert.equal(allowed.notes, "PRIVATE_TEST");
  assert.equal(allowed.qty, "1");
  assert.equal(allowed.price, undefined);
  assert.equal(allowed.history, undefined);
  assert.equal(allowed.id, undefined);
  assert.equal(allowed.custom, undefined);
  assert.equal(
    project([
      { name: "hidden", status: "Wishlist" },
      { name: "hidden", status: "Finished" },
    ]).length,
    0,
  );
  assert.deepEqual(data.rows, records);
  const legacy = [
    {
      id: "legacy",
      brand: "Synthetic",
      name: "Legacy",
      status: "Unopened",
      qty: "1",
      photo: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      other: "retain",
    },
  ];
  await stranger("save", { rev: 0, rows: legacy });
  assert.deepEqual((await stranger("load")).rows, legacy);
  await stranger("save", { rev: 1, rows: [{ ...legacy[0], qty: -1 }] }, 400);
  await stranger("save", { actor: email, rev: 1, rows: [] }, 401);
  await stranger("load", { owner: email }, 403);
  await stranger("save", { owner: email, rev: data.rev, rows: [] }, 403);
  await owner("save", { rev: data.rev, rows: [records[0], records[0]] }, 400);
  const invite = await owner("link", { kind: "invite" });
  await manager("join", invite);
  await stranger("join", invite, 403);
  await manager("link", { kind: "guest", owner: email }, 403);
  const link = await owner("link", { kind: "guest" });
  const g = await anon("guest", link);
  assert.deepEqual(g.rows, project(records, {}));
  assert(!JSON.stringify(g).includes("PRIVATE_TEST"));
  const gp = await browser.newPage();
  phase = "guest view";
  await gp.goto(url + "#guest=" + link.code);
  await gp.waitForSelector("article", { timeout: 4000 });
  assert.equal(await gp.locator("nav").count(), 0);
  await gp.close();
  await manager("save", { owner: email, rev: data.rev, rows: [records[0]] });
  await owner("save", { rev: data.rev, rows: records }, 409);
  assert.equal((await owner("load")).rows.length, 1);
  for (const { id } of (await owner("load")).links)
    await owner("revoke", { id });
  await anon("guest", link, 403);
  await manager("load", { owner: email }, 403);
  await manager("save", { owner: email, rev: data.rev + 1, rows: [] }, 403);
  const code = execFileSync(process.execPath, ["server.js", "reset", email], {
    env,
    encoding: "utf8",
  })
    .trim()
    .split(" ")
    .pop();
  await anon("reset", { email, password: "12345", code }, 400);
  await anon("reset", { email, password: "123456", code });
  await owner("load", {}, 401);
  await owner("reset", { email, password, code }, 403);
  await anon("logout");
  await anon("load", {}, 401);
  await owner("login", { email, password }, 403);
  await owner("login", { email, password: "123456" });
  const short = { email: "short@example.test", password: "abcde" };
  await anon("register", short, 400);
  await anon("register", { ...short, password: 123456 }, 400);
  await anon("register", { ...short, password: "x".repeat(257) }, 400);
  for (let count = 0; count < 10; count++)
    await anon("login", { email: "limits@example.test", password }, 403);
  await anon("login", { email: "limits@example.test", password }, 429);
  console.log(
    "PASS password lengths, no composition rules, recovery and login throttling",
  );
  assert.equal(suggestions([...records, ...records], "reserve").length, 1);
  assert.deepEqual(
    await quotes({ history: () => [{ amount: -1 }] }, "123"),
    [],
  );
  await assert.rejects(lookup("bad"));
  assert.deepEqual(errors, []);
  console.log(
    "PASS isolation, invite, guest, revocation, conflict, deletion, recovery, catalog validation",
  );
} catch (e) {
  if (process.env.GITHUB_ACTIONS) {
    const cause = String(e.cause?.code || "");
    const code = /^[A-Z][A-Z_]{1,29}$/.test(cause) ? " " + cause : "";
    const frame = String(e.stack).match(/\b([\w-]+\.[cm]?js:\d+:\d+)\b/);
    console.error(
      "::error::Collection check failed in " +
        phase +
        code +
        (frame ? " at " + frame[1] : ""),
    );
  }
  throw e;
} finally {
  await browser?.close();
  server.kill();
}
