// Integration test using only isolated browser profiles and loopback emulators.
// Run against a dedicated origin at /gift/ to exercise subpath installation.
import { createServer } from "node:http";
import { chromium } from "playwright";
import bwip from "bwip-js";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { readFileSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { build } from "esbuild";
import { stagingConfig } from "./gift-config.js";
import { PNG } from "pngjs";

const root = "http://127.0.0.1:4293/",
  url = root + "gift/",
  auth = "http://127.0.0.1:9298/";
const projectId = "demo-covert-gift",
  config = {
    projectId,
    apiKey: "demo-gift-only",
    authDomain: "localhost",
    appId: projectId,
  };
const base =
  "http://127.0.0.1:8398/v1/projects/" +
  projectId +
  "/databases/(default)/documents/";
const headers = { authorization: "Bearer owner" };
async function docs(path) {
  const response = await fetch(base + path, { headers });
  assert.equal(response.status, 200);
  return (await response.json()).documents || [];
}
const dir = mkdtempSync(tmpdir() + "/gift-");
const email = () => crypto.randomUUID() + "@example.test",
  pass = "aaaaaa";
const ownerEmail = email();
console.log("Synthetic gift screen captures", dir);
const fake = {
  projectId: "covert-dev-fixture",
  appId: "1:10000000:web:aaaaaaaaaa",
  apiKey: "AIza" + "a".repeat(35),
};
assert.equal(stagingConfig(fake).projectId, fake.projectId);
assert.throws(() => stagingConfig({ ...fake, projectId: "production" }));
assert.throws(() => stagingConfig({ ...fake, private_key: "unsafe" }));
for (const f of readdirSync("gift-dist").filter((x) => x.endsWith(".js"))) {
  const code = readFileSync("gift-dist/" + f, "utf8");
  assert(
    !/demo-covert-social|covert-social-d7805|127\.0\.0\.1:(?:8198|9198)|researchGrants|node-llama-cpp/.test(
      code,
    ),
    "Unexpected backend",
  );
}
const manifest = JSON.parse(readFileSync("gift-dist/app.webmanifest"));
assert.equal(manifest.display, "standalone");
for (const k of ["scope", "id", "start_url"])
  assert.equal(new URL(manifest[k], url).href, url);
for (const [file, w] of [
  ["apple-touch-icon.png", 180],
  ["icon-192.png", 192],
  ["icon.png", 512],
]) {
  const png = PNG.sync.read(readFileSync("gift-dist/" + file));
  assert.equal(png.width, w);
  assert.equal(png.height, w);
}
console.log(
  "PASS isolated static artifact, configuration guards, app identity and install assets",
);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [],
  external = new Map();
const act = (p, key) =>
  p
    .locator('[data-act="' + key + '"]')
    .first()
    .click();
const fill = (p, k, v) => p.locator('[name="' + k + '"]').fill(v);
const send = (p, form) =>
  p.locator("#" + form + " button[type=submit]").click();
async function mobile(target = url, legacy = false) {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: legacy ? "block" : "allow",
    acceptDownloads: true,
  });
  page.setDefaultTimeout(18000);
  await page.context().route(
    (u) => /^https?:$/.test(u.protocol) && u.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (/^https?:$/.test(u.protocol) && u.hostname !== "127.0.0.1")
      external.set(req, u.hostname);
  });
  // On disconnect WebChannel may construct a connectivity GIF. Chrome reports
  // even an attempt blocked before the network layer. Only an explicit CSP
  // denial of this one SDK probe is acceptable. An intercepted request fails.
  page.on("requestfailed", (req) => {
    const u = new URL(req.url());
    if (
      req.failure()?.errorText === "csp" &&
      req.resourceType() === "image" &&
      u.hostname === "www.google.com" &&
      u.pathname === "/images/cleardot.gif"
    )
      external.delete(req);
  });
  page.on("dialog", (d) =>
    d.message().startsWith("Replace these details") ? d.dismiss() : d.accept(),
  );
  if (!legacy) await page.goto(target);
  return page;
}
async function capture(p, key) {
  await p.waitForTimeout(360);
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth + 1 &&
        [...document.querySelectorAll("dialog[open]")].every(
          (d) => d.scrollWidth <= d.clientWidth + 1,
        ),
    ),
    "Overflow " + key,
  );
  await p.screenshot({ path: dir + "/" + key + ".png" });
}
async function enter(p, mail, register = false, pw = pass) {
  if (register) await act(p, "register");
  await fill(p, "email", mail);
  await fill(p, "password", pw);
  await send(p, register ? "register" : "login");
  await p.locator("nav").waitFor();
}
async function v1Baseline(page, field, expected) {
  const deadline = Date.now() + 16000;
  do {
    const saved = await page.evaluate(async (field) => {
      const key =
        "covert-sync-base:" + localStorage.getItem("covert-sync-owner");
      const state = new Map(await window.covertInventory.readMeta(key));
      return state.get("synthetic-001")?.[field];
    }, field);
    if (saved === expected) return;
    await page.waitForTimeout(100);
  } while (Date.now() < deadline);
  throw Error("V1 acknowledgement missing for " + field);
}
const seed = {
  id: "synthetic-001",
  brand: "Example",
  name: "Cask One",
  status: "Unopened",
  qty: "2",
  notes: "PRIVATE_TEST",
  price: "12",
  value: "18",
  extension: { rack: "keep", tags: ["a", "b"] },
};
const oldFile = (f) => readFileSync("../" + f, "utf8");
// Run the existing V1 UI and sync functions unmodified except for transport,
// client config and SDK loading. Replace the embedded configuration in memory
// before serving anything. Neither real Firebase endpoints nor CDN are allowed.
let legacyServer;
let upgrade = false;
const giftFiles = new Set(readdirSync("gift-dist"));
async function legacyClient() {
  const p = await mobile(null, true);
  let code = oldFile("firebase-sync.mjs")
    .replace("if(navigator.serviceWorker){", "if(false){")
    .replace(
      /JSON\.stringify\(\{"apiKey":.*?\},null,2\)/,
      "JSON.stringify(" + JSON.stringify(config) + ")",
    )
    .replace(
      /const root='https:\/\/www\.gstatic\.com[^;]+;const \[app,a,f\]=.*?;const instance=/,
      'const [app,a,f]=await Promise.all([import("firebase/app"),import("firebase/auth"),import("firebase/firestore")]);const instance=',
    )
    .replace(
      "store=f.getFirestore(instance);",
      "a.connectAuthEmulator(auth,'http://127.0.0.1:9298',{disableWarnings:true});store=f.getFirestore(instance);f.connectFirestoreEmulator(store,'127.0.0.1',8398);",
    );
  assert(
    !/covert-social-d7805|AIza|gstatic.com/.test(code) &&
      code.includes("connectFirestoreEmulator"),
  );
  const legacy = (
    await build({
      stdin: {
        contents: code,
        resolveDir: new URL("..", import.meta.url).pathname,
      },
      nodePaths: [process.cwd() + "/node_modules"],
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
  const html = oldFile("index.html");
  assert(!/covert-social-d7805|AIza/.test(html));
  legacyServer = createServer((req, res) => {
    const file = req.url === "/" ? "index.html" : req.url.slice(1);
    if (upgrade && giftFiles.has(file)) {
      const type = file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".html")
          ? "text/html"
          : file.endsWith(".css")
            ? "text/css"
            : "application/octet-stream";
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
      res.end(readFileSync("gift-dist/" + file));
    } else if (req.url === "/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(html);
    } else if (req.url === "/firebase-sync.mjs") {
      res.writeHead(200, { "Content-Type": "text/javascript" });
      res.end(legacy);
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => legacyServer.listen(0, "127.0.0.1", resolve));
  await p.route(
    (u) => u.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  await p.goto("http://127.0.0.1:" + legacyServer.address().port + "/");
  await p.waitForFunction(
    () =>
      window.covertInventory &&
      document
        .querySelector("#firebaseConfig")
        .value.includes("demo-covert-gift"),
  );
  await p.evaluate(
    async ({ seed, ownerEmail, pass }) => {
      await window.covertInventory.apply([seed], []);
      document.querySelector("#syncStatus").closest("details").open = true;
      document.querySelector("#syncEmail").value = ownerEmail;
      document.querySelector("#syncPassword").value = pass;
      document.querySelector("#syncCreate").click();
    },
    { seed, ownerEmail, pass },
  );
  await p.waitForFunction(() =>
    document.querySelector("#syncStatus").textContent.includes("Signed in"),
  );
  await p.click("#syncNow");
  await p.waitForFunction(() =>
    document.querySelector("#syncStatus").textContent.includes("Up to date"),
  );
  await p.evaluate(() => document.querySelector("#guestPublish").click());
  await p.waitForFunction(() =>
    document.querySelector("#guestLink").value.includes("#"),
  );
  return p;
}
const screenshotOnFailure = async () => {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) {
      const summary = await p.evaluate(() => [
        document.querySelector("h1")?.textContent,
        document.querySelector("dialog[open] h2")?.textContent,
        document.querySelector("[role=alert],.warning")?.textContent,
        document.querySelector("#syncStatus")?.textContent,
        document.querySelector("#label-help")?.textContent,
      ]);
      console.error(
        JSON.stringify(summary).replace(
          /[\w.-]+@example.test|[a-f\d]{40,}/gi,
          "[redacted]",
        ),
      );
    }
};
try {
  const old = await legacyClient();
  const oldLink = await old.inputValue("#guestLink");
  const token = new URL(oldLink).hash.slice(1);
  const uid = (
    await (
      await fetch(
        auth +
          "identitytoolkit.googleapis.com/v1/projects/" +
          projectId +
          "/accounts:batchGet",
        { headers },
      )
    ).json()
  ).users.find((r) => r.email === ownerEmail).localId;
  const path = "users/" + uid + "/bottles";
  const before = await docs(path);
  assert.equal(before.length, 1);
  // Rehearse the production origin change in place with this synthetic 1.3
  // profile. Seed a device-only edit before navigating away. The old UI
  // must be the only writer of this database throughout cutover.
  await v1Baseline(old, "qty", "2");
  await old.evaluate(async () => {
    const rows = await window.covertInventory.snapshot();
    await window.covertInventory.writeMeta("collection", [
      { ...rows[0], notes: "LOCAL_ONLY" },
    ]);
  });
  upgrade = true;
  await old.reload();
  await old.locator("article").first().waitFor();
  const deviceDownload = old.waitForEvent("download");
  await act(old, "legacy");
  const deviceRows = JSON.parse(
    readFileSync(await (await deviceDownload).path()),
  );
  assert.deepEqual(deviceRows, [{ ...seed, notes: "LOCAL_ONLY" }]);
  assert.deepEqual(await docs(path), before);
  // Return to 1.3 with its pending change intact. Resolve it deliberately
  // on this synthetic device before the clean V2 round trip.
  upgrade = false;
  await old.reload();
  await old.waitForFunction(() =>
    document.querySelector("#syncStatus")?.textContent.includes("Signed in"),
  );
  await old.evaluate(async (seed) => {
    const rows = await window.covertInventory.snapshot();
    if (rows[0].notes !== "LOCAL_ONLY") throw Error("Lost local 1.3 edit");
    await window.covertInventory.apply([seed], rows);
  }, seed);
  await v1Baseline(old, "qty", "2");
  upgrade = true;
  await old.reload();
  await old.locator("article").first().waitFor();
  assert.equal(await old.locator('[data-act="legacy"]').count(), 0);
  assert.deepEqual(await docs(path), before);
  console.log(
    "PASS same-origin 1.3 session, unsynced device backup, no implicit upload and clean return",
  );
  const p = await mobile();
  await enter(p, ownerEmail);
  await p.locator("article").waitFor();
  await p.reload();
  await p.locator("article").waitFor();
  assert.deepEqual(await docs(path), before);
  assert.deepEqual(await docs("users/" + uid + "/research"), []);
  assert.equal(
    await p.locator('[data-act="research"],[data-act="ask"]').count(),
    0,
  );
  await capture(p, "existing");
  console.log(
    "PASS V1 account and bottle open in V2, persisted session, zero load writes or research requests",
  );
  const g = await mobile(url + "guest.html#" + token);
  await g.locator("article").waitFor();
  await act(g, "view:0");
  assert(
    !/PRIVATE_TEST|Purchase price|Estimated value|Edit bottle/.test(
      await g.locator("dialog").innerText(),
    ),
  );
  assert.equal(await g.locator("nav").count(), 0);
  await act(g, "close");
  await act(old, "fav:0");
  await old.locator(".liked").waitFor();
  await p.bringToFront();
  await p.locator(".liked").waitFor();
  const changed = (await docs(path))[0].fields.record.mapValue.fields;
  assert.equal(changed.extension.mapValue.fields.rack.stringValue, "keep");
  upgrade = false;
  await old.reload();
  await old.waitForFunction(() =>
    document.querySelector("#syncStatus")?.textContent.includes("Signed in"),
  );
  await old.evaluate(() => {
    document.querySelector("#syncStatus").closest("details").open = true;
  });
  await old.click("#syncNow");
  // A local V1 render happens before its synchronization baseline commits.
  // Wait for the same durable acknowledgement a second device depends on.
  await v1Baseline(old, "favorite", true);
  await old.evaluate(async () => {
    const rows = await window.covertInventory.snapshot();
    await window.covertInventory.apply([{ ...rows[0], qty: "4" }], rows);
    document.querySelector("#syncNow").click();
  });
  await v1Baseline(old, "qty", "4");
  assert.equal(
    (await docs(path))[0].fields.record.mapValue.fields.qty.stringValue,
    "4",
  );
  await p.bringToFront();
  await p.locator("article").filter({ hasText: "× 4" }).waitFor();
  console.log(
    "PASS original V1 client reads V2 edit, extension fields retained, V1 quantity arrives through live sync",
  );
  await act(p, "Add bottle");
  await fill(p, "name", "Redbreast 12");
  await p.waitForFunction(
    () =>
      document.querySelector('[name="distillery"]').value ===
      "Midleton Distillery",
  );
  assert.equal(await p.inputValue('[name="proof"]'), "80");
  assert.equal(await p.inputValue('[name="size"]'), "");
  await capture(p, "label");
  await fill(p, "name", "Four Roses");
  await p.locator("#label-help button").first().waitFor();
  assert.equal(await p.inputValue('[name="brand"]'), "");
  await fill(p, "brand", "My own brand");
  await fill(p, "name", "Redbreast 12");
  await p.waitForTimeout(650);
  assert.equal(await p.inputValue('[name="brand"]'), "My own brand");
  await fill(p, "name", "Buffalo Trace Bourbon");
  await act(p, "pick:0");
  assert.equal(await p.inputValue('[name="brand"]'), "My own brand");
  await act(p, "close");
  await act(p, "Add bottle");
  await fill(p, "barcode", "080244009236");
  await p.waitForFunction(
    () =>
      document.querySelector("#editor [name=name]").value ===
      "Buffalo Trace Bourbon",
  );
  assert.equal(await p.inputValue('[name="size"]'), "750");
  await send(p, "editor");
  await p.locator("article").nth(1).waitFor();
  assert.equal((await docs(path)).length, 2);
  console.log(
    "PASS on-device exact name, ambiguity, preserved manual correction and barcode fill",
  );
  await act(p, "Settings");
  await act(p, "guestLink:" + token);
  assert.equal(
    await p.inputValue("dialog textarea"),
    url + "guest.html#" + token,
  );
  await act(p, "close");
  await send(p, "guest");
  await p.locator("dialog textarea").waitFor();
  assert.equal(
    await p.inputValue("dialog textarea"),
    url + "guest.html#" + token,
  );
  await act(p, "close");
  // Updated and revoked showcases must change on an already-open guest tab.
  await g.locator("article").nth(1).waitFor();
  await g.context().setOffline(true);
  await g.getByText(/Showcase unavailable/).waitFor();
  assert.equal(await g.locator("article").count(), 0);
  await g.context().setOffline(false);
  await g.locator("article").nth(1).waitFor();
  const snapshot = (await docs("guestViews")).find((d) =>
    d.name.endsWith("/" + token),
  );
  assert.deepEqual(Object.keys(snapshot.fields).sort(), [
    "owner",
    "rows",
    "updated",
  ]);
  assert(!JSON.stringify(snapshot).includes("PRIVATE_TEST"));
  const issue = async () => {
    await act(p, "invite");
    const link = await p.inputValue("dialog textarea");
    await act(p, "close");
    return link;
  };
  const first = await issue(),
    second = await issue();
  assert.notEqual(first, second);
  const active = (await docs("invites")).filter(
    (x) => x.fields.owner.stringValue === uid,
  );
  assert.equal(active.length, 2);
  assert(
    active.every(
      (x) =>
        Number(x.fields.expires.integerValue) > Date.now() + 6.9 * 86400000,
    ),
  );
  const m = await mobile();
  await enter(m, email(), true);
  await m.goto(first);
  await send(m, "join");
  await m.locator("article").nth(1).waitFor();
  await m.reload();
  await m.locator("article").nth(1).waitFor();
  const membersPath = "users/" + uid + "/members";
  const memberships = await docs(membersPath);
  assert.equal(memberships.length, 1);
  const memberId = memberships[0].name.split("/").at(-1);
  const incoming = "users/" + memberId + "/shared";
  const pointer = await docs(incoming);
  assert.equal(pointer.length, 1);
  assert(pointer[0].fields.owner.stringValue === uid);
  assert(
    pointer[0].fields.code.stringValue ===
      memberships[0].fields.code.stringValue,
  );
  const invitations = (await docs("invites")).filter(
    (d) => d.fields.owner.stringValue === uid,
  );
  assert.equal(invitations.length, 2);
  for (const link of [first, second]) {
    const code = new URL(link).hash.slice("#invite=".length);
    const issued = invitations.find((d) => d.name.endsWith("/" + code));
    assert(
      issued.fields.usedBy.stringValue === (link === first ? memberId : ""),
    );
  }
  await act(m, "Settings");
  assert.equal(await m.locator('[data-act="invite"],#join').count(), 0);
  await send(m, "guest");
  await m.locator("dialog textarea").waitFor();
  assert.equal(
    await m.inputValue("dialog textarea"),
    url + "guest.html#" + token,
  );
  await act(m, "close");
  await p.locator('[data-act^="revoke:member:"]').waitFor();
  await p.locator('[data-act^="revoke:member:"]').click();
  await m.getByText("Collection access unavailable").waitFor();
  assert.equal(await m.locator("article").count(), 0);
  assert.equal((await docs(membersPath)).length, 0);
  assert(isDeepStrictEqual(await docs(incoming), pointer));
  assert.equal((await docs("users/" + uid + "/guest")).length, 1);
  await act(p, "revoke:guest:" + token);
  await p.locator('[data-act^="guestLink:"]').waitFor({ state: "detached" });
  await g.getByText(/Showcase unavailable/).waitFor();
  assert.equal(await g.locator("article").count(), 0);
  await g.reload();
  await g.getByText(/Showcase unavailable/).waitFor();
  // Verify the stored facts too. An empty screen alone cannot prove revocation.
  assert.equal((await docs("users/" + uid + "/guest")).length, 0);
  assert(!(await docs("guestViews")).some((d) => d.name.endsWith("/" + token)));
  console.log(
    "PASS invitation consumption, manager removal, locked pointer and guest document removal",
  );
  console.log(
    "PASS stable guest URL, three-key snapshot, privacy, manager publish, seven-day concurrent invitations and revocations",
  );
  await act(p, "trust");
  await p.getByTitle("Remove offline copy").waitFor();
  await act(p, "Collection");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.context().setOffline(true);
  await p.reload();
  await p.locator("article").first().waitFor();
  // The deferred scanner must remain usable on the first scan after an offline restart.
  await act(p, "Add bottle");
  await p.locator("#photo").setInputFiles({
    name: "barcode.png",
    mimeType: "image/png",
    buffer: await bwip.toBuffer({
      bcid: "upca",
      text: "088004021344",
      scale: 4,
      height: 25,
      padding: 20,
      backgroundcolor: "FFFFFF",
    }),
  });
  await p.waitForFunction(
    () =>
      document.querySelector('#editor [name="name"]').value ===
      "Eagle Rare 10 Year",
  );
  assert.equal(await p.inputValue('[name="size"]'), "750");
  await act(p, "close");
  await act(p, "Add bottle");
  await fill(p, "name", "Redbreast 12");
  await p.waitForFunction(
    () =>
      document.querySelector('[name="distillery"]').value ===
      "Midleton Distillery",
  );
  await send(p, "editor");
  await p.locator("article").nth(2).waitFor();
  await p.reload();
  await p.locator("article").nth(2).waitFor();
  await p.context().setOffline(false);
  await p.waitForFunction(() => !document.querySelector(".syncState"));
  assert.equal((await docs(path)).length, 3);
  await act(p, "Settings");
  const download = p.waitForEvent("download");
  await act(p, "backup");
  const data = JSON.parse(readFileSync(await (await download).path()));
  assert.equal(data.find((x) => x.id === seed.id).extension.rack, "keep");
  await act(p, "Collection");
  await p
    .locator("article")
    .filter({ hasText: "Cask One" })
    .locator("button")
    .first()
    .click();
  const del = await p.locator('[data-act^="delete:"]').getAttribute("data-act");
  await act(p, del);
  await p.locator("dialog").waitFor({ state: "hidden" });
  const deletedState = await docs(path);
  const tomb = deletedState.find((d) => d.name.endsWith("/" + seed.id));
  assert.deepEqual(Object.keys(tomb.fields.record.mapValue.fields).sort(), [
    "deleted",
    "id",
  ]);
  assert.equal(tomb.fields.record.mapValue.fields.deleted.booleanValue, true);
  await act(p, "Settings");
  await p.setInputFiles("#restore", {
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.getByText(/contains a deleted bottle/).waitFor();
  // A rejected restore must leave *all* documents and update times intact.
  assert(isDeepStrictEqual(await docs(path), deletedState));
  console.log(
    "PASS scoped PWA offline restart, image barcode scan, offline catalog, queued reconnect, JSON backup and stale tombstone rejection",
  );
  await act(p, "logout");
  await p.locator("#login").waitFor();
  await act(p, "reset");
  await fill(p, "email", ownerEmail);
  await send(p, "reset");
  await p.locator("#login").waitFor();
  const codes = await (
    await fetch(auth + "emulator/v1/projects/" + projectId + "/oobCodes")
  ).json();
  const oobCode = codes.oobCodes.find((x) => x.email === ownerEmail).oobCode;
  const reset = () =>
    fetch(
      auth +
        "identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-gift-only",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ oobCode, newPassword: "bbbbbb" }),
      },
    );
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  await enter(p, ownerEmail, false, "bbbbbb");
  await p.locator("article").nth(1).waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual([...external.values()], []);
  console.log(
    "PASS reset and replay rejection, restored login and no outbound browser traffic",
  );
} catch (e) {
  await screenshotOnFailure();
  throw e;
} finally {
  await browser.close();
  legacyServer?.close();
}
