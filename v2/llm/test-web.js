import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { waitForServer } from "../test-server.js";
const dir = mkdtempSync(tmpdir() + "/covert-local-");
console.log("Chat evidence", dir);
const url = "http://127.0.0.1:4297/";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: "4297",
    HOST: "127.0.0.1",
    ORIGIN: "",
    DB_FILE: dir + "/test.sqlite",
    COVERT_MODEL: "local-qwen",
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
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(21000);
  const external = [];
  p.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(url))
      external.push(new URL(r.url()).hostname);
  });
  const act = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  await p.goto(url);
  await act("register");
  await p.fill("[name=email]", crypto.randomUUID() + "@example.test");
  await p.fill("[name=password]", crypto.randomUUID());
  await p.locator("button[type=submit]").click();
  await act("ask");
  await p.getByText(/Local Qwen3/).waitFor();
  const capture = async (n) => {
    await p.waitForTimeout(350);
    const layout = await p.evaluate(() => {
      const d = document.querySelector("dialog"),
        form = document.querySelector("#askForm"),
        bar = document.querySelector(".ci-message");
      return {
        overflow: d.scrollWidth > d.clientWidth + 1,
        above:
          bar.getBoundingClientRect().top <
          d.querySelector("header").getBoundingClientRect().bottom,
        below: form.getBoundingClientRect().bottom > innerHeight + 1,
      };
    });
    await p.screenshot({ path: dir + "/" + n + ".png" });
    assert(
      !layout.overflow && !layout.above && !layout.below,
      JSON.stringify(layout),
    );
  };
  await capture("welcome");
  let i = 0;
  for (const question of [
    "I am new to tasting Scotch. How should I approach the aroma?",
    "What if it is too intense?",
  ]) {
    await p.fill("[name=question]", question);
    await p.locator("#askForm button").click();
    await p.locator(".ci-reply").nth(i).waitFor();
    assert.match(await p.locator(".ci-reply").nth(i).innerText(), /Qwen3/i);
    await capture("answer" + ++i);
  }
  await p.setViewportSize({ width: 320, height: 510 });
  await p.emulateMedia({ colorScheme: "dark" });
  await capture("small");
  await p.setViewportSize({ width: 390, height: 385 });
  await p.locator("[name=question]").focus();
  await capture("keyboard");
  assert(
    await p
      .locator(".ci-reply")
      .last()
      .evaluate((node) => {
        const last = node.querySelector("p:last-child").getBoundingClientRect();
        const bottom = document
          .querySelector("#askForm")
          .getBoundingClientRect().top;
        const top = document
          .querySelector("dialog header")
          .getBoundingClientRect().bottom;
        return last.bottom <= bottom + 1 && last.bottom > top + 40;
      }),
    "Latest reply must remain above the keyboard",
  );
  assert.deepEqual(external, []);
  console.log(
    "PASS real model, follow-up, no external browser requests, short and narrow screens",
  );
} finally {
  await browser?.close();
  server.kill();
}
