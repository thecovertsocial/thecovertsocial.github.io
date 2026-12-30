// Generated text on a blank canvas only. No provider credentials or external calls.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { liveLab } from "./gemma-live.js";
import { gemmaModel } from "./cloudflare-preflight.js";
let calls = 0,
  mode = "ok",
  clock = Date.now(),
  handler;
const server = createServer(async (req, res) => {
  if (req.url === "/gemma-review") return handler(req, res);
  const asset = await fetch("http://127.0.0.1:3002" + req.url);
  res.writeHead(asset.status, {
    "content-type": asset.headers.get("content-type") || "text/plain",
  });
  res.end(Buffer.from(await asset.arrayBuffer()));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const captured = [];
handler = liveLab({
  origin,
  now: () => clock,
  credentials: {
    account: "0".repeat(32),
    token: "fixture-only-not-a-real-token",
    expires: clock + 600000,
    freeOnly: true,
  },
  request: async (url, init) => {
    calls++;
    captured.push({
      url,
      body: JSON.parse(init.body),
      redirect: init.redirect,
    });
    if (mode === "error") throw Error("private-marker");
    const doc = {
      brand: "BUFFALO TRACE",
      expression: "BOURBON",
      size: null,
      age: null,
      proof: null,
      abv: null,
      releaseYear: null,
      batch: null,
      evidence: ["BUFFALO TRACE", "BOURBON"],
      ambiguous: mode === "uncertain" ? ["age"] : [],
    };
    if (mode === "quickVision")
      Object.assign(doc, {
        category: "BOURBON",
        brand: "NORTH GATE",
        expression: "SINGLE BARREL",
        evidence: ["NORTH GATE", "SINGLE BARREL", "BOURBON"],
      });
    if (mode === "unlisted")
      Object.assign(doc, {
        brand: "CORAZÓN DE AGAVE",
        expression: "BLANCO",
        evidence: ["CORAZÓN DE AGAVE", "BLANCO"],
      });
    return Response.json({
      success: true,
      errors: [],
      result: {
        id: "test",
        object: "chat.completion",
        created: 1,
        model: mode === "wrong" ? "other" : gemmaModel,
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: JSON.stringify(doc) },
          },
        ],
      },
    });
  },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const endpoint = origin + "/gemma-review";
  const headers = {
    "content-type": "application/json",
    "x-label-consent": "cloudflare-once",
    origin,
  };
  for (const change of [
    { origin: "https://example.org" },
    { "x-label-consent": "no" },
  ]) {
    assert.equal(
      (
        await fetch(endpoint, {
          method: "POST",
          headers: { ...headers, ...change },
        })
      ).status,
      403,
    );
  }
  assert.equal(
    (await fetch(endpoint, { method: "POST", headers, body: "{}" })).status,
    400,
  );
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 375, height: 812 },
  });
  const issues = [];
  page.on("pageerror", (err) => issues.push(err.message));
  await page.route("**/*", (r) => {
    if (new URL(r.request().url()).origin === origin) return r.continue();
    issues.push("external");
    return r.abort();
  });
  page.setDefaultTimeout(25000);
  await page.goto(origin);
  const file = {
    name: "private-marker.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 880;
        c.height = 440;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 880, 440);
        ctx.fillStyle = "black";
        ctx.textAlign = "center";
        ctx.font = "bold 68px serif";
        ctx.fillText("BUFFALO TRACE", 440, 200);
        ctx.font = "42px sans-serif";
        ctx.fillText("BOURBON", 440, 280);
        return c.toDataURL().split(",")[1];
      }),
      "base64",
    ),
  };
  const panel = page.locator("#live-label"),
    draft = page.locator("#editor [name=name]");
  for (const scenario of [
    "quickVision",
    "quick",
    "ok",
    "unlisted",
    "uncertain",
    "error",
    "wrong",
    "offline",
    "expired",
  ]) {
    mode = scenario;
    clock += scenario === "expired" ? 700000 : 5000;
    const before = calls;
    await page.locator('[data-act="Add bottle"]').first().click();
    await page.locator(scenario === "ok" ? "#camera" : "#photo").setInputFiles(
      mode === "unlisted"
        ? {
            ...file,
            buffer: Buffer.from(
              await page.evaluate(
                () =>
                  document.createElement("canvas").toDataURL().split(",")[1],
              ),
              "base64",
            ),
          }
        : file,
    );
    assert.equal(
      await page
        .locator("#editor footer")
        .evaluate((e) => getComputedStyle(e).position),
      "static",
    );

    if (mode !== "expired") {
      const send = panel.getByText("Send this crop to Cloudflare");
      await send.waitFor();
      // These scenarios exercise agreement and offline fallback with a
      // completed independent reading. The instant send has its own case.
      if (mode !== "quickVision")
        await panel.getByText("Check text read on this device").waitFor();
      assert.equal(calls, before);
      if (mode === "offline") await panel.getByText("Use offline only").click();
      else await send.click();
    }
    if (mode === "quickVision") {
      await panel.getByText("I checked the label · save bottle").click();
      await page
        .locator("article")
        .filter({ hasText: "NORTH GATE SINGLE BARREL" })
        .first()
        .waitFor();
    } else if (mode === "quick") {
      const confirm = panel.getByText("Confirm and save bottle");
      await confirm.waitFor();
      assert.equal(await draft.inputValue(), "");
      await confirm.click();
      await page
        .locator("article")
        .filter({ hasText: "Buffalo Trace" })
        .first()
        .waitFor();
    } else if (mode === "unlisted") {
      const confirm = panel.getByText("I verified these details");
      await confirm.waitFor();
      assert.equal(await draft.inputValue(), "");
      await confirm.click();
      assert.equal(await draft.inputValue(), "CORAZÓN DE AGAVE BLANCO");
      assert.equal(await page.locator("#editor [name=proof]").inputValue(), "");
      await page.locator('dialog [data-act="close"]').first().click();
    } else if (mode === "ok") {
      const confirm = panel.getByText("Confirm and fill draft");
      await confirm.waitFor();
      assert.equal(await draft.inputValue(), "");
      await confirm.click();
      page.once("dialog", (d) => d.accept());
      const name = await draft.inputValue();
      assert.match(name, /Buffalo Trace/);
      await page
        .getByRole("button", { name: "Save bottle", exact: true })
        .click();
      await page.getByText(name, { exact: true }).first().waitFor();
    } else {
      assert.equal(await panel.getByText("Confirm and save bottle").count(), 0);
      const fallback = panel.getByText("Show offline suggestions");
      if (mode !== "offline") await fallback.waitFor();
      if (mode === "uncertain") {
        await panel.getByText(/Possible bottle · Buffalo Trace/).waitFor();
        await panel.getByText(/measurement is unclear/).waitFor();
      } else assert.equal(await panel.getByText(/Possible bottle/).count(), 0);
      assert.equal(await draft.inputValue(), "");
      assert.equal(await panel.getByText("Confirm and fill draft").count(), 0);
      if (mode !== "offline") await fallback.click();
      await page
        .locator("#label-help button")
        .filter({ hasText: "Buffalo Trace" })
        .first()
        .waitFor();
      await page.locator('dialog [data-act="close"]').first().click();
    }
    assert.equal(
      calls,
      before + (["offline", "expired"].includes(mode) ? 0 : 1),
    );
    console.log("PASS", mode);
  }
  for (const { url, body, redirect } of captured) {
    assert.ok(url.endsWith("/ai/run/" + gemmaModel));
    assert.equal(redirect, "error");
    assert.ok(!/private-marker|BUFFALO TRACE/.test(JSON.stringify(body)));
    assert.match(
      body.messages[0].content[1].image_url.url,
      /^data:image\/png;base64,/,
    );
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  server.close();
}
