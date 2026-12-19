import assert from "node:assert/strict";
// Check major layout relationships at each viewport without depending on OS font rasterization.
export async function checkLayout(page) {
  const result = await page.evaluate(() => {
    const box = (s) => document.querySelector(s)?.getBoundingClientRect();
    const first = box("article"),
      second = box("article:nth-child(2)"),
      nav = box("nav");
    const fields = [
      ...document.querySelectorAll(".tabs button,nav button,.auth button"),
    ];
    const issues = fields
      .filter((b) => b.scrollWidth > b.clientWidth + 1)
      .map((b) => b.getAttribute("aria-label") || b.textContent);
    if (nav && innerWidth < 960 && Math.abs(nav.bottom - innerHeight) > 1)
      issues.push("mobile navigation");
    if (nav && innerWidth > 960 && nav.top > 100) issues.push("desktop header");
    if (first && second) {
      if (
        document.querySelector(".list")
          ? second.top < first.bottom
          : Math.abs(first.top - second.top) > 1
      )
        issues.push("card alignment");
    }
    if (
      box(".art") &&
      innerWidth < 720 &&
      box(".art").bottom > box(".auth").top + 1
    )
      issues.push("auth overlap");
    return issues;
  });
  assert.deepEqual(result, []);
}
