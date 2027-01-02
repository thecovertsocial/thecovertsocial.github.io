import approvals from "./intelligence/approvals.json" with { type: "json" };
import { reference } from "./reference.js";
import { sameCode } from "./providers.js";
import { fields, fill, compatibleListing } from "./intelligence/fill.js";

let reader;
const element = (tag, text, className) => {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
};
const button = (label, action) => {
  const b = element("button", label);
  b.type = "button";
  b.addEventListener("click", action);
  return b;
};
const differs = (a, b) =>
  a &&
  b &&
  (Number.isFinite(+a) && Number.isFinite(+b)
    ? Number(a) !== Number(b)
    : String(a).toLowerCase() !== String(b).toLowerCase());
function checkedFor(row) {
  return reference.find(
    (r) =>
      r.name.toLowerCase() === row.name.toLowerCase() &&
      !row.year &&
      !row.edition &&
      !row.barcode &&
      r.proof &&
      !fields.some((k) => differs(row[k], r[k])),
  );
}
function renderPrices(form, listing, row) {
  const panel = form.querySelector("#listing");
  form.querySelector(".see-prices")?.remove();
  panel.replaceChildren();
  if (!compatibleListing(row, listing)) return;
  const now = new Date().toISOString().slice(0, 10);
  const entries = listing.entries.filter((e) => e.date <= now);
  if (!entries.length) return;
  panel.append(
    element(
      "strong",
      listing.name + " · " + listing.size + " mL · " + listing.proof + " proof",
    ),
    element(
      "p",
      "Check the size and release. These dated references do not change your estimate.",
    ),
  );
  for (const e of entries) {
    const d = element("details", "");
    d.append(
      element("summary", "USD " + e.amount.toFixed(2) + " · " + e.kind),
      element(
        "p",
        "Retrieved " +
          e.date +
          " · " +
          e.source +
          (e.edition ? " · " + e.edition : ""),
      ),
    );
    const link = element("a", "View source");
    link.href = e.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    d.append(link);
    panel.append(d);
  }
  const credit = element("small", "Adapted from ");
  for (const [name, url] of [
    ["BarrelDex", "https://barreldex.com/data/"],
    ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
  ]) {
    const a = element("a", name);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    credit.append(a, " · ");
  }
  credit.append("Original sources credited above. No resale estimate.");
  panel.append(credit);
  const box = form.querySelector("#label-help");
  if (!box.querySelector(".see-prices")) {
    const jump = button("See dated price references", () => {
      panel.closest("details").open = true;
      panel.scrollIntoView({ block: "center" });
    });
    jump.className = "see-prices";
    box.append(jump);
  }
}

