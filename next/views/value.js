import { h, icon, money, pct } from "../lib/dom.js";
import { portfolio } from "../engine/valuation.js";
import { duplicates } from "../engine/intake.js";
import { MARKET_TIERS } from "../data/market.js";

const CONF_COLORS = {
  High: "var(--good)",
  Medium: "var(--warn)",
  Low: "var(--bad)",
  None: "var(--faint)",
};

export function renderValue(ctx) {
  const records = ctx.store.get().records;
  const roll = portfolio(records, { tiers: MARKET_TIERS });
  const dupes = duplicates(records);
  const total = Math.max(1, roll.lines);

  const confidenceBar = h(
    "div",
    { class: "meter", role: "img", "aria-label": "Value confidence mix" },
    ...["High", "Medium", "Low", "None"].map((band) =>
      h("i", {
        style: {
          width: `${((roll.byConfidence[band] ?? 0) / total) * 100}%`,
          background: CONF_COLORS[band],
        },
      }),
    ),
  );

  const attention = [
    roll.unpriced.length
      ? `${roll.unpriced.length} bottle${roll.unpriced.length > 1 ? "s" : ""} with no price at all`
      : null,
    roll.stale.length ? `${roll.stale.length} valuation${roll.stale.length > 1 ? "s" : ""} older than a year` : null,
    dupes.length ? `${dupes.length} duplicate group${dupes.length > 1 ? "s" : ""} worth consolidating` : null,
    roll.byConfidence.Low ? `${roll.byConfidence.Low} bottle(s) resting on cost basis only` : null,
  ].filter(Boolean);

  return h(
    "div",
    {},
    h(
      "header",
      { class: "top" },
      h("div", { class: "title" }, h("span", { class: "eyebrow" }, "Portfolio"), h("h1", {}, "Value"), h("span", { class: "meta" }, `${roll.lines} entries · ${roll.bottles} bottles`)),
    ),

    h(
      "div",
      { class: "card" },
      h("span", { class: "eyebrow" }, "Estimated value"),
      h("div", { class: "hero-value", style: { "margin-top": "10px" } }, money(roll.point)),
      h("div", { class: "range num" }, `Indicative range ${money(roll.low)} – ${money(roll.high)}`),
      h(
        "div",
        { class: "row between", style: { "margin-top": "16px" } },
        h("span", { class: "small muted" }, "Cost basis"),
        h("b", { class: "small num" }, money(roll.cost)),
      ),
      h(
        "div",
        { class: "row between", style: { "margin-top": "6px" } },
        h("span", { class: "small muted" }, "Unrealised"),
        h(
          "b",
          { class: "small num", style: { color: (roll.gain ?? 0) >= 0 ? "var(--good)" : "var(--bad)" } },
          roll.gain === undefined
            ? "—"
            : `${roll.gain >= 0 ? "+" : "−"}${money(Math.abs(roll.gain))} (${pct(Math.abs(roll.gainPct ?? 0))})`,
        ),
      ),
    ),

    h(
      "div",
      { class: "card", style: { "margin-top": "12px" } },
      h("h3", {}, "How well is this priced?"),
      h("p", { class: "small", style: { "margin-bottom": "12px" } }, "Every bottle carries a confidence band. High means your own comps or a tight market; Low means cost basis only."),
      confidenceBar,
      h(
        "div",
        { class: "legend" },
        ...["High", "Medium", "Low", "None"].map((band) =>
          h("span", {}, h("i", { class: "swatch", style: { background: CONF_COLORS[band] } }), `${band} · ${roll.byConfidence[band] ?? 0}`),
        ),
      ),
    ),

    h(
      "div",
      { class: "card", style: { "margin-top": "12px" } },
      h("h3", {}, "Concentration"),
      h("p", { class: "small", style: { "margin-bottom": "12px" } }, `Top distillery is ${pct(roll.concentration)} of the value — insurance and diversification both care about this.`),
      h(
        "div",
        { class: "stack", style: { gap: "10px" } },
        ...roll.distilleries.map((row) =>
          h(
            "div",
            {},
            h(
              "div",
              { class: "row between" },
              h("span", { class: "small" }, row.name),
              h("span", { class: "tiny faint num" }, `${money(row.value)} · ${pct(row.share)}`),
            ),
            h("div", { class: "meter", style: { "margin-top": "6px" } }, h("i", { style: { width: `${row.share * 100}%`, background: "var(--gold)" } })),
          ),
        ),
      ),
    ),

    attention.length
      ? h(
          "div",
          { class: "card", style: { "margin-top": "12px" } },
          h("h3", {}, "Needs attention"),
          h(
            "ul",
            { class: "why", style: { "margin-top": "12px" } },
            ...attention.map((line) => h("li", {}, h("i", { class: "pip" }), h("span", {}, line))),
          ),
        )
      : null,

    dupes.length
      ? h(
          "div",
          { class: "card", style: { "margin-top": "12px" } },
          h("h3", {}, "Duplicates"),
          h("p", { class: "small", style: { "margin-bottom": "12px" } }, "The same bottle on more than one line. Consolidating keeps the shelf honest."),
          ...dupes.map((group) =>
            h(
              "div",
              { class: "row between", style: { "margin-bottom": "8px" } },
              h("span", { class: "small" }, group.records[0].name),
              h(
                "button",
                {
                  class: "btn ghost",
                  onClick: () => {
                    const [keep, ...rest] = group.records;
                    const qty = group.records.reduce((n, r) => n + (Number(r.qty) || 0), 0);
                    ctx.store.update(keep.id, { qty });
                    for (const r of rest) ctx.store.remove(r.id);
                    ctx.toast(`Consolidated into ${qty} bottles`);
                    ctx.rerender();
                  },
                },
                `Merge ${group.records.length} lines`,
              ),
            ),
          ),
        )
      : null,

    h(
      "button",
      {
        class: "btn block",
        style: { "margin-top": "14px" },
        onClick: () => exportSchedule(roll, ctx),
      },
      icon("trend", 16),
      "Export insurance schedule (CSV)",
    ),

    h(
      "p",
      { class: "tiny faint", style: { "margin-top": "14px" } },
      "Illustrative tier data for this prototype. A real deployment should replace it with a licensed sales feed or your own comps — the engine already prefers comps.",
    ),
  );
}

function exportSchedule(roll, ctx) {
  const header = ["Bottle", "Brand", "Category", "Distillery", "Proof", "Size (mL)", "Qty", "Low", "Point", "High", "Confidence", "Basis"];
  const lines = roll.valued.map(({ record, qty, value }) =>
    [
      record.name,
      record.brand,
      record.category,
      record.distillery,
      record.proof,
      record.size,
      qty,
      value.low,
      value.point,
      value.high,
      value.confidence,
      value.basis,
    ]
      .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
      .join(","),
  );
  const csv = [header.join(","), ...lines].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: "covert-insurance-schedule.csv",
  });
  link.click();
  URL.revokeObjectURL(url);
  ctx.toast("Schedule exported");
}
