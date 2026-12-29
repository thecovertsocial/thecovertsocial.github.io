import { h, icon, money, initials } from "../lib/dom.js";
import { valueBottle } from "../engine/valuation.js";
import { MARKET_TIERS } from "../data/market.js";

const STATUS = ["Unopened", "Opened", "Finished", "Wishlist"];

export function renderBottle(record, ctx) {
  const value = valueBottle(record, { tiers: MARKET_TIERS });
  const qty = Number(record.qty ?? 1) || 0;

  const detail = (label, value) =>
    value === undefined || value === null || value === "" ? null : [h("dt", {}, label), h("dd", {}, String(value))];

  const comps = record.comps ?? [];

  const addComp = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    if (!(amount > 0)) return;
    const comp = {
      amount,
      source: String(data.get("source") || "Manual comp"),
      date: String(data.get("date") || new Date().toISOString().slice(0, 10)),
    };
    ctx.store.update(record.id, { comps: [...comps, comp] });
    ctx.toast("Comp saved — valuation recalculated");
    ctx.reopenBottle(record.id);
  };

  return h(
    "div",
    { class: "body" },
    h("div", { class: "grab", "aria-hidden": "true" }),
    h(
      "header",
      {},
      h(
        "div",
        {},
        h("span", { class: "eyebrow" }, record.category ?? "Bottle"),
        h("h2", { id: "sheetTitle" }, record.name),
        h(
          "p",
          { class: "small", style: { "margin-top": "4px" } },
          [record.brand, record.edition, record.distillery].filter(Boolean).join(" · "),
        ),
      ),
      h("button", { class: "iconbtn", "aria-label": "Close", onClick: () => ctx.closeSheet() }, icon("close")),
    ),

    h(
      "div",
      { class: "card" },
      h(
        "div",
        { class: "row between" },
        h("span", { class: "eyebrow" }, "Valuation"),
        h(
          "span",
          { class: "conf" },
          h("i", { class: `dot ${String(value.confidence).toLowerCase()}` }),
          `${value.confidence} confidence`,
        ),
      ),
      h("div", { class: "hero-value", style: { "margin-top": "10px" } }, money(value.point)),
      h(
        "div",
        { class: "range num" },
        value.low ? `Indicative range ${money(value.low)} – ${money(value.high)}` : "Not valued yet",
        value.updated ? ` · ${value.updated}` : "",
      ),
      h(
        "ul",
        { class: "why", style: { "margin-top": "14px" } },
        ...value.reasons.map((reason) =>
          h("li", {}, h("i", { class: "pip" }), h("span", {}, h("b", {}, reason.label), " — ", reason.detail)),
        ),
      ),
      h(
        "p",
        { class: "tiny faint", style: { "margin-top": "12px" } },
        "Ranges are indicative. Comps you add always take priority over the curated table.",
      ),
    ),

    h(
      "dl",
      { class: "fields" },
      ...[
        detail("Quantity", qty),
        detail("Status", record.status),
        detail("Proof / ABV", [record.proof ? `${record.proof} proof` : null, record.abv ? `${record.abv}%` : null].filter(Boolean).join(" · ")),
        detail("Age", record.age ? `${record.age} years` : undefined),
        detail("Size", record.size ? `${record.size} mL` : undefined),
        detail("Mash bill", record.mashBill),
        detail("Purchase", [record.price ? money(record.price) : null, record.date].filter(Boolean).join(" · ")),
        detail("Location", record.location),
        detail("Flags", (record.flags ?? []).join(", ")),
        detail("Notes", record.notes),
      ].filter(Boolean),
    ),

    h(
      "div",
      { class: "row", style: { gap: "8px" } },
      h(
        "button",
        {
          class: "btn ghost",
          "aria-label": "Decrease quantity",
          onClick: () => {
            ctx.store.update(record.id, {
              qty: Math.max(0, qty - 1),
              status: qty - 1 === 0 ? "Finished" : record.status,
            });
            ctx.reopenBottle(record.id);
          },
        },
        "−",
      ),
      h(
        "button",
        {
          class: "btn ghost",
          "aria-label": "Increase quantity",
          onClick: () => {
            ctx.store.update(record.id, { qty: qty + 1, status: record.status === "Finished" ? "Unopened" : record.status });
            ctx.reopenBottle(record.id);
          },
        },
        "+",
      ),
      h(
        "select",
        {
          class: "grow",
          "aria-label": "Bottle status",
          value: record.status ?? "Unopened",
          onChange: (event) => {
            ctx.store.update(record.id, { status: event.target.value });
            ctx.reopenBottle(record.id);
          },
        },
        ...STATUS.map((s) => h("option", { value: s, selected: record.status === s }, s)),
      ),
    ),

    h(
      "form",
      { class: "card stack", onSubmit: addComp },
      h("h3", {}, "Add a comparable sale"),
      h(
        "p",
        { class: "small" },
        "Your own comps are the strongest signal — they outrank the curated tier and the cost basis.",
      ),
      h(
        "div",
        { class: "pair" },
        h("div", { class: "field" }, h("label", { for: "compAmount" }, "Amount"), h("input", { id: "compAmount", name: "amount", type: "number", inputmode: "decimal", min: "1", step: "1", placeholder: "245", required: true })),
        h("div", { class: "field" }, h("label", { for: "compDate" }, "Date"), h("input", { id: "compDate", name: "date", type: "date", value: new Date().toISOString().slice(0, 10) })),
      ),
      h("div", { class: "field" }, h("label", { for: "compSource" }, "Source"), h("input", { id: "compSource", name: "source", placeholder: "Auction, secondary group, receipt…" })),
      h("button", { class: "btn primary block", type: "submit" }, "Save comp"),
      comps.length
        ? h(
            "ul",
            { class: "why" },
            ...comps.map((c) =>
              h("li", {}, h("i", { class: "pip" }), h("span", {}, h("b", {}, money(c.amount)), ` — ${c.source} · ${c.date}`)),
            ),
          )
        : h("p", { class: "tiny faint" }, "No comps saved for this bottle yet."),
    ),

    h(
      "button",
      {
        class: "btn ghost block",
        onClick: () => {
          if (!confirm(`Remove ${record.name} from the shelf?`)) return;
          ctx.store.remove(record.id);
          ctx.closeSheet();
          ctx.toast("Removed from the shelf");
        },
      },
      icon("trash", 16),
      "Remove bottle",
    ),
  );
}