export function attachCatalog(form, fresh, prices) {
  const box = form.querySelector("#label-help"),
    generated = new Map(),
    touched = new Set();
  const input = (k) => form.elements.namedItem(k);
  let job,
    timeout,
    photoText = "";
  const note = (text) => {
    box.textContent = text;
  };
  const entry = () =>
    Object.fromEntries(
      ["name", "barcode", ...fields].map((k) => [k, input(k).value.trim()]),
    );
  function set(k, v) {
    if (!v || !input(k) || input(k).value || touched.has(k)) return;
    input(k).value = String(v);
    generated.set(k, input(k).value);
  }
  function invalidate() {
    job = null;
    clearTimeout(timeout);
    note("");
    form.querySelector("#listing").replaceChildren();
  }
  function clear() {
    invalidate();
    for (const [k, v] of generated)
      if (input(k).value === v) input(k).value = "";
    generated.clear();
  }
  function photoOffer() {
    const match = checkedFor(entry());
    if (!match) return;
    const b = button("Find a photo · " + match.size + " mL", () => {
      if (checkedFor(entry()) !== match) return;
      if (
        !confirm(
          "Does your " +
            match.size +
            " mL bottle match barcode " +
            match.barcode +
            "? This will enter the code and request a photo from Open Food Facts. Only the barcode is sent.",
        )
      )
        return;
      form.dispatchEvent(
        new CustomEvent("gift:lookup", { detail: match.barcode }),
      );
    });
    box.append(b);
  }
  function apply(candidate, hints = {}, fromPhoto = false) {
    const current = entry();
    const patch = fill(
      current,
      { candidates: [candidate], selected: candidate.id },
      [...touched],
    );
    if (fromPhoto && !candidate.brandOnly) {
      set("name", candidate.label.replaceAll(" · ", " ").slice(0, 180));
      for (const [k, v] of Object.entries(hints)) set(k, v);
    }
    for (const k of patch.applied) set(k, patch.row[k]);
    const certainty = candidate.strong
      ? candidate.confidence + " confidence"
      : "Confirmed by you";
    const credit = candidate.family ? candidate.source : patch.row.source;
    const printed = Object.keys(hints).filter(
      (k) => !current[k] && !touched.has(k),
    );
    const evidence = [
      credit,
      candidate.secondary,
      certainty,
      patch.applied.filter((k) => !printed.includes(k)).join(", "),
      fromPhoto && !candidate.brandOnly && printed.length
        ? "Label photo · " + printed.join(", ")
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (credit) {
      if (
        generated.has("source") &&
        !touched.has("source") &&
        generated.get("source") === input("source").value
      )
        input("source").value = "";
      set("source", evidence);
    }
    note(certainty + " · " + candidate.label);
    box.append(
      element(
        "small",
        (candidate.family ? "Checked reference" : "Global Spirits Inventory") +
          " · " +
          candidate.date +
          " · Check details before saving.",
      ),
    );
    if (credit && input("source").value !== evidence)
      box.append(element("small", credit));
    if (!candidate.family && candidate.source.startsWith("https://")) {
      const a = element("a", "View source");
      a.href = candidate.source;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      box.append(a);
    }
    if (candidate.brandOnly) {
      generated.delete("brand");
      generated.delete("source");
      note("Brand selected. Enter the exact bottle name to continue.");
      input("name").focus();
    }
    photoOffer();
    prices();
  }
  function result({ data }) {
    if (!form.isConnected || data.ticket !== job) return;
    if (data.unavailable) {
      form.dispatchEvent(new Event("gift:catalog-error"));
      note(
        "Offline catalog unavailable. Check your connection and retry, or enter the bottle manually.",
      );
      box.append(
        button("Retry offline catalog", () => search({ reset: false })),
      );
      return;
    }
    const { candidates, hints, listing } = data;
    if (data.conflict) {
      note(
        "The label details disagree. Check age, size, strength, batch and release year.",
      );
      return;
    }
    const best = candidates.find((c) => c.strong);
    if (best && fresh && !photoText) {
      apply(best);
      renderPrices(form, listing, entry());
      return;
    }
    const fromPhoto = !!photoText;
    note(
      candidates.length || data.printed
        ? fromPhoto
          ? "From your photo · confirm the expression"
          : "Choose the label to fill blank fields"
        : fromPhoto
          ? "Move closer so the name fills the frame. Avoid glare or correct the text below."
          : "",
    );
    if (fresh && data.related?.length) {
      const list = element("details", "");
      list.append(
        element("summary", "Similar names · check label"),
        element("small", "DramValue · CC0 · names only. No details verified."),
      );
      for (const name of data.related) {
        list.append(
          button(name, () => {
            input("name").value = name;
            input("name").dispatchEvent(new Event("input", { bubbles: true }));
          }),
        );
      }
      box.append(list);
    }
    if (data.multiple)
      note(
        "More than one possible brand. Crop to one label or confirm just the brand.",
      );
    if (data.needsYear) {
      note(
        "This label has dated releases. Check the year on your bottle before choosing an edition.",
      );
      box.append(
        button("Enter release year", () => {
          const year = input("year");
          year.closest("details").open = true;
          year.focus();
          year.scrollIntoView({ block: "center" });
        }),
      );
    }
    if (fromPhoto && data.printed && fresh) {
      const { listing: verified, hints: printed } = data.printed;
      const use = button("Use printed label · " + verified.name, () => {
        if (data.ticket !== job) return;
        set("name", verified.name);
        for (const [k, v] of Object.entries(printed)) set(k, v);
        set(
          "source",
          "Label confirmed · compared with BarrelDex (barreldex.com) · CC BY 4.0",
        );
        note("Check the size and release before saving.");
        prices();
        renderPrices(form, verified, entry());
      });
      use.append(
        element(
          "small",
          verified.proof +
            " proof · " +
            verified.size +
            " mL · matches BarrelDex retail reference",
        ),
      );
      box.append(use);
    }
    for (const c of candidates) {
      const b = button(c.label, () => {
        apply(c, hints, fromPhoto);
        renderPrices(form, listing, entry());
      });
      if (c.brandOnly)
        b.append(element("small", "Use brand only · verify spelling"));
      else if (c.family)
        b.append(element("small", "Partial text · check the full name"));
      b.append(
        element(
          "small",
          [
            c.fields.abv && c.fields.abv + "% ABV",
            c.fields.proof && c.fields.proof + " proof",
            c.fields.category,
            c.date,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      box.append(b);
    }
    if (fromPhoto && Object.keys(hints).length) {
      const details = button("Use only the printed details", () => {
        if (data.ticket !== job) return;
        for (const [k, v] of Object.entries(hints)) set(k, v);
        note("Read on this device. Verify the printed details before saving.");
        prices();
      });
      details.append(
        element(
          "small",
          Object.entries(hints)
            .map(([k, v]) =>
              k === "edition"
                ? v
                : k === "year"
                  ? "Release " + v
                  : v +
                    ({
                      age: " years",
                      proof: " proof",
                      abv: "% ABV",
                      size: " mL",
                    }[k] || ""),
            )
            .join(" · "),
        ),
      );
      box.append(details);
    }
    renderPrices(form, listing, entry());
    if (!fromPhoto) photoOffer();
    else if (
      !form.contains(document.activeElement) ||
      document.activeElement.tagName !== "INPUT"
    )
      box.scrollIntoView({ block: "center" });
  }
  function search({ reset = true } = {}) {
    if (reset) clear();
    else invalidate();
    const { barcode, name } = entry();
    const exact = reference.find((r) => sameCode(r.barcode, barcode));
    if (!photoText && fresh && exact && (!name || name === exact.name)) {
      const current = entry();
      if (fields.some((k) => differs(current[k], exact[k]))) {
        note("The barcode and entered details disagree. Check the label.");
        return;
      }
      for (const k of ["name", ...fields, "source"]) set(k, exact[k]);
      note("Matched a checked barcode. Confirm the label and size.");
      prices();
    }
    if (!photoText && fresh && !name && !exact && barcode) {
      const label = approvals.find((x) => sameCode(x.barcode, barcode));
      if (label && !fields.some((k) => input(k).value)) {
        note(
          "Possible match from a label approval. Check the physical bottle before using the name.",
        );
        const attribution =
          "COLA Cloud LLC · TTB " +
          label.approval +
          " · " +
          label.date +
          " · CC BY 4.0";
        const a = element("a", "Dataset");
        a.href =
          "https://huggingface.co/datasets/cola-cloud/whiskey-beer-and-california-wine-label-metadata";
        const license = element("a", "CC BY 4.0");
        license.href = "https://creativecommons.org/licenses/by/4.0/";
        for (const link of [a, license]) {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        box.append(
          button(label.name, () => {
            if (!sameCode(input("barcode").value, label.barcode)) return;
            set("name", label.name);
            set("brand", label.brand);
            set("source", attribution);
            note("Name confirmed. Check size and strength on the bottle.");
            prices();
          }),
          element("small", attribution + " · adapted from approval data"),
          a,
          " · ",
          license,
        );
      }
    }
    if (!photoText && entry().name.length < 3) return;
    const ticket = (job = crypto.randomUUID());
    timeout = setTimeout(
      () => {
        if (!form.isConnected || job !== ticket) return;
        try {
          reader ??= new Worker("./gift-labels.js", { type: "module" });
          reader.onmessage = result;
          reader.onerror = () => {
            form.dispatchEvent(new Event("gift:catalog-error"));
            reader?.terminate();
            reader = null;
            if (form.isConnected && job === ticket)
              note("Use manual entry while the catalog is unavailable.");
          };
          reader.postMessage({ ticket, row: entry(), text: photoText });
        } catch {
          note("Enter the label manually on this device.");
        }
      },
      photoText ? 0 : 220,
    );
  }
  form.addEventListener("input", (e) => {
    const k = e.target.name;
    generated.delete(k);
    if (k === "barcode" || k === "name") {
      photoText = "";
      search();
    } else if (fields.includes(k) || k === "source") {
      touched.add(k);
      if (k !== "source") search({ reset: false });
    }
  });
  form.addEventListener("gift:barcode", () => {
    photoText = "";
    search();
  });
  form.addEventListener("gift:pick", () => {
    photoText = "";
    clear();
  });
  form.addEventListener("gift:picked", () => search({ reset: false }));
  form.addEventListener("gift:photo", () => {
    photoText = "";
    invalidate();
  });
  form.addEventListener("gift:label", (e) => {
    photoText = e.detail;
    search({ reset: false });
  });
  if (!fresh) search();
}
