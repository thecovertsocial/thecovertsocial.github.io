// Run against the private lab after preparing reviewed samples.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const samples = JSON.parse(readFileSync("lab-dist/gemma-practice.json"));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(5500);
  const unexpected = [];
  page.on("pageerror", (e) => unexpected.push(e.name));
  const port = Number(process.argv[2] ?? 3000);
  if (![3000, 3001, 3002].includes(port)) throw Error("Invalid lab port");
  const origin = "http://127.0.0.1:" + port;
  const home = await fetch(origin + "/?review=1");
  assert.equal(home.status, 200);
  assert.equal(await home.text(), readFileSync("lab-dist/index.html", "utf8"));
  // No uploads or inference endpoints. Exercise the server without a body.
  for (const path of ["/", "/gemma-practice.json", "/ai/run"]) {
    assert.equal(
      (await fetch(origin + path, { method: "POST", redirect: "error" }))
        .status,
      404,
    );
  }
  if (port === 3002) {
    const endpoint = origin + "/gemma-review";
    const status = await fetch(endpoint);
    if (status.ok) {
      assert.equal(typeof (await status.json()).ready, "boolean");
      const headers = {
        "content-type": "application/json",
        "x-label-consent": "cloudflare-once",
      };
      for (const origin of ["https://example.org", "http://localhost:3002"]) {
        assert.equal(
          (
            await fetch(endpoint, {
              method: "POST",
              headers: { ...headers, origin },
              body: "{}",
            })
          ).status,
          403,
        );
      }
      assert.equal(
        (await fetch(endpoint, { headers: { "X-Forwarded-For": "192.0.2.1" } }))
          .status,
        403,
      );
    } else assert.equal(status.status, 404);
  }
  let fail = false;
  await page.route("**/*", (r) => {
    if (
      new URL(r.request().url()).origin !== origin ||
      r.request().method() !== "GET"
    ) {
      unexpected.push("external or write");
      return r.abort();
    }
    if (fail && r.request().url().endsWith("gemma-practice.json"))
      return r.abort();
    return r.continue();
  });
  await page.goto(origin);
  const panel = page.locator("#gemma-practice");
  const open = async () => {
    await page.locator('[data-act="Add bottle"]').first().click();
    await panel.locator("summary").click();
  };
  let confirmed = 0,
    uncertain = 0;
  for (const [i, s] of samples.entries()) {
    await open();
    await panel.locator("select").selectOption(String(i));
    await panel.locator("img").evaluate((img) => img.decode());
    const name = page.locator("#editor [name=name]");
    assert.equal(await name.inputValue(), "");
    if (!s.details) {
      await panel.getByText(/Uncertain match/).waitFor();
      assert.equal(await panel.locator("button").count(), 0);
      await page.locator('dialog [data-act="close"]').first().click();
      uncertain++;
      continue;
    }
    for (const value of Object.values(s.details))
      assert.ok((await panel.innerText()).includes(value));
    await panel.locator("button").click();
    for (const [key, value] of Object.entries(s.details))
      assert.equal(
        await page.locator('#editor [name="' + key + '"]').inputValue(),
        value,
      );
    await page
      .getByRole("button", { name: "Save bottle", exact: true })
      .click();
    await page.getByText(s.details.name, { exact: true }).first().waitFor();
    confirmed++;
  }
  // Editing the draft invalidates the current suggestion even if a click
  // was queued on the old button.
  if (confirmed) {
    await open();
    await panel
      .locator("select")
      .selectOption(String(samples.findIndex((s) => s.details)));
    const stale = await panel.locator("button").elementHandle();
    await page.fill("#editor [name=name]", "Manual draft");
    await stale.evaluate((b) => b.click());
    assert.equal(await panel.count(), 0);
    assert.equal(await page.inputValue("#editor [name=name]"), "Manual draft");
    assert.equal(await page.inputValue("#editor [name=brand]"), "");
    await page.locator('dialog [data-act="close"]').first().click();
  }
  fail = true;
  await open();
  await panel.getByText(/Practice labels unavailable/).waitFor();
  await page.fill("#editor [name=name]", "Offline draft");
  assert.equal(await panel.count(), 0);
  assert.deepEqual(unexpected, []);
  console.log({ confirmed, uncertain, offlineFallback: true });
} finally {
  await browser.close();
}
