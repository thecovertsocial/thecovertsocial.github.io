// Render a compiled staging site, with synthetic web identifiers only. Every
// request is answered from a temporary build or blocked before leaving Chrome.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const cwd = mkdtempSync(join(tmpdir(), "gift-check-"));
for (const file of [
  "public",
  "node_modules",
  "app.js",
  "gift-sw.js",
  "gift-labels.js",
  "bottle-vision.js",
])
  symlinkSync(resolve(file), join(cwd, file));
const config = {
  projectId: "covert-dev-fixture",
  appId: "1:10000000:web:aaaaaaaaaa",
  apiKey: "AIza" + "a".repeat(35),
};
const input = join(cwd, "fixture.json");
function compile(data) {
  writeFileSync(input, data);
  execFileSync(process.execPath, [resolve("build-gift.js"), "--staging"], {
    cwd,
    env: { ...process.env, GIFT_WEB_CONFIG: input },
    stdio: "pipe",
  });
}
compile(JSON.stringify(config));
const hostingFile = JSON.parse(readFileSync("gift-hosting.json"));
assert.deepEqual(Object.keys(hostingFile), ["hosting"]);
assert.equal(hostingFile.hosting.public, "gift-staging");
const dir = join(cwd, hostingFile.hosting.public);
const read = (name) => readFileSync(join(dir, name));
const files = readdirSync(dir);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const validOrigin = "https://" + config.projectId + ".web.app";
async function render(origin, expected, replacement) {
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const blocked = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const headers = Object.fromEntries(
    hostingFile.hosting.headers[0].headers.map(({ key, value }) => [
      key,
      value,
    ]),
  );
  let reads = 0;
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1) || "index.html";
    if (url.origin !== origin || !files.includes(file)) {
      blocked.push(url.hostname);
      return route.abort();
    }
    if (file === "firebase-web.json") {
      reads++;
      if (replacement) return route.fulfill({ json: replacement });
    }
    return route.fulfill({ path: join(dir, file), headers });
  });
  await page.goto(origin + "/");
  await page
    .locator("#app > .skeleton")
    .waitFor({ state: "detached", timeout: 10000 });
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  assert.equal(
    await page.locator("#login").count(),
    Number(expected === "login"),
    await page.locator("#app").innerText(),
  );
  if (expected !== "login")
    assert.match(
      await page.locator("#app").innerText(),
      /Staging setup unavailable/,
    );
  assert.equal(reads, expected === "origin" ? 0 : 1);
  if (expected === "login") {
    await page.locator('[data-act="reset"]').click();
    assert.doesNotMatch(await page.locator("#reset").innerText(), /emulator/i);
  }
  await page.context().close();
}
try {
  await render(validOrigin, "login");
  await render("https://" + config.projectId + ".firebaseapp.com", "login");
  await render("https://covert-dev-other.web.app", "origin");
  await render("http://" + config.projectId + ".web.app", "origin");
  await render(validOrigin, "project", {
    ...config,
    projectId: "covert-dev-other",
  });
  await render(validOrigin, "schema", { ...config, private_key: "forbidden" });
} finally {
  await browser.close();
}
for (const html of ["index.html", "guest.html"]) {
  const source = read(html).toString();
  assert.match(source, /img-src 'self' data: blob:/);
  assert.match(source, /https:\/\/firestore\.googleapis\.com/);
  assert.doesNotMatch(source, /127\.0\.0\.1|localhost/);
}
assert.deepEqual(JSON.parse(read("firebase-web.json")), config);
for (const file of files.filter((x) => x.endsWith(".js"))) {
  const code = read(file).toString();
  assert(!code.includes(config.apiKey));
  assert(
    !/covert-social-d7805|demo-covert-|demo-gift-only|127\.0\.0\.1:(?:8198|8398|9198|9298)|researchGrants/.test(
      code,
    ),
    file,
  );
}
for (const bad of [
  JSON.stringify({ ...config, projectId: "production" }),
  JSON.stringify({ ...config, apiKey: [config.apiKey] }),
  JSON.stringify({ ...config, private_key: "DO_NOT_PRINT" }),
  '{"DO_NOT_PRINT":invalid}',
]) {
  assert.throws(
    () => compile(bad),
    (e) => e.status === 1 && !String(e.stderr).includes("DO_NOT_PRINT"),
  );
  assert.deepEqual(JSON.parse(read("firebase-web.json")), config);
}
console.log(
  "PASS compiled staging sign-in on both simulated HTTPS origins, configuration isolation, redaction and no external requests",
);
