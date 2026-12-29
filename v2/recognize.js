import { createWorker } from "tesseract.js";

// The language model and WebAssembly runtime are shipped with both builds.
// A private label never leaves the device during recognition.
export async function recognize(photo) {
  let worker, timeout;
  try {
    const run = async () => {
      worker = await createWorker("eng", 1, {
        workerPath: new URL("./label-worker.js", location.href).href,
        workerBlobURL: false,
        corePath: new URL("./label-core.js", location.href).href,
        langPath: new URL("./", location.href).href.slice(0, -1),
        cacheMethod: "none",
        errorHandler: () => {},
      });
      await worker.setParameters({ tessedit_pageseg_mode: "6" });
      return (await worker.recognize(photo)).data.text.slice(0, 600);
    };
    return await Promise.race([
      run(),
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(Error("Label timed out. Enter the name or code.")),
          30000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timeout);
    await worker?.terminate();
  }
}

export { labelHints } from "./label-facts.js";
