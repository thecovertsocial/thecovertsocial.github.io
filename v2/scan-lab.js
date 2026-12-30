import { livePanel } from "./scan-live.js";
import { readLibrary, writeLibrary, forgetLibrary } from "./device-library.js";
// Tab memory by default. Only an explicit action persists the collection.
const bottle = {
  name: "Sample Reserve",
  brand: "Sample",
  category: "Bourbon",
  size: "750",
  proof: "90",
  qty: 1,
  status: "Unopened",
  id: "practice",
  notes: "Fictional bottle for price comparison tests.",
};
let rows = [bottle],
  rev = 0;
export async function request(path, data) {
  if (path === "load") {
    const local = await readLibrary(data.knownRevision).catch((e) => {
      if (e.name === "SecurityError" && typeof data.knownRevision !== "string")
        return null;
      throw e;
    });
    if (local)
      return {
        ...local,
        device: true,
        owner: "lab",
        me: "lab",
        links: [],
        owners: [],
      };
    if (typeof data.knownRevision === "string")
      throw Error("Device copy removed. Back up this tab before reloading.");
    return {
      rows,
      rev,
      device: false,
      owner: "lab",
      me: "lab",
      links: [],
      owners: [],
    };
  }
  if (path === "keep") {
    const stamp = await writeLibrary(data.rows, [], undefined);
    return { rev: stamp, device: true };
  }
  if (path === "forget") {
    await forgetLibrary(data.rev);
    rows = data.rows;
    rev++;
    return { rev, device: false };
  }
  if (path === "save") {
    if (typeof data.rev === "string")
      return { rev: await writeLibrary(data.rows, data.base, data.rev) };
    rows = data.rows;
    return { rev: ++rev };
  }
  throw Error("This preview supports local bottle testing only.");
}
export function examples(row) {
  if (row.id !== bottle.id) return;
  return {
    schema: "covert-quotes-1",
    quotes: [
      {
        source: "Example A",
        type: "secondary",
        amount: 60,
        low: 55,
        high: 70,
        samples: 12,
      },
      {
        source: "Example B",
        type: "secondary",
        amount: 65,
        low: 60,
        high: 72,
        samples: 6,
      },
      { source: "Example C", type: "hammer", amount: 48, samples: 1 },
      { source: "Example D", type: "inclusive", amount: 56, samples: 1 },
    ].map((q) => ({
      ...q,
      name: bottle.name,
      brand: bottle.brand,
      size: 750,
      proof: 90,
      currency: "USD",
      date: "2026-01-01",
    })),
  };
}

// No user file, account, hosted endpoint or inventory in this exercise.
export function practice(form) {
  if (!form.isConnected) return;
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const panel = el("details"),
    content = el("div");
  panel.id = "gemma-practice";
  panel.append(el("summary", "Try Gemma • public labels (replay)"), content);
  form.querySelector("footer").before(panel);
  const scan = livePanel(form);
  const stop = () => panel.remove();
  for (const event of [
    "input",
    "gift:barcode",
    "gift:photo",
    "gift:label",
    "gift:pick",
  ])
    form.addEventListener(event, (e) => {
      if (!panel.contains(e.target)) stop();
    });
  panel.addEventListener(
    "toggle",
    async () => {
      if (!panel.open) return;
      content.textContent = "Loading reviewed examples…";
      try {
        const res = await fetch("./gemma-practice.json", {
          credentials: "same-origin",
          redirect: "error",
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        const samples = await res.json();
        const select = el("select"),
          body = el("div");
        select.setAttribute("aria-label", "Public label");
        for (let i = 0; i < samples.length; i++)
          select.append(new Option("Bottle " + (i + 1), String(i)));
        const render = () => {
          const sample = samples[select.selectedIndex],
            img = el("img");
          img.src = sample.png;
          img.alt = "Cropped public bottle label";
          img.style.maxWidth = "100%";
          const credit = el(
            "a",
            "Open Food Facts contributors · cropped · CC BY-SA 3.0",
          );
          credit.href = sample.source;
          credit.target = "_blank";
          credit.rel = "noopener noreferrer";
          body.replaceChildren(img, el("p"), credit);
          const license = el("a", " License");
          license.href = "https://creativecommons.org/licenses/by-sa/3.0/";
          license.target = "_blank";
          license.rel = "noopener noreferrer";
          body.append(license);
          if (!sample.details) {
            body.append(
              el(
                "p",
                "Uncertain match. Check the label manually or use the offline scanner.",
              ),
            );
            return;
          }
          body.append(
            el("h3", "Check this suggestion"),
            el(
              "p",
              "Gemma and local OCR agree on a catalog entry. Verify the bottle and release before saving.",
            ),
          );
          const labels = {
            name: "Bottle",
            brand: "Brand",
            category: "Category",
            age: "Age (years)",
            proof: "Proof",
            abv: "ABV (%)",
            size: "Size (mL)",
          };
          const entries = Object.entries(sample.details).filter(
            ([k, v]) => Object.hasOwn(labels, k) && v,
          );
          for (const [key, value] of entries)
            body.append(el("p", labels[key] + " · " + value));
          body.append(
            el("small", "Pace, E. · Global Spirits Inventory · CC BY 4.0"),
          );
          const confirm = el("button", "Confirm and fill draft");
          confirm.type = "button";
          confirm.onclick = () => {
            if (
              !confirm.isConnected ||
              !panel.open ||
              !form.isConnected ||
              form.elements.barcode.value ||
              entries.some(([k]) => form.elements.namedItem(k).value)
            )
              return;
            for (const [key, value] of entries)
              form.elements.namedItem(key).value = value;
            stop();
            form.querySelector("#label-help").textContent =
              "Practice draft filled. Check all fields before saving.";
          };
          body.append(confirm);
        };
        select.onchange = render;
        content.replaceChildren(
          el(
            "p",
            "Replay a private test using licensed label crops. Your photos stay on this device.",
          ),
          select,
          body,
        );
        render();
      } catch {
        content.textContent =
          "Practice labels unavailable. Use the offline scanner or enter the label manually.";
      }
    },
    { once: true },
  );
  return scan;
}
