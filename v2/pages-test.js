// Release checks run without live Firebase or GitHub requests. An isolated
// browser renders the production bytes with every request intercepted.
// A loopback HTTP server exercises both real service workers with inert pages.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { host, pagesClient, sha } from "./ops/pages-target.js";

const read = (file) => readFileSync("pages-dist/" + file);
const files = readdirSync("pages-dist").sort();
const client = pagesClient();
assert.throws(() => pagesClient("different project"));
const manifest = JSON.parse(read("manifest.webmanifest"));
assert.deepEqual(manifest, JSON.parse(read("app.webmanifest")));
for (const field of ["scope", "id", "start_url"])
  assert.equal(new URL(manifest[field], host + "/").href, host + "/");
assert.equal(manifest.display, "standalone");
assert(files.includes(".nojekyll"));
assert(files.includes("guest.html"));
assert.equal(sha(read("index.html")), sha(read("guest.html")));
assert.equal(
  sha(read("catalog.bin")),
  "591c31d9a1adae3435eaae5eefdbd321dee4843ae01bb7d77aad91c91f6c5c6c",
);
const signature = files.map((f) => [f, sha(read(f))]);
let configs = 0;
for (const file of files) {
  assert(
    file === ".nojekyll" ||
      /^[a-z0-9.-]+\.(html|css|js|woff2|gz|bin|webmanifest|webp|png|wasm|txt)$/i.test(
        file,
      ),
  );
  if (!/\.(js|html)$/.test(file)) continue;
  const source = read(file).toString();
  // Boolean assertions only. A test failure must not print a bundle or key.
  assert(
    !/covert-dev-|demo-covert-|demo-gift-only|firebase-web\.json|covert-research|researchGrants|private_key|BEGIN PRIVATE KEY|FIREBASE_TOKEN|synthetic data only|Staging setup|Local emulators|127\.0\.0\.1:(?:8198|8398|9198|9298)/.test(
      source,
    ),
    file,
  );
  if (source.includes(client.apiKey)) {
    configs++;
    assert(source.includes(client.appId) && source.includes(client.projectId));
  }
}
assert.equal(configs, 1);
assert(files.some((f) => f.startsWith("module-") && read(f).includes(host)));
const build = (args, env = {}) =>
  execFileSync(process.execPath, ["build-gift.js", "--pages", ...args], {
    env: { ...process.env, ...env },
    stdio: "pipe",
  });
assert.throws(() => build(["--staging"]));
assert.throws(() => build([], { GIFT_WEB_CONFIG: "override" }));
build([]);
assert.deepEqual(
  readdirSync("pages-dist")
    .sort()
    .map((f) => [f, sha(read(f))]),
  signature,
);
console.log(
  "PASS reproducible Pages artifact, original public web registration, no backend overrides, stable scope and guest route",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
async function render(origin, path, permitted) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  let blocked = 0,
    errors = 0;
  await context.route("**/*", (r) => {
    const u = new URL(r.request().url());
    const file = u.pathname.split("/").pop() || "index.html";
    if (u.origin === origin && files.includes(file))
      return r.fulfill({ path: "pages-dist/" + file });
    blocked++;
    return r.abort();
  });
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", () => errors++);
  await p.goto(origin + path);
  if (!permitted) {
    await p.getByText("Vault unavailable", { exact: true }).waitFor();
    assert.equal(await p.locator("form").count(), 0);
  } else {
    await p.locator("#login").waitFor();
    await p.locator("[data-act=reset]").click();
    assert(!/emulator|staging/i.test(await p.locator("#reset").innerText()));
    await p.evaluate(() =>
      localStorage.setItem(
        "vault-v2",
        JSON.stringify([{ id: "anonymous", brand: "Test", name: "Unlinked" }]),
      ),
    );
    await p.reload();
    await p.locator("[data-act=unlinked]").waitFor();
    const saved = p.waitForEvent("download");
    await p.locator("[data-act=unlinked]").click();
    assert.equal(
      JSON.parse(readFileSync(await (await saved).path()))[0].name,
      "Unlinked",
    );
    await p.evaluate(() =>
      localStorage.setItem("covert-sync-owner", "unrelated:account"),
    );
    await p.reload();
    await p.locator("#login").waitFor();
    assert.equal(await p.locator("[data-act=unlinked]").count(), 0);
  }
  await context.close();
  assert.equal(blocked, 0);
  assert.equal(errors, 0);
}
let release = "old";
const oldFiles = new Set([
  "sw.js",
  "index.html",
  "icon.png",
  "manifest.webmanifest",
  "firebase-sync.mjs",
  "sync-core.mjs",
  "shared-core.mjs",
  "guest-core.mjs",
  "guest-qr.mjs",
]);
const server = createServer((req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  res.setHeader("Cache-Control", "no-store");
  if (file === "probe.html") {
    res.setHeader("Content-Type", "text/html");
    return res.end("<!doctype html><title>Isolated update test</title>");
  }
  const ok =
    release === "old"
      ? oldFiles.has(file)
      : files.includes(file) &&
        !(release === "partial" && file === "catalog.bin");
  if (!ok) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".js") ? "text/javascript" : "application/octet-stream",
  );
  res.end(release === "old" ? readFileSync("../" + file) : read(file));
});
async function workers() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  await p.goto(origin + "/probe.html");
  await p.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", {
      updateViaCache: "none",
    });
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const matches = async (page, version) => {
    const text = await page.evaluate(async () =>
      (await fetch("/index.html")).text(),
    );
    assert.equal(
      sha(text),
      sha(
        version === "old" ? readFileSync("../index.html") : read("index.html"),
      ),
    );
  };
  const update = (p) =>
    p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const finished = new Promise((resolve) =>
        reg.addEventListener(
          "updatefound",
          () => {
            const sw = reg.installing;
            sw.addEventListener("statechange", () => {
              if (["installed", "redundant"].includes(sw.state))
                resolve(sw.state);
            });
          },
          { once: true },
        ),
      );
      await reg.update();
      return finished;
    });
  await matches(p, "old");
  release = "partial";
  assert.equal(await update(p), "redundant");
  await ctx.setOffline(true);
  await matches(p, "old");
  await ctx.setOffline(false);
  release = "new";
  assert.equal(await update(p), "installed");
  await p.waitForFunction(
    async () => !!(await navigator.serviceWorker.ready).waiting,
  );
  await p.close();
  const q = await ctx.newPage();
  q.setDefaultTimeout(15000);
  await q.goto(origin + "/probe.html");
  await q.waitForFunction(
    async () =>
      !(await navigator.serviceWorker.ready).waiting &&
      !!navigator.serviceWorker.controller,
  );
  await ctx.setOffline(true);
  await matches(q, "new");
  await ctx.setOffline(false);
  release = "old";
  await q.evaluate(() =>
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => (window.rolledBack = true),
      { once: true },
    ),
  );
  assert.equal(await update(q), "installed");
  await q.waitForFunction(() => window.rolledBack);
  await ctx.setOffline(true);
  await matches(q, "old");
  await ctx.close();
}
try {
  await render(host, "/", true);
  await render("https://other.github.io", "/", false);
  await render("http://thecovertsocial.github.io", "/", false);
  await render(host, "/other/", false);
  console.log(
    "PASS simulated Pages origin, signed-out device recovery, unrelated account lock and wrong-host rejection without external requests",
  );
  await workers();
  console.log(
    "PASS real service workers on loopback: 1.3 offline, interrupted upgrade, completed 2.0 installation, rollback to 1.3 offline",
  );
} finally {
  server.close();
  await browser.close();
}
