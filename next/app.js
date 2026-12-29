/* Covert Social · Collector prototype
   Local-first, dependency-free ES modules. No build step, no network calls, no
   account: the shelf opens immediately, which is the single biggest difference
   from the shipped app (it cannot render a collection until its cloud vault
   answers). */

import { h, icon, clear } from "./lib/dom.js";
import { createStore } from "./lib/store.js";
import { DEMO_RECORDS } from "./data/demo.js";
import { renderShelf } from "./views/shelf.js";
import { renderScan } from "./views/scan.js";
import { renderValue } from "./views/value.js";
import { renderSettings } from "./views/settings.js";
import { renderBottle } from "./views/bottle.js";

const TABS = [
  ["shelf", "Shelf", "shelf"],
  ["scan", "Add", "scan"],
  ["value", "Value", "value"],
  ["settings", "More", "gear"],
];

const store = createStore(DEMO_RECORDS);
const view = document.getElementById("view");
const tabsEl = document.getElementById("tabs");
const sheet = document.getElementById("sheet");
const toastEl = document.getElementById("toast");

let current = "shelf";
let toastTimer;

const ctx = {
  store,
  navigate,
  rerender: () => render(),
  toast,
  openBottle,
  reopenBottle,
  openSheet,
  closeSheet,
};

function toast(message) {
  toastEl.textContent = message;
  toastEl.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.dataset.show = "false"), 2200);
  navigator.vibrate?.(6);
}

function openSheet(node) {
  clear(sheet);
  sheet.append(node);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

function closeSheet() {
  if (sheet.open) sheet.close();
  clear(sheet);
}

function openBottle(id) {
  const record = store.get().records.find((r) => r.id === id);
  if (!record) return;
  openSheet(renderBottle(record, ctx));
}

function reopenBottle(id) {
  const record = store.get().records.find((r) => r.id === id);
  if (!record) return closeSheet();
  openSheet(renderBottle(record, ctx));
}

function renderTabs() {
  tabsEl.replaceChildren(
    ...TABS.map(([id, label, glyph]) =>
      h(
        "button",
        {
          type: "button",
          "aria-selected": String(id === current),
          role: "tab",
          onClick: () => navigate(id),
        },
        icon(glyph, 21),
        label,
      ),
    ),
  );
}

function render() {
  const state = store.get();
  document.documentElement.dataset.theme = state.theme ?? "dark";
  renderTabs();
  const screen =
    current === "scan"
      ? renderScan(ctx)
      : current === "value"
        ? renderValue(ctx)
        : current === "settings"
          ? renderSettings(ctx)
          : renderShelf(ctx);
  clear(view).append(screen);
}

function navigate(tab) {
  if (!TABS.some(([id]) => id === tab)) tab = "shelf";
  const changed = tab !== current;
  current = tab;
  if (location.hash !== `#${tab}`) history.replaceState(null, "", `#${tab}`);
  render();
  if (changed) {
    view.scrollTop = 0;
    navigator.vibrate?.(6);
  }
}

sheet.addEventListener("click", (event) => {
  if (event.target === sheet) closeSheet();
});
sheet.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeSheet();
});
window.addEventListener("hashchange", () => {
  const tab = location.hash.replace("#", "");
  if (tab && tab !== current) navigate(tab);
});
window.addEventListener("storage", () => render());

store.subscribe(() => render());

current = location.hash.replace("#", "") || "shelf";
if (!TABS.some(([id]) => id === current)) current = "shelf";
render();

// Expose a tiny read-only surface for automated checks.
window.covertNext = {
  version: "next-1",
  get records() {
    return store.get().records;
  },
  navigate,
  openBottle,
};
