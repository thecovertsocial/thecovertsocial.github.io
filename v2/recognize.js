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

export function labelHints(text) {
  const fields = {};
  const age = text.match(/\b(\d{1,2})\s*(?:years?\s+old|yrs?\b|yo\b)/i);
  const abv = text.match(/\b(\d{1,2}(?:[.,]\d+)?)\s*%\s*(?:alc|abv|vol)/i);
  const proof = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*proof\b/i);
  const size = text.match(/\b(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b/i);
  if (age) fields.age = age[1];
  if (abv) fields.abv = abv[1].replace(",", ".");
  if (proof && +proof[1] <= 200) fields.proof = proof[1];
  if (size)
    fields.size = String(
      Math.round(
        Number(size[1].replace(",", ".")) *
          { ml: 1, cl: 10, l: 1000 }[size[2].toLowerCase()],
      ),
    );
  return fields;
}
