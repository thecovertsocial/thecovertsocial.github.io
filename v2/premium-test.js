// Run against serve-lab.js with a local lab build. No real bottles or API calls.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { checkLayout } from "./visual.js";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const origin =
  "http://127.0.0.1:" + (process.argv[2] === "3000" ? "3000" : "3002");
try {
  for (const [width, height] of [
    [375, 667],
    [390, 844],
    [430, 932],
    [320, 640],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
      colorScheme: width === 390 ? "dark" : "light",
    });
    p.setDefaultTimeout(12000);
    if (width === 390)
      await p.addInitScript({ path: "node_modules/axe-core/axe.min.js" });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    await p.route("**/*", (r) => {
      if (
        new URL(r.request().url()).origin === origin &&
        r.request().method() === "GET"
      )
        return r.continue();
      errors.push("unexpected request");
      return r.abort();
    });
    const click = (key) =>
      p
        .locator('[data-act="' + key + '"]')
        .first()
        .click();
    const button = (name) => p.getByRole("button", { name, exact: true });
    const check = async (name) => {
      await p.evaluate(() => document.fonts.ready);
      await checkLayout(p);
      const overflow = await p.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("dialog[open]"),
        ].some((el) => el.scrollWidth > el.clientWidth + 1),
      );
      assert.equal(overflow, false, width + " " + name);
      if (width === 390) {
        await p.waitForTimeout(350);
        const issues = await p.evaluate(async () =>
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
        assert.deepEqual(issues, [], name + ": " + JSON.stringify(issues));
      }
      if (width === 390 && process.env.SHOTS)
        await p.screenshot({
          animations: "disabled",
          path: process.env.SHOTS + "/" + name + ".png",
        });
    };
    await p.goto(origin);
    await p.waitForSelector("article");
    if (width === 430)
      await p.evaluate(
        () => (document.documentElement.style.fontSize = "125%"),
      );
    await click("Add bottle");
    await p.waitForSelector("#live-label", { state: "attached" });
    await p.getByText(/Choose Cloudflare AI or scan offline/).waitFor();
    await check("add");
    await button("Enter name").click();
    const name = p.locator("#editor [name=name]");
    await name.fill("Coastal Blanco");
    await button("Browse brands").click();
    await p.keyboard.press("Escape");
    await p.locator(".picker").waitFor({ state: "detached" });
    await p.keyboard.press("Enter");
    await p.getByLabel("Search brands").fill("Springbank");
    await check("picker");
    await p
      .locator(".pickList")
      .getByText("Springbank", { exact: true })
      .first()
      .click();
    assert.equal(await p.inputValue("[name=brand]"), "Springbank");
    await button("Browse brands").click();
    await p.getByLabel("Search brands").fill("Coastal sample");
    await button("Use “Coastal sample”").click();
    await button("Browse spirits").click();
    await p.getByLabel("Search spirits").fill("Tequila");
    await p.locator(".pickList").getByText("Tequila", { exact: true }).click();
    await button("Increase quantity").click();
    assert.equal(await p.inputValue("[name=qty]"), "2");
    await button("Save bottle").click();
    await p.waitForSelector("article:nth-child(2)");
    if (process.env.SHOTS && width === 390)
      await p
        .locator("#toast")
        .filter({ hasText: "Collection saved" })
        .waitFor({ state: "hidden" });
    await check("shelf");
    await p.locator("#spiritBar").getByText("Tequila").click();
    assert.equal(await p.locator("article").count(), 1);
    await p.locator("article button").first().click();
    await check("profile");
    await click("close");
    await click("filter");
    await p.locator(".filterSpirit").click();
    await p.getByLabel("Search spirits").fill("All");
    await p
      .locator(".pickList")
      .getByText("All spirits", { exact: true })
      .click();
    await p.getByRole("radio", { name: "Name", exact: true }).check();
    await button("Apply filters").click();
    assert.equal(await p.locator("article").count(), 2);
    await click("Settings");
    await check("settings");
    await p.getByRole("radio", { name: "Dark" }).check();
    await p.getByRole("switch").click();
    await p.fill("#settings-search", "privacy");
    assert.equal(await p.locator(".panels section:visible").count(), 1);
    await click("Collection");
    assert.equal(await p.locator(".stats").getByText("Est. value").count(), 0);
    assert.deepEqual(errors, []);
    console.log("PASS", width, height);
    await p.close();
  }
} finally {
  await browser.close();
}
