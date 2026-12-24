import { reference } from "./reference.js";
import { sameCode } from "./providers.js";
import { fields, fill } from "./intelligence/fill.js";

let reader;
export function attachCatalog(form, fresh, prices) {
  const box = form.querySelector("#label-help"),
    generated = new Map(),
    touched = new Set();
  const input = (k) => form.elements.namedItem(k);
  let job, timeout;
  const note = (text) => {
    box.textContent = text;
  };
  const entry = () =>
    Object.fromEntries(
      ["name", "barcode", "source", ...fields].map((k) => [
        k,
        input(k).value.trim(),
      ]),
    );
  function set(k, v) {
    if (!v || !input(k) || input(k).value || touched.has(k)) return;
    input(k).value = String(v);
    generated.set(k, input(k).value);
  }
  function clear() {
    job = null;
    clearTimeout(timeout);
    for (const [k, v] of generated)
      if (input(k).value === v) input(k).value = "";
    generated.clear();
    note("");
  }
  function apply(candidate) {
    const current = entry();
    const patch = fill(
      current,
      { candidates: [candidate], selected: candidate.id },
      [...touched],
    );
    for (const key of [...patch.applied, "source"]) set(key, patch.row[key]);
    note(
      (candidate.strong
        ? candidate.confidence + " confidence"
        : "Selected label") +
        " · " +
        candidate.label +
        " · Check the details before saving.",
    );
    prices();
  }
  function result({ data }) {
    if (!form.isConnected || data.ticket !== job) return;
    if (data.unavailable) {
      note("Local index unavailable. Enter the label manually.");
      return;
    }
    const candidates = data.candidates;
    const best = candidates.find((c) => c.strong);
    if (best && fresh) {
      apply(best);
      return;
    }
    note(
      candidates.length
        ? "Check the expression on your label. Choose one to fill blank fields."
        : "",
    );
    for (const c of candidates.slice(0, 3)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent =
        c.label + (c.fields.proof ? " · " + c.fields.proof + " proof" : "");
      b.addEventListener("click", () => apply(c));
      box.append(b);
    }
  }
  function search() {
    clear();
    const { barcode, name } = entry();
    const exact = reference.find((r) => sameCode(r.barcode, barcode));
    if (fresh && exact && (!name || name === exact.name)) {
      const current = entry();
      if (
        fields.some(
          (k) =>
            current[k] &&
            exact[k] &&
            current[k].toLowerCase() !== String(exact[k]).toLowerCase(),
        )
      ) {
        note("The barcode and entered details disagree. Check the label.");
        return;
      }
      for (const k of ["name", ...fields, "source"]) set(k, exact[k]);
      note("Matched a checked barcode. Confirm the label and size.");
      prices();
    }
    if (entry().name.length < 3) return;
    const ticket = (job = crypto.randomUUID());
    timeout = setTimeout(() => {
      if (!form.isConnected || job !== ticket) return;
      try {
        reader ??= new Worker("./gift-labels.js", { type: "module" });
        reader.onmessage = result;
        reader.onerror = () => {
          reader?.terminate();
          reader = null;
          note("Use manual entry while the catalog is unavailable.");
        };
        reader.postMessage({ ticket, row: entry() });
      } catch {
        note("Enter the label manually on this device.");
      }
    }, 220);
  }
  form.addEventListener("input", (e) => {
    const k = e.target.name;
    generated.delete(k);
    if (k === "barcode" || k === "name") {
      if (k === "name") touched.delete(k);
      search();
    } else if (fields.includes(k) || k === "source") {
      touched.add(k);
      // Re-run against the new facts if a reply is still in flight.
      if (!generated.size && job) search();
    }
  });
  form.addEventListener("gift:barcode", search);
  form.addEventListener("gift:pick", clear);
  if (!fresh) search();
}
