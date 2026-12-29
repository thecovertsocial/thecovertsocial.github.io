/* On-device label reading: real camera capture plus the shipped OCR pipeline.

   Everything here runs on the phone. The three heavy assets are the ones the
   repository already ships at its root (`label-worker.js`, `label-core.js`,
   `eng.traineddata.gz`) and the API is the same Tesseract worker configuration
   `v2/recognize.js` uses on `covert-social-v2.1`: page-segmentation mode 6,
   LSTM only, no language cache, 30 s budget, worker terminated afterwards.
   No API key, no upload, no per-scan cost.

   `next/vendor/tesseract.js` is that library bundled as an ES module so the
   prototype keeps working without a build step. */

import { createWorker } from "../vendor/tesseract.js";

const root = new URL("../../", location.href);

/** Whether this browser can open a camera at all (it needs a secure origin). */
export function cameraSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia);
}

/**
 * Open the rear camera into a <video> element.
 * @param {HTMLVideoElement} video
 * @returns {Promise<() => void>} stop function — always call it
 */
export async function startCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
  video.srcObject = stream;
  await video.play();
  return () => {
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };
}

/**
 * Grab the current frame as a JPEG blob.
 * Downscaled to keep OCR time bounded; the full-resolution frame is not needed
 * to read a label and large frames slow the detector down.
 * @param {HTMLVideoElement} video
 * @param {number} [maxWidth]
 * @returns {Promise<Blob>}
 */
export function captureFrame(video, maxWidth = 1600) {
  const scale = Math.min(1, maxWidth / (video.videoWidth || maxWidth));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((video.videoWidth || maxWidth) * scale);
  canvas.height = Math.round((video.videoHeight || maxWidth) * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not capture the frame."))),
      "image/jpeg",
      0.92,
    ),
  );
}

/**
 * Read label text from an image entirely on this device.
 * @param {Blob|string} image  photo blob or object URL
 * @param {{timeoutMs?: number, onStatus?: (text: string) => void}} [options]
 * @returns {Promise<string>} at most 600 characters, like the shipped reader
 */
export async function readLabel(image, { timeoutMs = 30000, onStatus } = {}) {
  let worker;
  let timer;
  try {
    onStatus?.("Loading the on-device reader…");
    const run = async () => {
      worker = await createWorker("eng", 1, {
        workerPath: new URL("label-worker.js", root).href,
        workerBlobURL: false,
        corePath: new URL("label-core.js", root).href,
        langPath: root.href.slice(0, -1),
        cacheMethod: "none",
        errorHandler: () => {},
      });
      await worker.setParameters({ tessedit_pageseg_mode: "6" });
      onStatus?.("Reading the label…");
      return (await worker.recognize(image)).data.text.slice(0, 600);
    };
    return await Promise.race([
      run(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Label timed out. Enter the name or code.")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
    await worker?.terminate();
  }
}
