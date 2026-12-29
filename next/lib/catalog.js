/* Catalogue loader.

   Reuses the app's own `catalog.bin` — a gzip stream of 12,473 spirits rows —
   instead of shipping a second copy. Decompressed in the browser with
   DecompressionStream, indexed once, then kept in memory.

   Loaded lazily: the collection screen never pays for it. The shipped app also
   ships it eagerly as a 440 KB pre-cache entry in the service worker. */

import { createIndex } from "../engine/recognize.js";

let pending;

async function decompress(buffer) {
  if (typeof DecompressionStream === "function") {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).json();
  }
  throw new Error("This browser cannot decompress the catalogue.");
}

export function loadCatalog() {
  if (!pending) {
    pending = (async () => {
      const started = performance.now();
      const response = await fetch("../catalog.bin");
      if (!response.ok) throw new Error(`Catalogue unavailable (${response.status})`);
      const buffer = await response.arrayBuffer();
      const rows = await decompress(buffer);
      const index = createIndex(rows);
      return {
        index,
        entries: rows.length,
        bytes: buffer.byteLength,
        ms: Math.round(performance.now() - started),
      };
    })().catch((error) => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}

/** True when the catalogue is already in memory (no await needed). */
export function catalogReady() {
  return Boolean(pending);
}
