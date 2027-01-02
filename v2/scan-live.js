// Private lab only. Review a new selection locally before any upload.

import {
  mergeReadings,
  labelExtras,
  conflictingDetails,
} from "./view-evidence.js";
import { labelPixels } from "./bottle-photos.js";
import { validCode } from "./catalog.js";
import { readBottle } from "./vision-reader.js";

export function livePanel(form) {
  const el = (tag, text) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    return e;
  };
  const panel = el("section");
  panel.id = "live-label";
  panel.setAttribute("aria-label", "Review label");
  panel.innerHTML = `  <div class="live-crop"></div><div role="status" aria-live="polite"></div><div class="live-review"></div>`;
  form.querySelector("#preview").before(panel);
  const area = panel.querySelector(".live-crop"),
    status = panel.querySelector("[role=status]"),
    review = panel.querySelector(".live-review");
  let generation = 0,
    request;
  const current = (n) =>
    n === generation && panel.isConnected && panel.hasAttribute("open");
  const reset = () => {
    generation++;
    request?.abort();
    area.replaceChildren();
    review.replaceChildren();
    status.textContent = "";
  };
  const stop = () => {
    reset();
    panel.removeAttribute("open");
  };
  for (const event of [
    "input",
    "gift:photo",
    "gift:label",
    "gift:barcode",
    "gift:pick",
  ])
    form.addEventListener(event, (e) => {
      if (!panel.contains(e.target) && e.target.type !== "file") stop();
    });
  let useOffline, waitForDevice;
  // Per-editor only. Reuse completed readings as the next photo arrives.
  const scans = new Map();
  function read(photo) {
    if (!scans.has(photo)) {
      if (scans.size === 3) scans.delete(scans.keys().next().value);
      scans.set(
        photo,
        readBottle(photo).catch(() => {
          scans.delete(photo);
          return "";
        }),
      );
    }
    return scans.get(photo);
  }
  async function checkCode(photos, n) {
    const codes = new Set();
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    for (const photo of photos) {
      if (!current(n)) return;
      const img = new Image();
      img.src = photo;
      await img.decode();
      if (!current(n)) return;
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d").drawImage(img, 0, 0);
      try {
        const value = new BrowserMultiFormatReader()
          .decodeFromCanvas(c)
          .getText();
        if (validCode(value)) codes.add(value.padStart(13, "0"));
      } catch {
        /* A front label usually has no code. */
      }
    }
    if (!current(n) || !codes.size) return;
    const code = [...codes][0];
    const b = el("button", "Check barcode " + code + " offline");
    b.type = "button";
    b.onclick = () => {
      if (!current(n)) return;
      const field = form.elements.barcode;
      if (
        field.value &&
        field.value.padStart(13, "0") !== code &&
        !confirm("Replace the entered barcode?")
      )
        return;
      stop();
      field.value = code;
      form.dispatchEvent(new Event("gift:barcode"));
      form.dispatchEvent(new CustomEvent("gift:local-code", { detail: code }));
      form.querySelector(".scan-note").textContent =
        "Checked the barcode on this device. Review the label before saving.";
      form.querySelector("#label-help").scrollIntoView({ block: "center" });
    };
    if (codes.size === 1) {
      area.append(b);
      return code;
    } else {
      area.append(
        el(
          "p",
          "Different barcodes detected. Check that all photos show the same bottle.",
        ),
      );
      return "multiple";
    }
  }
  const button = (name, handler) => {
    const b = el("button", name);
    b.type = "button";
    b.onclick = () => {
      if (b.isConnected && panel.hasAttribute("open")) return handler();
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
        useOffline(text);
      });
    else button("Try offline reader", () => useOffline(""));
    review.append(
      el(
        "p",
        "You can also enter the bottle manually or choose another photo.",
      ),
    );
  }
  async function inspect(input, n, items, source) {
    const images = Array.isArray(input) ? input : [input];
    const [crop, ...additional] = images;
    if (!current(n)) return;
    area.replaceChildren();
    status.textContent =
      "Checking live access and reading on this device… Nothing sent.";
    const previews = el("div");
    previews.className = "scanViews";
    images.forEach((pixels, i) => {
      const img = new Image();
      img.src = pixels;
      img.alt = items?.[i]?.role || "Selected label area";
      previews.append(img);
    });
    area.append(previews);
    panel.scrollIntoView({ block: "start" });
    // Readiness sends no image or OCR. Overlap it with on-device recognition.
    const availability = fetch("./gemma-review", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const reading = el("details");
    let localCode = "";
    checkCode(items?.map((x) => x.photo) || [source || crop], n)
      .then((code) => {
        localCode = code || "";
        if (current(n) && localCode === "multiple") {
          request?.abort();
          review.replaceChildren();
          status.textContent =
            "Remove the unrelated view before trying again, or enter the bottle manually.";
        }
      })
      .catch(() => {});
    let available = "";
    const local = (async () => {
      if (!items) return read(source || crop);
      const lines = [];
      for (const item of items) {
        if (!current(n)) return "";
        const words = await read(item.photo);
        lines.push(words);
        available = mergeReadings(lines);
      }
      return mergeReadings(lines);
    })()
      .then((value) => value.slice(0, 600).trim())
      .catch(() => "")
      .then((text) => {
        if (current(n)) {
          available = text;
          reading.append(
            el("summary", "Check text read on this device"),
            el("p", text || "No readable text on this device."),
          );
          area.append(reading);
        }
        return text;
      });
    waitForDevice = local;
    const session = await availability;
    const expires = session?.expires;
    const ready =
      session?.ready === true &&
      Number.isSafeInteger(expires) &&
      expires > Date.now();
    if (!current(n)) return;
    if (localCode === "multiple") return;
    if (!ready) {
      status.textContent =
        "Cloudflare unavailable. Reading offline… Nothing sent.";
      const text = await local;
      if (!current(n) || localCode === "multiple") return;
      return fallback(
        text,
        expires && expires <= Date.now()
          ? "Live access expired. Offline only. Nothing was sent."
          : "Cloudflare unavailable. Offline only. Nothing was sent.",
      );
    }
    status.textContent =
      "Gemma available. Send only a label you may share. Cloudflare receives the image shown. The private server also receives any device text ready when you send.";
    if (items)
      status.textContent =
        "Review all " +
        items.length +
        " photos of this bottle. Cloudflare receives these separate views in one request. The private server also receives any device text ready when you send.";
    button(
      items
        ? "Send " + items.length + " views to Cloudflare"
        : "Send this crop to Cloudflare",
      async () => {
        if (!current(n)) return;
        review.replaceChildren();
        // Do not wait for a cold OCR worker before starting the network call.
        // Photo review is independent. Completed local readings can add fields.
        let text = available;
        if (!current(n)) return;
        if (Date.now() >= expires)
          return fallback(text, "Live test expired. Nothing was sent.");
        review.replaceChildren();
        status.textContent = "Checking this label with Cloudflare…";
        request = new AbortController();
        const controller = request;
        const timeout = setTimeout(() => controller.abort(), 32000);
        try {
          const response = await fetch("./gemma-review", {
            method: "POST",
            redirect: "error",
            cache: "no-store",
            headers: {
              "Content-Type": "application/json",
              "X-Label-Consent": "cloudflare-once",
            },
            body: JSON.stringify({
              png: crop,
              additional,
              text,
              consent: true,
            }),
            signal: controller.signal,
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
          const {
            details,
            reason,
            suggestion,
            transcription,
            proposed,
            withheld = [],
          } = await response.json();
          if (!current(n) || localCode === "multiple") return;
          text = available;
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
            type: "Style",
            edition: "Edition / batch",
            year: "Release year",
            distillery: "Distillery",
            country: "Country",
            region: "Region",
            barcode: "Barcode",
          };
          const identified = tentative
            ? transcription
            : { ...details, ...proposed };
          const conflicts = conflictingDetails(text, identified);
          for (const k of conflicts) {
            delete identified[k];
            const label =
              { edition: "batch", year: "release year", abv: "ABV" }[k] || k;
            if (!withheld.includes(label)) withheld.push(label);
          }
          const extras = labelExtras(text, identified);
          if (localCode && !form.elements.barcode.value)
            extras.barcode = localCode;
          for (const key of withheld) {
            const k =
              { ABV: "abv", batch: "edition", "release year": "year" }[key] ||
              key;
            delete extras[k];
          }
          const values = { ...identified, ...extras };
          const entries = Object.entries(labels).filter(([k]) => values[k]);
          const fields = el("div");
          fields.className = "reviewFields";
          const inputs = new Map();
          const existing =
            form.elements.namedItem("name").value ||
            form.elements.barcode.value;
          status.textContent = tentative
            ? "Read from the label · verify before saving. Edit any field or clear a doubtful value."
            : "Check the label, edit any value, then confirm.";
          for (const [k, title] of entries) {
            const field = form.elements.namedItem(k);
            const label = el(
              "label",
              title +
                (field.value
                  ? " · existing"
                  : tentative || proposed?.[k] || extras[k]
                    ? " · verify"
                    : ""),
            );
            const input = el("input");
            input.dataset.fact = k;
            input.autocomplete = "off";
            input.value = field.value || values[k];
            if (field.type === "number") input.inputMode = "decimal";
            input.maxLength = 180;
            label.append(input);
            fields.append(label);
            inputs.set(k, input);
          }
          if (withheld.length)
            review.append(
              el("p", "Left blank for you to check · " + withheld.join(", ")),
            );
          review.append(fields);
          if (Object.keys(extras).length)
            review.append(
              el(
                "small",
                "From this device · " +
                  Object.keys(extras)
                    .map((k) => labels[k])
                    .join(", ") +
                  ". Check against the label.",
              ),
            );
          if (existing)
            review.append(
              el(
                "small",
                "Existing entries are kept unless you edit them here.",
              ),
            );
          if (!tentative)
            review.append(
              el("small", "Global Spirits Inventory · Pace, E. · CC BY 4.0"),
            );
          const confirmLabel = (save) => {
            if (!current(n) || localCode === "multiple") return;
            // Preserve edits if a later reading differs from the open review.
            const late = conflictingDetails(available, identified).filter(
              (k) => inputs.get(k)?.value === String(identified[k]),
            );
            if (
              late.length &&
              !confirm(
                "The device read " +
                  late.map((k) => labels[k]).join(", ") +
                  " differently. Keep the displayed values? Cancel to correct them.",
              )
            )
              return;
            const updates = {};
            for (const [k, input] of inputs) {
              const field = form.elements.namedItem(k);
              const v = input.value.trim();
              const check = field.cloneNode();
              check.value = v;
              if (
                (v && !check.value) ||
                (k === "barcode" && v && !validCode(v)) ||
                !check.checkValidity() ||
                (["name", "brand"].includes(k) && !v) ||
                v.length > 180
              ) {
                status.textContent =
                  "Check " + labels[k] + " before continuing.";
                input.focus();
                return;
              }
              updates[k] = v;
            }
            const proof = updates.proof ?? form.elements.proof.value,
              abv = updates.abv ?? form.elements.abv.value;
            if (proof && abv && Math.abs(+proof - 2 * abv) > 0.11) {
              status.textContent =
                "Proof and ABV disagree. Correct the readings or clear one.";
              return;
            }
            for (const [k, v] of Object.entries(updates))
              form.elements.namedItem(k).value = v;
            stop();
            form.querySelector("#label-help").textContent =
              "Details confirmed. Choose Save bottle to add it to your collection.";
            if (save === "next") form.querySelector("#batch").checked = true;
            if (save) form.requestSubmit();
            else form.elements.namedItem("name").focus();
          };
          if (!existing) {
            button(
              tentative
                ? "I checked the label · save bottle"
                : "Confirm and save bottle",
              () => confirmLabel(true),
            ).classList.add("primary");
            if (form.querySelector("#batch"))
              button(
                tentative
                  ? "I checked the label · save & scan next"
                  : "Save & scan next",
                () => confirmLabel("next"),
              );
          }
          button(
            tentative ? "I verified these details" : "Confirm and fill draft",
            () => confirmLabel(false),
          );
          button("Reject suggestion", () =>
            fallback(text, "Suggestion rejected."),
          );
        } catch {
          if (current(n) && localCode !== "multiple")
            fallback(text, "Live analysis failed. No automatic retry.");
        } finally {
          clearTimeout(timeout);
        }
      },
    );
    button("Use offline only", async () => {
      review.replaceChildren();
      status.textContent = "Reading offline… Nothing sent.";
      const text = await local;
      if (current(n)) useOffline(text);
    });
  }
  return (canvas, offline, combined, source) => {
    form.querySelector(".scan-note").textContent =
      "Add the back or a close-up above for more detail. Only send labels you may share.";
    form.scanCrop = (crop, items, original) => {
      reset();
      panel.setAttribute("open", "");
      useOffline = async (text) => {
        const originalGeneration = generation;
        if (!text && waitForDevice) {
          status.textContent = "Reading offline…";
          text = await waitForDevice;
          if (!current(originalGeneration)) return;
        }
        stop();
        form.querySelector(".scan-note").textContent =
          "Offline review on this device. Choose a new photo to scan again.";
        offline(text || undefined, Array.isArray(crop) ? crop[0] : crop);
      };
      inspect(crop, generation, items, original);
    };
    if (combined) return form.scanCrop(combined.crop, combined.items);
    form.scanCrop(labelPixels(canvas), null, source);
  };
}
