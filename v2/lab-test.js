import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { readdirSync, readFileSync } from "node:fs";
const useWebKit = process.argv.includes("--webkit");
const browser = useWebKit
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    });
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.setDefaultTimeout(30000);
  await p.context().route("**/*", (r) => {
    if (
      new URL(r.request().url()).origin === "http://127.0.0.1:3000" &&
      r.request().method() === "GET"
    )
      return r.continue();
    errors.push("unexpected request");
    return r.abort();
  });
  const act = (key) =>
    p
      .locator('[data-act="' + key + '"]')
      .first()
      .click();
  const capture = async (name) => {
    if (process.env.SHOTS) {
      await p.waitForTimeout(350);
      await p.screenshot({
        path: process.env.SHOTS + "/" + name + ".png",
        animations: "disabled",
      });
    }
    assert(
      await p.evaluate(() =>
        [document.documentElement, document.querySelector("dialog[open]")]
          .filter(Boolean)
          .every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
    );
  };
  await p.goto("http://127.0.0.1:3000/");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.getByText("Sample Reserve", { exact: true }).first().waitFor();
  await capture("lab");
  await act("view:0");
  const market = p.locator("#market");
  await market.getByText(/Fictional prices/).waitFor();
  assert.equal(await market.locator("article").count(), 4);
  await market
    .getByText("Price comparison")
    .evaluate((e) => e.scrollIntoView({ block: "start" }));
  await capture("market");
  await act("close");
  await act("Add bottle");
  await p.fill("#editor [name=barcode]", "858029007353");
  assert.equal(await p.locator("#label-help button").count(), 0);
  await p.fill("#editor [name=barcode]", "610854013356");
  const label = p.getByRole("button", {
    name: "Springbank Manzanilla Cask Matured",
  });
  await label.waitFor();
  assert.equal(await p.inputValue("#editor [name=name]"), "");
  await label.click();
  assert.equal(await p.inputValue("#editor [name=brand]"), "Springbank");
  for (const k of ["size", "age", "proof", "abv", "value"])
    assert.equal(await p.inputValue("#editor [name=" + k + "]"), "");
  await act("close");
  const assets = () =>
    p.evaluate(
      async () =>
        (
          await Promise.all(
            ["vision-det.bin", "vision-rec.bin", "vision-runtime.wasm"].map(
              (f) => caches.match(f),
            ),
          )
        ).filter(Boolean).length,
    );
  assert.equal(await assets(), 0);
  const fixture = {
    name: "label.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await p.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 880;
        c.height = 440;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#faf2e8";
        ctx.fillRect(0, 0, 880, 440);
        ctx.fillStyle = "#201908";
        ctx.font = "bold 68px serif";
        ctx.textAlign = "center";
        ctx.fillText("BUFFALO TRACE", 440, 200);
        ctx.font = "42px sans-serif";
        ctx.fillText("BOURBON", 440, 280);
        return c.toDataURL().split(",")[1];
      }),
      "base64",
    ),
  };
  const offline = () =>
    p
      .getByRole("button", {
        name: /Show offline suggestions|Try offline reader/,
      })
      .click();
  for (const pass of ["online", "offline"]) {
    await act("Add bottle");
    await p
      .locator(pass === "online" ? "#photo" : "#camera")
      .setInputFiles(fixture);
    await offline();
    const hit = p
      .locator("#label-help button")
      .filter({ hasText: "Buffalo Trace" })
      .first();
    await hit.waitFor();
    assert.equal(await p.inputValue("#editor [name=brand]"), "");
    assert.equal(await assets(), 3);
    await hit.scrollIntoViewIfNeeded();
    await capture("scan-" + pass);
    const before = await p.getAttribute("#preview img", "src");
    await p.getByText("Focus on part of the label").click();
    const focus = p.locator(".label-focus");
    await p.waitForFunction(
      () => !document.querySelector(".label-focus button").disabled,
    );
    await focus.getByLabel("Width").fill("100");
    await focus.getByLabel("Down").fill("51");
    assert.deepEqual(
      await focus.locator("canvas").evaluate((c) => [c.width, c.height]),
      [880, 264],
    );
    await capture("focus-" + pass);
    await focus.getByRole("button").click();
    await offline();
    await hit.waitFor();
    assert.equal(await p.getAttribute("#preview img", "src"), before);
    assert.equal(await p.inputValue("#editor [name=brand]"), "");
    await hit.click();
    assert.equal(await p.inputValue("#editor [name=brand]"), "Buffalo Trace");
    await act("close");
    if (pass === "offline") {
      const inverted = await p.evaluate(
        async (url) => {
          const img = new Image();
          img.src = url;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext("2d");
          ctx.translate(c.width, c.height);
          ctx.rotate(Math.PI);
          ctx.drawImage(img, 0, 0);
          return c.toDataURL().split(",")[1];
        },
        "data:image/png;base64," + fixture.buffer.toString("base64"),
      );
      await act("Add bottle");
      await p.locator("#camera").setInputFiles({
        ...fixture,
        buffer: Buffer.from(inverted, "base64"),
      });
      await offline();
      await hit.waitFor();
      assert.equal(await p.inputValue("#editor [name=brand]"), "");
      await act("close");
      await act("Add bottle");
      await p.locator("#photo").setInputFiles(fixture);
      await offline();
      await p.getByText("Review label text", { exact: true }).click();
      await p.fill(
        "#label-text",
        "KNOB CREEK\nSINGLE BARREL RESERVE\n120P1005",
      );
      await p
        .getByRole("button", { name: /change 120P1005 to 120 PROOF/ })
        .click();
      assert.match(await p.inputValue("#label-text"), /120 PROOF$/);
      assert.equal(await p.inputValue("#editor [name=proof]"), "");
      await p.fill(
        "#label-text",
        "Kentucky Bourbon\nBatch #A-124\nRelease 2024\n12 years\n112 proof",
      );
      await p.click("#rematch");
      const details = p.getByRole("button", {
        name: /Use only the printed details.*Batch A-124/,
      });
      await details.waitFor();
      assert.equal(await p.inputValue("#editor [name=edition]"), "");
      await details.click();
      for (const [key, value] of Object.entries({
        edition: "Batch A-124",
        year: "2024",
        age: "12",
        proof: "112",
        value: "",
      }))
        assert.equal(await p.inputValue("#editor [name=" + key + "]"), value);
      await act("close");
      await act("Add bottle");
      await p.locator("#photo").setInputFiles(fixture);
      await offline();
      await p.getByText("Review label text", { exact: true }).click();
      await p.fill("#label-text", "1792 Small Batch 93.7 PROOF 750 mL");
      await p.click("#rematch");
      const use = p.getByRole("button", {
        name: /Use printed label · 1792 Small Batch/,
      });
      await use.waitFor();
      assert.equal(await p.inputValue("#editor [name=name]"), "");
      await use.click();
      assert.equal(
        await p.inputValue("#editor [name=name]"),
        "1792 Small Batch",
      );
      assert.equal(await p.inputValue("#editor [name=proof]"), "93.7");
      assert.equal(await p.inputValue("#editor [name=size]"), "750");
      assert.equal(await p.inputValue("#editor [name=value]"), "");
      assert.match(
        await p.locator("#listing").textContent(),
        /NC retail listing/,
      );
      await act("close");
    }
    if (pass === "online") {
      await p.context().setOffline(true);
      await p.reload();
      await p.locator("nav").waitFor();
    }
  }
  await p.context().setOffline(false);
  await act("Add bottle");
  await p.fill("#editor [name=name]", "1792 Small Batch");
  await p.waitForFunction(
    () => document.querySelector("#editor [name=proof]").value === "93.7",
  );
  await p.getByText("Spirit & release", { exact: true }).click();
  await p.fill("#editor [name=size]", "750");
  await p.locator("#editor button[type=submit]").click();
  await p.getByText("1792 Small Batch", { exact: true }).first().click();
  await market.getByText("NC retail listing").waitFor();
  await market.getByText("VA retail listing").waitFor();
  await market.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await capture("retail");
  const fileQuote = {
    name: "1792 Small Batch",
    brand: "1792",
    size: 750,
    proof: 93.7,
    amount: 37.22,
    low: 35,
    high: 43,
    samples: 3,
    date: "2026-01-12",
    currency: "USD",
    type: "secondary",
    source: "Test file",
  };
  await market.getByText("Compare other sources").click();
  await market.locator("input[type=file]").setInputFiles({
    name: "local.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        schema: "covert-quotes-1",
        quotes: [fileQuote, { ...fileQuote, edition: "special", amount: 40 }],
      }),
    ),
  });
  await market.getByText("USD 37.22").waitFor();
  assert.equal(await market.getByText("USD 40.00").count(), 0);
  assert.equal(await market.getByText("Secondary estimate").count(), 1);
  await act("close");
  await p.getByText("1792 Small Batch", { exact: true }).first().click();
  assert.equal(await market.getByText("USD 37.22").count(), 0);
  await p.setViewportSize({ width: 1200, height: 800 });
  await capture("desktop");
  await p.reload();
  await p.locator("nav").waitFor();
  assert.equal(
    await p.getByText("1792 Small Batch", { exact: true }).count(),
    0,
  );
  assert.deepEqual(errors, []);
  for (const name of readdirSync("lab-dist").filter((f) => f.endsWith(".js"))) {
    assert(
      !/identitytoolkit\.googleapis|securetoken\.googleapis|firestore\.googleapis|firebaseapp\.com/.test(
        readFileSync("lab-dist/" + name, "utf8"),
      ),
    );
  }
  console.log(
    "PASS ephemeral preview, isolated source cards, online and offline label confirmation, no profile or Firebase",
  );
} finally {
  await browser.close();
}
