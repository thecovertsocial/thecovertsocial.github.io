/* Camera capture sheet.

   Two ways in, because they fail in different places:
     - getUserMedia  — live rear-camera preview with a shutter, the fast path on
       a modern iPhone in a secure context.
     - <input capture> — the OS camera sheet. It still works when a browser
       withholds getUserMedia, and it is the only path on an insecure origin.

   Either way the photo is read on the device by engine/ocr.js and never
   uploaded. The sheet stops the stream as soon as it closes, so the camera
   light cannot stay on behind the app. */

import { h, icon } from "../lib/dom.js";
import { cameraSupported, startCamera, captureFrame, readLabel } from "../engine/ocr.js";

let stopStream = null;

function stopCamera() {
  stopStream?.();
  stopStream = null;
}

// A closed sheet always releases the camera, however it was closed.
document.getElementById("sheet")?.addEventListener("close", stopCamera);

/**
 * @param {{ctx: object, onText: (text: string) => void}} options
 */
export function openCameraSheet({ ctx, onText }) {
  // `hidden`, `muted` and `autoplay` are boolean properties: the DOM helper
  // assigns them directly, so they need `true`, not `""` (an empty string is
  // falsy and silently leaves the element visible and unmuted).
  const video = h("video", {
    class: "camera",
    playsinline: "",
    autoplay: true,
    muted: true,
    hidden: true,
    "aria-label": "Camera preview",
  });
  const status = h("p", { class: "tiny faint" }, "Point the camera at the front label.");
  const capture = h("button", { class: "btn primary block", disabled: true }, icon("scan", 18), "Capture & read label");
  const file = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true });
  const pick = h("button", { class: "btn ghost block" }, "Choose a photo instead");

  async function read(image, label) {
    capture.disabled = true;
    pick.disabled = true;
    try {
      const text = await readLabel(image, { onStatus: (s) => (status.textContent = s) });
      stopCamera();
      ctx.closeSheet();
      if (text.trim().length < 8) {
        ctx.toast("That label was too blurry to read — try again closer");
        return;
      }
      onText(text);
    } catch (error) {
      status.textContent = error.message;
      capture.disabled = false;
      pick.disabled = false;
    }
  }

  capture.addEventListener("click", async () => {
    try {
      await read(await captureFrame(video), "Capture & read label");
    } catch (error) {
      status.textContent = error.message;
    }
  });

  pick.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const image = file.files?.[0];
    if (image) read(image, "Choose a photo instead");
  });

  ctx.openSheet(
    h(
      "div",
      { class: "body" },
      h("div", { class: "grab", "aria-hidden": "true" }),
      h(
        "header",
        {},
        h("div", {}, h("span", { class: "eyebrow" }, "On-device recognition"), h("h2", {}, "Scan a label")),
        h("button", { class: "iconbtn", "aria-label": "Close", onClick: () => ctx.closeSheet() }, icon("close")),
      ),
      video,
      status,
      h("p", { class: "tiny faint" }, "The photo is read on this phone. Nothing is uploaded."),
      capture,
      pick,
      file,
    ),
  );

  if (!cameraSupported()) {
    status.textContent = "This browser cannot open the camera here. Choose a photo instead.";
    return;
  }
  startCamera(video)
    .then((stop) => {
      stopStream = stop;
      video.hidden = false;
      capture.disabled = false;
    })
    .catch((error) => {
      status.textContent = `Camera unavailable (${error.name === "NotAllowedError" ? "permission denied" : error.message}). Choose a photo instead.`;
    });
}
