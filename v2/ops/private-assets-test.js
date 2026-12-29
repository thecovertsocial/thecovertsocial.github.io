// Run after build:lab. Model the owner-only host with an HttpOnly session
// cookie. No real token, sign-in, photo upload or inference.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const missing = [],
  served = new Set();
let failCatalog = false,
  posts = 0;
const server = createServer((req, res) => {
  const path = req.url;
  if (req.method !== "GET") {
    posts++;
    return res.writeHead(405).end();
  }
  if (path === "/")
    res.setHeader(
      "Set-Cookie",
      "preview=test; HttpOnly; Path=/; SameSite=Strict",
    );
  else if (!req.headers.cookie?.includes("preview=test")) {
    missing.push(path);
    return res.writeHead(403).end();
  }
  if (path === "/gemma-review") return res.writeHead(503).end();
  if (path === "/catalog.bin" && failCatalog) return res.writeHead(503).end();
  if (!/^\/[\w.-]*$/.test(path)) return res.writeHead(404).end();
  const filename = path === "/" ? "/index.html" : path;
  try {
    const body = readFileSync("lab-dist" + filename);
    const type =
      {
        html: "text/html",
        js: "text/javascript",
        wasm: "application/wasm",
        css: "text/css",
        json: "application/json",
      }[filename.split(".").at(-1)] || "application/octet-stream";
    served.add(path);
    res
      .writeHead(200, { "content-type": type, "cache-control": "no-store" })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  for (const cold of [true, false]) {
    const page = await browser.newPage({
      serviceWorkers: cold ? "block" : "allow",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    page.setDefaultTimeout(35000);
    await page.goto(origin);
    if (!cold)
      await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.locator('[data-act="Add bottle"]').first().click();
    const file = {
      name: "label.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        await page.evaluate(() => {
          const c = document.createElement("canvas");
          c.width = 720;
          c.height = 340;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, 720, 340);
          ctx.fillStyle = "black";
          ctx.font = "bold 65px serif";
          ctx.fillText("BUFFALO TRACE", 40, 165);
          ctx.fillText("BOURBON", 80, 245);
          return c.toDataURL().split(",")[1];
        }),
        "base64",
      ),
    };
    const scan = async () => {
      await page.locator("#photo").setInputFiles(file);
      await page.getByText(/Cloudflare unavailable. Offline only/).waitFor();
      await page.getByText("Show offline suggestions").click();
    };
    failCatalog = cold;
    await scan();
    if (cold) {
      await page.getByText("Retry offline catalog").waitFor();
      failCatalog = false;
      await page.getByText("Retry offline catalog").click();
    }
    const match = page
      .locator("#label-help button")
      .filter({ hasText: "Buffalo Trace" })
      .first();
    await match.waitFor();
    if (!cold) {
      await page.context().setOffline(true);
      await page.reload();
      await page.locator('[data-act="Add bottle"]').first().click();
      await scan();
      await match.waitFor();
    }
    assert.equal(await page.inputValue('#editor [name="name"]'), "");
    await page.close();
  }
  assert.equal(posts, 0);
  assert.deepEqual(missing, []);
  for (const file of [
    "catalog.bin",
    "vision-det.bin",
    "vision-runtime.wasm",
    "vision-rec.bin",
    "gift-labels.js",
  ])
    assert(served.has("/" + file), file);
  console.log(
    "PASS private assets, retry after 503, cached offline photo and no upload",
  );
} finally {
  await browser.close();
  server.close();
}
