// Public static assets only. Fresh browser profiles, no credentials, tokens,
// forms submitted, screenshots, Firebase calls or app data in CI logs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const host = "https://thecovertsocial.github.io/";
let phase = "candidate checkout";
process.on("uncaughtExceptionMonitor", () => {
  console.log("::error::Verification stopped at " + phase);
});
function git(...args) {
  return execFileSync("git", ["-C", "candidate", ...args], {
    encoding: "utf8",
  }).trim();
}
assert.equal(
  git("rev-parse", "HEAD"),
  "7d34feb99687721fcb4a5b82514017ef6712b63e",
);
assert.equal(
  git("rev-parse", "HEAD^{tree}"),
  "6b8b1f14d39d69248715850da12459812c3fad8d",
);
assert.equal(git("status", "--porcelain", "--untracked-files=no"), "");
const files = git("ls-files").split("\n");
assert.equal(files.length, 36);
const paths = [
  "",
  ...files.filter((file) => ![".nojekyll", "README.md"].includes(file)),
];
for (const path of paths) {
  phase = "static asset /" + path;
  const result = await fetch(host + path, {
    redirect: "error",
    headers: { "Accept-Encoding": "identity", "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(result.status, 200, "HTTP " + result.status + " on /" + path);
  const expected = readFileSync("candidate/" + (path || "index.html"));
  assert(
    expected.equals(Buffer.from(await result.arrayBuffer())),
    "Unexpected bytes on /" + path,
  );
}
console.log(
  "::notice::PASS HTTPS root and all 34 runtime files match 7d34feb including guest.html, catalog, legacy modules, icons, both manifests and service worker",
);

phase = "browser startup";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
});
try {
  for (const mobile of [false, true]) {
    const device = mobile ? "phone" : "desktop";
    phase = device + " sign-in";
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 375, height: 812 }
        : { width: 1366, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    let blocked = 0,
      errors = 0;
    const allowed = new Set(paths.map((path) => host + path));
    await context.route("**/*", (route) => {
      const req = route.request();
      if (req.method() === "GET" && allowed.has(req.url()))
        return route.continue();
      blocked++;
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", () => errors++);
    page.on("console", (msg) => {
      if (msg.type() === "error") errors++;
    });
    page.setDefaultTimeout(30000);
    const response = await page.goto(host);
    assert.equal(response.status(), 200);
    assert.equal(page.url(), host);
    await page.locator("#login").waitFor();
    await page.locator("#login [name=password]").waitFor();
    assert(
      await page.evaluate(
        () =>
          isSecureContext &&
          document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    phase = device + " worker activation";
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert(
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        const keys = await caches.keys();
        return (
          reg.scope === location.href &&
          reg.active.scriptURL === location.origin + "/sw.js" &&
          keys.some((key) => key.endsWith(":f3377ed95b67547877d2"))
        );
      }),
    );
    assert.equal(blocked, 0);
    assert.equal(errors, 0);
    console.log(
      "::notice::PASS",
      mobile ? "mobile" : "desktop",
      "sign-in rendered securely, correct worker active, no page or console errors",
    );
    phase = device + " offline lock";
    await context.setOffline(true);
    const offline = await page.reload();
    assert(offline.fromServiceWorker());
    await page
      .getByRole("heading", { name: "Connect to open your vault" })
      .waitFor();
    assert.equal(await page.locator("article, form").count(), 0);
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    phase = device + " online recovery";
    await context.setOffline(false);
    await page.waitForFunction(() => navigator.onLine);
    await page.locator("[data-act=retry]").click();
    await page.locator("#login").waitFor();
    assert.equal(blocked, 0);
    assert.equal(errors, 0);
    phase = device + " guest lock";
    await page.goto(host + "guest.html");
    await page.getByRole("heading", { name: "Showcase unavailable" }).waitFor();
    assert.equal(await page.locator("article, form").count(), 0);
    assert.equal(blocked, 0);
    assert.equal(errors, 0);
    console.log(
      "::notice::PASS " +
        device +
        " offline lock, online recovery and guest route without a key, zero off-site or write requests",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
