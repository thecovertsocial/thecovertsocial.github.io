import { h, icon, money } from "../lib/dom.js";
import { parseLabel, search, mergeCandidate } from "../engine/recognize.js";
import { parseList } from "../engine/intake.js";
import { loadCatalog, catalogReady } from "../lib/catalog.js";
import { SAMPLE_LABELS } from "../data/demo.js";
import { newId } from "../lib/store.js";
import { openCameraSheet } from "./camera.js";

export function renderScan(ctx) {
  const status = h("p", { class: "tiny faint" }, "Catalogue loads on first scan and stays in memory.");
  const facts = h("div", {});
  const results = h("div", { class: "stack" });
  const draftsEl = h("div", { class: "stack" });

  const input = h("textarea", {
    id: "labelText",
    placeholder: "WELLER FULL PROOF\nKENTUCKY STRAIGHT BOURBON\n114 PROOF · 750 ML",
    spellcheck: false,
    "aria-label": "Label text",
  });

  async function recognize(text) {
    if (!text.trim()) return;
    results.replaceChildren(h("div", { class: "skeleton" }), h("div", { class: "skeleton" }));
    facts.replaceChildren();
    let catalog;
    try {
      status.textContent = "Loading the spirits catalogue…";
      catalog = await loadCatalog();
    } catch (error) {
      status.textContent = error.message;
      results.replaceChildren();
      return;
    }
    const parsed = parseLabel(text);
    const started = performance.now();
    const candidates = search(catalog.index, parsed, { limit: 5 });
    const ms = Math.round(performance.now() - started);

    status.textContent = `${catalog.entries.toLocaleString()} bottles indexed in ${catalog.ms} ms · matched in ${ms} ms · ${Math.round(catalog.bytes / 1024)} KB source`;

    const factChips = [
      parsed.fields.proof ? `${parsed.fields.proof} proof` : null,
      parsed.fields.abv ? `${parsed.fields.abv}% ABV` : null,
      parsed.fields.age ? `${parsed.fields.age} yr` : null,
      parsed.fields.size ? `${parsed.fields.size} mL` : null,
      parsed.fields.year ? `${parsed.fields.year}` : null,
      parsed.fields.category,
      ...parsed.flags,
    ].filter(Boolean);

    facts.replaceChildren(
      factChips.length
        ? h("div", { class: "samples", style: { "margin-bottom": "10px" } }, ...factChips.map((f) => h("span", { class: "tag gold" }, f)))
        : h("p", { class: "small faint" }, "No structured fields found on this label."),
      ...parsed.warnings.map((w) => h("p", { class: "small", style: { color: "var(--bad)", "margin-bottom": "8px" } }, w)),
    );

    if (!candidates.length) {
      results.replaceChildren(
        h("div", { class: "empty" }, icon("search", 24), h("h3", {}, "No catalogue match"), h("p", { class: "small" }, "Add it as a new bottle — details stay editable.")),
        h("button", { class: "btn primary block", onClick: () => addBlank(parsed, ctx) }, "Add as a new bottle"),
      );
      return;
    }

    results.replaceChildren(
      ...candidates.map((candidate, index) =>
        h(
          "button",
          {
            class: "candidate",
            dataset: { best: String(index === 0 && candidate.band === "strong") },
            onClick: () => openCandidate(candidate, parsed, ctx),
          },
          h(
            "div",
            { class: "row between" },
            h("b", { class: "small" }, candidate.entry.brand),
            h("span", { class: `tag ${candidate.band === "strong" ? "gold" : ""}` }, candidate.band),
          ),
          h(
            "span",
            { class: "tiny faint" },
            [candidate.entry.distillery, candidate.entry.category, candidate.entry.proof ? `${candidate.entry.proof} proof` : null]
              .filter(Boolean)
              .join(" · "),
          ),
          h("span", { class: "bar" }, h("i", { style: { width: `${Math.round(candidate.score * 100)}%` } })),
          h(
            "span",
            { class: "tiny faint" },
            `${Math.round(candidate.score * 100)}% match`,
            candidate.numericNotes.length ? ` · ${candidate.numericNotes.join(", ")}` : "",
          ),
        ),
      ),
    );
  }

  function openCandidate(candidate, parsed, ctx) {
    const { record } = mergeCandidate({ id: newId(), qty: 1, status: "Unopened" }, candidate, parsed);
    record.name = record.name || [record.brand, record.edition].filter(Boolean).join(" ");
    const rows = Object.entries({
      Brand: record.brand,
      Distillery: record.distillery,
      Category: record.category,
      Proof: record.proof,
      ABV: record.abv,
      Age: record.age,
      Edition: record.edition,
      Size: record.size,
      Flags: (record.flags ?? []).join(", "),
    }).filter(([, v]) => v !== undefined && v !== "");

    ctx.openSheet(
      h(
        "div",
        { class: "body" },
        h("div", { class: "grab", "aria-hidden": "true" }),
        h("header", {}, h("div", {}, h("span", { class: "eyebrow" }, "Review before saving"), h("h2", {}, record.brand)), h("button", { class: "iconbtn", "aria-label": "Close", onClick: () => ctx.closeSheet() }, icon("close"))),
        h(
          "div",
          { class: "row" },
          h("span", { class: `tag ${candidate.band === "strong" ? "gold" : ""}` }, `${Math.round(candidate.score * 100)}% match`),
          h("span", { class: "tiny faint" }, candidate.band === "strong" ? "Strong — safe to save" : "Possible — check the label"),
        ),
        h("dl", { class: "fields" }, ...rows.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, String(v))])),
        candidate.missing.length
          ? h("p", { class: "tiny faint" }, `Not found on the label: ${candidate.missing.join(", ")}`)
          : null,
        h(
          "p",
          { class: "tiny faint" },
          `Source: ${candidate.entry.source ?? "catalogue"} · ${candidate.entry.date ?? ""}`,
        ),
        h(
          "button",
          {
            class: "btn primary block",
            onClick: () => {
              ctx.store.add({ ...record, source: `Global Spirits Inventory · CC BY 4.0 · ${candidate.entry.source ?? ""}` });
              ctx.closeSheet();
              ctx.toast(`${record.brand} added to the shelf`);
              ctx.navigate("shelf");
            },
          },
          "Add to shelf",
        ),
        h("button", { class: "btn ghost block", onClick: () => ctx.closeSheet() }, "Keep scanning"),
      ),
    );
  }

  function addBlank(parsed, ctx) {
    const record = {
      id: newId(),
      name: parsed.fields.category ? `Untitled ${parsed.fields.category}` : "Untitled bottle",
      brand: "",
      category: parsed.fields.category,
      proof: parsed.fields.proof,
      abv: parsed.fields.abv,
      age: parsed.fields.age,
      size: parsed.fields.size ?? 750,
      flags: parsed.flags,
      qty: 1,
      status: "Unopened",
      comps: [],
    };
    ctx.store.add(record);
    ctx.toast("Draft added — edit the details");
    ctx.navigate("shelf");
  }

  // ---- paste-a-list intake ----
  const listInput = h("textarea", {
    placeholder: "Weller Full Proof 2023 750ml $59.99 x2\nEagle Rare 17 $99.99\nLagavulin 16 750ml $94.99",
    "aria-label": "Paste a list of bottles",
    spellcheck: false,
  });

  let parsedDrafts = [];

  function previewList() {
    parsedDrafts = parseList(listInput.value);
    if (!parsedDrafts.length) {
      draftsEl.replaceChildren(h("p", { class: "small faint" }, "Paste one bottle per line."));
      return;
    }
    draftsEl.replaceChildren(
      ...parsedDrafts.map((draft) =>
        h(
          "div",
          { class: "card", style: { padding: "12px 14px" } },
          h(
            "div",
            { class: "row between" },
            h("b", { class: "small" }, draft.name || draft.raw),
            h("span", { class: "tiny faint num" }, [draft.price ? money(draft.price) : null, draft.qty > 1 ? `× ${draft.qty}` : null].filter(Boolean).join(" · ")),
          ),
          h(
            "div",
            { class: "tiny faint", style: { "margin-top": "4px" } },
            [draft.size ? `${draft.size} mL` : null, draft.proof ? `${draft.proof} proof` : null, draft.year, ...draft.flags].filter(Boolean).join(" · ") || "details will need a check",
          ),
        ),
      ),
      h(
        "button",
        {
          class: "btn primary block",
          onClick: () => {
            const records = parsedDrafts.map((draft) => ({
              id: newId(),
              name: draft.name,
              brand: draft.name,
              category: draft.parsed.fields.category,
              proof: draft.proof,
              abv: draft.abv,
              age: draft.age,
              size: draft.size ?? 750,
              qty: draft.qty,
              status: "Unopened",
              price: draft.price,
              date: new Date().toISOString().slice(0, 10),
              flags: draft.flags,
              comps: [],
            }));
            ctx.store.addMany(records);
            listInput.value = "";
            parsedDrafts = [];
            draftsEl.replaceChildren();
            ctx.toast(`${records.length} bottles added`);
            ctx.navigate("shelf");
          },
        },
        `Add ${parsedDrafts.length} bottles`,
      ),
    );
  }

  return h(
    "div",
    {},
    h(
      "header",
      { class: "top" },
      h("div", { class: "title" }, h("span", { class: "eyebrow" }, "Recognition"), h("h1", {}, "Add bottles"), h("span", { class: "meta" }, "Label text, or a whole lot at once")),
    ),

    h(
      "section",
      { class: "scan-hero" },
      h(
        "div",
        { class: "row between" },
        h("h3", {}, "Identify a label"),
        h("span", { class: "tag gold" }, catalogReady() ? "catalogue ready" : "offline catalogue"),
      ),
      h(
        "button",
        {
          class: "btn primary block",
          onClick: () =>
            openCameraSheet({
              ctx,
              onText: (text) => {
                input.value = text;
                recognize(text);
              },
            }),
        },
        icon("camera", 18),
        "Scan with the camera",
      ),
      input,
      h(
        "div",
        { class: "samples" },
        ...SAMPLE_LABELS.map((sample) =>
          h(
            "button",
            {
              class: "sample",
              onClick: () => {
                input.value = sample.text;
                recognize(sample.text);
              },
            },
            sample.label,
          ),
        ),
      ),
      h("button", { class: "btn primary block", onClick: () => recognize(input.value) }, icon("scan", 18), "Recognize label"),
      status,
    ),

    facts,
    results,

    h(
      "section",
      { class: "card stack", style: { "margin-top": "18px" } },
      h("h3", {}, "Add a lot"),
      h("p", { class: "small" }, "Paste a receipt or a list — one bottle per line. Prices, sizes and quantities are parsed out."),
      listInput,
      h(
        "div",
        { class: "row", style: { gap: "8px" } },
        h("button", { class: "btn", onClick: previewList }, "Preview"),
        h("button", { class: "btn ghost", onClick: () => { listInput.value = ""; draftsEl.replaceChildren(); } }, "Clear"),
      ),
      draftsEl,
    ),
  );
}
