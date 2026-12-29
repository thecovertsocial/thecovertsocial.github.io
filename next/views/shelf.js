import { h, icon, money, initials } from "../lib/dom.js";
import { portfolio } from "../engine/valuation.js";
import { searchCollection } from "../engine/intake.js";
import { MARKET_TIERS } from "../data/market.js";

const FILTERS = ["All", "Bourbon", "Rye", "Scotch", "Irish Whiskey", "Opened"];

export function renderShelf(ctx) {
  const state = ctx.store.get();
  const records = state.records;
  const roll = portfolio(records, { tiers: MARKET_TIERS });
  const sealed = records.filter((r) => r.status === "Unopened").length;

  let filter = "All";
  let query = "";

  const listEl = h("div", { class: "list" });
  const countEl = h("div", { class: "faint small", style: { padding: "2px 8px 8px" } });

  const chips = h(
    "div",
    { class: "chips", role: "tablist", "aria-label": "Filter by category" },
    ...FILTERS.map((name) =>
      h(
        "button",
        {
          class: "chip",
          role: "tab",
          "aria-pressed": String(name === "All"),
          onClick: (event) => {
            filter = name;
            for (const chip of chips.children) {
              chip.setAttribute("aria-pressed", String(chip.textContent === name));
            }
            paint();
          },
        },
        name,
      ),
    ),
  );

  const search = h("input", {
    type: "search",
    placeholder: "Search brand, distillery, note…",
    "aria-label": "Search collection",
    autocomplete: "off",
    onInput: (event) => {
      query = event.target.value;
      paint();
    },
  });

  function paint() {
    let rows = query ? searchCollection(records, query) : records;
    if (filter === "Opened") rows = rows.filter((r) => r.status !== "Unopened");
    else if (filter !== "All") rows = rows.filter((r) => r.category === filter);

    countEl.textContent = rows.length
      ? `${rows.length} ${rows.length === 1 ? "entry" : "entries"}`
      : "";

    if (!rows.length) {
      listEl.replaceChildren(
        h(
          "div",
          { class: "empty" },
          icon("search", 26),
          h("h3", {}, query ? "Nothing matches" : "No bottles here yet"),
          h(
            "p",
            { class: "small" },
            query ? "Try a looser search — spelling is forgiven." : "Scan a label to add your first bottle.",
          ),
        ),
      );
      return;
    }

    listEl.replaceChildren(
      ...rows.map((record) => {
        const value = roll.valued.find((v) => v.record.id === record.id)?.value;
        return h(
          "button",
          { class: "bottle", onClick: () => ctx.openBottle(record.id) },
          h("span", { class: "mono", "aria-hidden": "true" }, initials(record.brand || record.name)),
          h(
            "span",
            { class: "grow" },
            h("span", { class: "name" }, record.name),
            h(
              "span",
              { class: "sub" },
              [
                record.category,
                record.proof ? `${record.proof} proof` : null,
                record.size ? `${record.size} mL` : null,
                Number(record.qty) > 1 ? `× ${record.qty}` : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          ),
          h(
            "span",
            { class: "val" },
            h("b", {}, money(value?.point)),
            h(
              "span",
              { class: "conf" },
              h("i", { class: `dot ${String(value?.confidence ?? "none").toLowerCase()}` }),
              value?.confidence ?? "—",
            ),
          ),
        );
      }),
    );
  }

  paint();

  const gain = roll.gain;
  const summary = h(
    "div",
    { class: "summary" },
    cell("Est. value", money(roll.point), `${money(roll.low)} – ${money(roll.high)}`),
    cell(
      "Cost basis",
      money(roll.cost),
      gain === undefined
        ? "no purchase prices"
        : `${gain >= 0 ? "+" : "−"}${money(Math.abs(gain))} unrealised`,
    ),
    cell("Bottles", String(roll.bottles), `${roll.lines} entries · ${sealed} sealed`),
    cell(
      "Confidence",
      `${roll.byConfidence.High + roll.byConfidence.Medium}/${roll.lines}`,
      "priced with comps or a tier",
    ),
  );

  return h(
    "div",
    {},
    h(
      "header",
      { class: "top" },
      h(
        "div",
        { class: "title" },
        h("span", { class: "eyebrow" }, "Private collection"),
        h("h1", {}, "The shelf"),
        h("span", { class: "meta" }, `${roll.bottles} bottles · ${sealed} sealed`),
      ),
      h(
        "button",
        { class: "iconbtn", "aria-label": "Scan a label", onClick: () => ctx.navigate("scan") },
        icon("plus"),
      ),
    ),
    h(
      "div",
      { class: "banner" },
      icon("spark", 16),
      h("span", { class: "grow" }, "Prototype on demo data — stored on this device only."),
    ),
    summary,
    h("div", { class: "search" }, icon("search", 18), search),
    chips,
    countEl,
    listEl,
  );
}

function cell(key, value, sub) {
  return h(
    "div",
    {},
    h("div", { class: "k" }, key),
    h("div", { class: "v num" }, value),
    h("div", { class: "s num" }, sub),
  );
}
