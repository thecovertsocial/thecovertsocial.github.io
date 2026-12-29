// Loaded by the private lab only. Never read the editor's collection photo.
import { labelFocus } from "./label-focus.js";
import { readBottle } from "./vision-reader.js";

export function livePanel(form) {
  const el = (tag, text) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    return e;
  };
  const panel = el("details");
  panel.id = "live-label";
  panel.innerHTML = `<summary>Live Gemma • new test photo</summary>
  <p>Use a bottle label you have permission to test. Keep people and private details outside the frame. Choosing a photo stays local.</p>
  <div class="actions"><label class="file">Take photo<input type="file" accept="image/*" capture="environment" hidden></label>
  <label class="file">Choose photo<input type="file" accept="image/*" hidden></label></div>
  <div class="live-crop"></div><div role="status" aria-live="polite"></div><div class="live-review"></div>`;
  form.querySelector("#preview").after(panel);
  const area = panel.querySelector(".live-crop"),
    status = panel.querySelector("[role=status]"),
    review = panel.querySelector(".live-review");
  let generation = 0,
    request;
  const current = (n) => n === generation && panel.isConnected && panel.open;
  const reset = () => {
    generation++;
    request?.abort();
    area.replaceChildren();
    review.replaceChildren();
    status.textContent = "";
  };
  const stop = () => {
    reset();
    panel.remove();
  };
  for (const event of [
    "input",
    "gift:photo",
    "gift:label",
    "gift:barcode",
    "gift:pick",
  ])
    form.addEventListener(event, (e) => {
      if (!panel.contains(e.target)) stop();
    });
  panel.ontoggle = async () => {
    if (!panel.open) return reset();
    const n = generation;
    try {
      const res = await fetch("./gemma-review", {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      const data = res.ok ? await res.json() : null;
      if (current(n))
        status.textContent = data?.ready
          ? "Live test available until " +
            new Date(data.expires).toLocaleString() +
            ". You’ll approve each upload."
          : data?.expires && data.expires <= Date.now()
            ? "Live test expired. You can still scan offline."
            : "Live analysis unavailable. You can still scan offline.";
    } catch {
      if (current(n))
        status.textContent = "Offline. You can still scan on this device.";
    }
  };
  const button = (name, handler) => {
    const b = el("button", name);
    b.type = "button";
    b.onclick = () => {
      if (b.isConnected && panel.open) return handler();
    };
    review.append(b);
    return b;
  };
  function fallback(text, message) {
    status.textContent = message;
    review.replaceChildren();
    if (text)
      button("Show offline suggestions", () => {
        if (!panel.isConnected) return;
        form.dispatchEvent(new CustomEvent("gift:label", { detail: text }));
      });
    review.append(
      el(
        "p",
        "You can also enter the bottle manually or choose another photo.",
      ),
    );
  }
  async function inspect(crop, n) {
    if (!current(n)) return;
    area.replaceChildren();
    status.textContent = "Reading the selected area on this device…";
    const img = new Image();
    img.src = crop;
    img.alt = "Selected label area";
    img.style.cssText =
      "display:block;max-width:100%;max-height:260px;margin:auto";
    area.append(img);
    // Readiness sends no image or OCR. Overlap it with on-device recognition.
    const availability = fetch("./gemma-review", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    let text = "";
    try {
      text = (await readBottle(crop)).slice(0, 600).trim();
    } catch {}
    if (!current(n)) return;

    const reading = el("details");
    reading.append(
      el("summary", "Check text read on this device"),
      el("p", text || "No readable text on this device."),
    );
    area.append(reading);
    const session = await availability;
    const expires = session?.expires;
    const ready =
      session?.ready === true &&
      Number.isSafeInteger(expires) &&
      expires > Date.now();
    if (!current(n)) return;
    if (!ready)
      return fallback(
        text,
        expires && expires <= Date.now()
          ? "Live access expired. Nothing was sent."
          : "Live testing unavailable. Nothing was sent.",
      );
    status.textContent =
      "Nothing sent yet. Sending shares this crop and its OCR text with the private preview server. Only the pictured crop goes to Cloudflare Workers AI for Gemma analysis.";
    button("Send this crop to Cloudflare", async () => {
      if (!current(n)) return;
      if (Date.now() >= expires)
        return fallback(text, "Live test expired. Nothing was sent.");
      review.replaceChildren();
      status.textContent = "Checking this label with Cloudflare…";
      request = new AbortController();
      try {
        const response = await fetch("./gemma-review", {
          method: "POST",
          redirect: "error",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            "X-Label-Consent": "cloudflare-once",
          },
          body: JSON.stringify({ png: crop, text, consent: true }),
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(32000)]),
        });
        if (response.status === 429 && current(n))
          return fallback(
            text,
            "Cloudflare or the preview is busy or at its limit. No retry was sent.",
          );
        if ([401, 403].includes(response.status) && current(n))
          return fallback(
            text,
            "Live access needs checking. No retry was sent. Continue offline.",
          );
        if (!response.ok) throw Error();
        const { details, reason, suggestion, transcription } =
          await response.json();
        if (!current(n)) return;
        const tentative =
          !details &&
          reason === "transcription" &&
          transcription?.name &&
          transcription.brand;
        if (!details?.name && !tentative) {
          const explanations = {
            measurement:
              "Both scans point to the same name, but a label measurement is unclear. Check the proof, age and size.",
            ambiguous:
              "Gemma flagged unclear label text. Include the full bottle name and release.",
            local:
              "The device could not narrow the label to one catalog bottle. Check the device text and include the brand and variety.",
            disagreement:
              "The two scans could not agree on one catalog bottle. Include the full name and proof.",
            release:
              "This scan found a batch or vintage. Verify the release manually.",
            conflict:
              "A number on the label conflicts with the other reading or catalog. Check the proof, age and size.",
            schema:
              "Gemma did not provide enough verifiable label text. Try a closer, glare-free crop.",
            brand: "The brand could not be verified against the catalog.",
          };
          fallback(
            text,
            "Uncertain match. " +
              (explanations[reason] ||
                "Gemma and the device could not verify a single bottle."),
          );
          reading.open = true;
          if (reason === "measurement" && suggestion) {
            review.prepend(
              el(
                "p",
                "Possible bottle · " +
                  suggestion +
                  " · Global Spirits Inventory, Pace, E. (CC BY 4.0)",
              ),
            );
          }
          return;
        }
        const labels = {
          name: "Bottle",
          brand: "Brand",
          category: "Category",
          proof: "Proof",
          age: "Age (years)",
          abv: "ABV (%)",
          size: "Size (mL)",
        };
        const entries = Object.entries(
          tentative
            ? { name: transcription.name, brand: transcription.brand }
            : details,
        ).filter(([k, v]) => Object.hasOwn(labels, k) && v);
        status.textContent = tentative
          ? "Unverified Gemma reading. Check the full brand and variety against your bottle. Only the name and brand will be copied."
          : "Check these catalog details against your label before confirming.";
        for (const [k, v] of entries)
          review.append(el("p", labels[k] + " · " + v));
        if (!tentative)
          review.append(
            el("small", "Global Spirits Inventory · Pace, E. · CC BY 4.0"),
          );
        const confirmLabel = (save) => {
          if (!current(n)) return;
          if (
            form.elements.barcode.value ||
            entries.some(([k]) => form.elements.namedItem(k).value)
          ) {
            status.textContent =
              "Start with a blank draft to avoid replacing entered details.";
            return;
          }
          for (const [k, v] of entries) form.elements.namedItem(k).value = v;
          stop();
          form.querySelector("#label-help").textContent =
            "Confirmed test draft. Choose Save bottle to add it to this tab.";
          if (save) form.requestSubmit();
          else form.elements.namedItem("name").focus();
        };
        if (!tentative)
          button("Confirm and save bottle", () => confirmLabel(true));
        button(
          tentative
            ? "I verified the name and brand"
            : "Confirm and fill draft",
          () => confirmLabel(false),
        );
        button("Reject suggestion", () =>
          fallback(text, "Suggestion rejected."),
        );
      } catch {
        if (current(n))
          fallback(text, "Live analysis failed. No automatic retry.");
      }
    });
    button("Use offline only", () => fallback(text, "Nothing was sent."));
  }
  for (const input of panel.querySelectorAll("input"))
    input.onchange = async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      reset();
      const n = generation;
      status.textContent = "Preparing local preview…";
      try {
        const image = await createImageBitmap(file);
        if (!current(n)) {
          image.close();
          return;
        }
        const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(image.width * scale));
        c.height = Math.max(1, Math.round(image.height * scale));
        c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
        image.close();
        labelFocus(
          area,
          c.toDataURL("image/png"),
          (crop) => inspect(crop, n),
          650,
        );
        for (const slider of [...area.querySelectorAll("input")].slice(0, 2))
          slider.value = "100";
        area.querySelector("p").textContent =
          "Keep the full brand at the top and variety at the bottom. Crop out people and private details.";
        area.querySelector("button").textContent = "Review crop on device";
        area.querySelector("details").open = true;
        status.textContent = "";
      } catch {
        if (current(n))
          fallback("", "Cannot open this photo. Nothing was sent.");
      }
    };
}
