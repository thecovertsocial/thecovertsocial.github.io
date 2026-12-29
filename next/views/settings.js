import { h, icon } from "../lib/dom.js";
import { DEMO_RECORDS } from "../data/demo.js";

export function renderSettings(ctx) {
  const state = ctx.store.get();
  const nav = performance.getEntriesByType("navigation")[0];
  const paint = performance.getEntriesByType("paint").find((p) => p.name === "first-contentful-paint");
  const bytes = performance
    .getEntriesByType("resource")
    .reduce((sum, r) => sum + (r.encodedBodySize || 0), 0);

  const themeButton = (name) =>
    h(
      "button",
      {
        class: "chip",
        "aria-pressed": String((state.theme ?? "dark") === name),
        onClick: () => {
          ctx.store.setTheme(name);
          document.documentElement.dataset.theme = name;
          ctx.rerender();
        },
      },
      name === "dark" ? "Dark" : "Light",
    );

  const stat = (label, value) =>
    h(
      "div",
      { class: "row between", style: { padding: "9px 0" } },
      h("span", { class: "small muted" }, label),
      h("b", { class: "small num" }, value),
    );

  return h(
    "div",
    {},
    h(
      "header",
      { class: "top" },
      h("div", { class: "title" }, h("span", { class: "eyebrow" }, "Prototype"), h("h1", {}, "Settings")),
    ),

    h(
      "div",
      { class: "card" },
      h("h3", {}, "Appearance"),
      h("p", { class: "small", style: { "margin-bottom": "12px" } }, "Dark is the default: bottle photography and amber spirits read better on it."),
      h("div", { class: "samples" }, themeButton("dark"), themeButton("light")),
    ),

    h(
      "div",
      { class: "card", style: { "margin-top": "12px" } },
      h("h3", {}, "Your data"),
      h("p", { class: "small", style: { "margin-bottom": "12px" } }, "Everything lives in this browser under a separate key from the shipped app. Nothing is uploaded."),
      h(
        "button",
        {
          class: "btn block",
          onClick: () => {
            const blob = new Blob([JSON.stringify({ version: "next-1", records: state.records }, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            Object.assign(document.createElement("a"), { href: url, download: "covert-next-backup.json" }).click();
            URL.revokeObjectURL(url);
            ctx.toast("Backup downloaded");
          },
        },
        icon("shelf", 16),
        "Export JSON backup",
      ),
      h(
        "button",
        {
          class: "btn ghost block",
          style: { "margin-top": "8px" },
          onClick: () => {
            if (!confirm("Replace the shelf with the 21-bottle demo collection?")) return;
            ctx.store.reset(DEMO_RECORDS);
            ctx.toast("Demo collection restored");
            ctx.navigate("shelf");
          },
        },
        "Restore demo collection",
      ),
      h(
        "button",
        {
          class: "btn ghost block",
          style: { "margin-top": "8px" },
          onClick: () => {
            if (!confirm("Delete every bottle in this prototype collection?")) return;
            ctx.store.reset([]);
            ctx.toast("Shelf cleared");
            ctx.navigate("shelf");
          },
        },
        "Clear the shelf",
      ),
    ),

    h(
      "div",
      { class: "card", style: { "margin-top": "12px" } },
      h("h3", {}, "Performance"),
      h("p", { class: "small", style: { "margin-bottom": "8px" } }, "Measured in this browser, this session."),
      stat("First contentful paint", paint ? `${Math.round(paint.startTime)} ms` : "—"),
      stat("DOM ready", nav ? `${Math.round(nav.domContentLoadedEventEnd)} ms` : "—"),
      stat("Bytes loaded so far", `${Math.round(bytes / 1024)} KB`),
      stat("Bottles in catalogue", "12,473"),
      stat("Catalogue payload", "440 KB gzip · loaded on first scan only"),
      h("p", { class: "tiny faint", style: { "margin-top": "10px" } }, "For comparison, the shipped app downloads its OCR runtime (3.9 MB core + 2.9 MB language data) on the first scan and loads the 181 KB cloud-sync bundle before anything renders."),
    ),

    h(
      "div",
      { class: "card", style: { "margin-top": "12px" } },
      h("h3", {}, "About"),
      h("p", { class: "small" }, "An isolated prototype: no production data, no live customer records, no purchases, no merge. The shipped app is untouched and still served at /index.html."),
      h(
        "a",
        { class: "btn ghost block", href: "/index.html", style: { "margin-top": "12px", "text-decoration": "none" } },
        "Open the shipped app",
      ),
    ),
  );
}
