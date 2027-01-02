import {
  readMarketFile,
  checkedSKU,
  ownPurchases,
  marketSources,
  openPriceCards,
} from "./intelligence/market.js";
import { openPrices } from "./providers.js";
const el = (tag, content) => {
  const n = document.createElement(tag);
  if (content != null) n.textContent = content;
  return n;
};
let sources;
export function mountMarket(root, row, background, example, shelf = []) {
  if (!root) return;
  sources ??= marketSources(__PRICE_INDEX__);
  const purchases = ownPurchases(row, shelf),
    base = sources(row),
    grid = el("div"),
    status = el("p"),
    summary = el("p"),
    actions = el("div");
  let imported = [],
    online = openPriceCards(row, background?.prices || []);
  root.className = "market";
  grid.className = "market-grid";
  actions.className = "actions";
  status.setAttribute("role", "status");
  root.append(
    el("h3", "Price comparison"),
    el(
      "p",
      [
        row.name,
        row.edition,
        row.year,
        row.age && row.age + " yr",
        row.size ? row.size + " mL" : "Size unknown",
      ]
        .filter(Boolean)
        .join(" · "),
    ),
    grid,
    summary,
    status,
    actions,
  );
  function render() {
    const quotes = [...purchases, ...imported, ...online, ...base];
    grid.replaceChildren();
    for (const item of quotes) {
      const card = el("article");
      card.append(
        el("small", item.kind),
        el("b", item.currency + " " + item.amount.toFixed(2)),
      );
      if (item.low != null)
        card.append(
          el("span", item.low.toFixed(2) + " – " + item.high.toFixed(2)),
        );
      if (item.samples) card.append(el("span", "Samples · " + item.samples));
      card.append(
        el("span", item.source),
        el("small", item.note + " · " + item.date),
      );
      if (item.url) {
        const a = el("a", "Source");
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        card.append(a);
      }
      grid.append(card);
    }
    if (!row.size) summary.textContent = "Add a size to compare this bottle.";
    else
      summary.textContent =
        (imported.some((x) => /Secondary|Auction|completed sale/.test(x.kind))
          ? "Compare like prices only."
          : "No matching secondary values.") +
        " Your private estimate stays unchanged.";
    if (base.some((e) => e.note.includes("BarrelDex"))) {
      const a = el("a", "BarrelDex");
      a.href = "https://barreldex.com/data/";
      const license = el("a", "CC BY 4.0");
      license.href = "https://creativecommons.org/licenses/by/4.0/";
      for (const l of [a, license]) {
        l.target = "_blank";
        l.rel = "noopener noreferrer";
      }
      summary.append(" Adapted from ", a, " · ", license);
    }
  }
  render();
  if (checkedSKU(row)) {
    const update = el("button", "Refresh retail");
    update.type = "button";
    update.onclick = async () => {
      update.disabled = true;
      status.textContent = "Checking Open Prices…";
      try {
        online = openPriceCards(row, await openPrices.history(row.barcode));
        if (!root.isConnected) return;
        render();
        status.textContent = online.length
          ? "USD observations · cached for up to 15 minutes."
          : "No eligible USD observations.";
      } catch {
        status.textContent = "Open Prices unavailable. Try again later.";
      } finally {
        update.disabled = false;
      }
    };
    actions.append(update);
    root.append(el("small", "Refresh sends the barcode to Open Prices."));
  }
  const details = el("details"),
    label = el("label", "Open a quotes file"),
    input = el("input");
  label.className = "file";
  input.type = "file";
  input.accept = ".json,application/json";
  input.setAttribute("aria-label", "Open a quotes file");
  label.append(input);
  details.append(
    el("summary", "Compare other sources"),
    el(
      "p",
      "Open only data you have permission to use. Prices stay in this view and are not saved. No live Bourboneur, WhiskyFindr or BourbonValues feed is connected.",
    ),
    label,
  );
  const apply = (doc) => {
    imported = readMarketFile(row, doc);
    render();
    status.textContent = imported.length
      ? imported.length + " matching file observations."
      : "No exact matches in this file.";
  };
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      if (file.size > 500000) throw Error();
      apply(JSON.parse(await file.text()));
    } catch {
      imported = [];
      render();
      status.textContent = "Choose a valid quotes JSON file under 500 KB.";
    }
  };
  root.append(details);
  if (example) {
    apply(example);
    status.textContent = "Fictional prices for testing only.";
    root.insertBefore(status, grid);
  }
}
