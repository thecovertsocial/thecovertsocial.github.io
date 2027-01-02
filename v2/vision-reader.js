// A single short-lived worker bounds the phone's memory use during batch entry.
import { recognize } from "./recognize.js";
let current, shutdown, pending;
function stop() {
  clearTimeout(shutdown);
  current?.terminate();
  current = null;
}
async function neural(photo) {
  if (!globalThis.OffscreenCanvas) throw Error("Use standard OCR");
  const comma = photo.indexOf(",");
  const bytes = Uint8Array.from(atob(photo.slice(comma + 1)), (c) =>
    c.charCodeAt(0),
  );
  const bitmap = await createImageBitmap(
    new Blob([bytes], { type: photo.slice(5, photo.indexOf(";")) }),
  );
  clearTimeout(shutdown);
  if (pending) pending();
  try {
    current ??= new Worker("./bottle-vision.js", { type: "module" });
    return await new Promise((resolve, reject) => {
      const fail = () => {
        clearTimeout(timeout);
        pending = null;
        stop();
        reject(Error("Device reader unavailable"));
      };
      const timeout = setTimeout(fail, 14000);
      pending = fail;
      current.onerror = fail;
      current.onmessage = ({ data }) => {
        if (data.unavailable) return fail();
        clearTimeout(timeout);
        pending = null;
        current.onmessage = current.onerror = null;
        shutdown = setTimeout(stop, 30000);
        resolve(data.text);
      };
      current.postMessage(bitmap, [bitmap]);
    });
  } finally {
    bitmap.close();
  }
}
export async function readBottle(photo, standard = false) {
  if (!standard) {
    try {
      const text = await neural(photo);
      if (text.trim()) return text;
    } catch {
      /* Unsupported device, missing model or cold offline scan. */
    }
  }
  return recognize(photo);
}
