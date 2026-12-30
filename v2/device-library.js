// One record per bottle. Check the version and write changed rows atomically.
import { media, pack } from "./archive.js";
import { validInventory } from "./validation.js";
const conflict =
  "Another tab changed the collection. Back up this tab and reload before editing.";
let opening;
function open() {
  return (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("covert-lab-device-1", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("items", { keyPath: "id" });
      req.result.createObjectStore("metadata");
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw e;
  }));
}
async function run(write, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    let result, error;
    const tx = db.transaction(
      ["items", "metadata"],
      write ? "readwrite" : "readonly",
    );
    const items = tx.objectStore("items"),
      meta = tx.objectStore("metadata");
    tx.oncomplete = () => resolve(result);
    tx.onabort = () =>
      reject(error || tx.error || Error("Storage is full. Back up this tab."));
    const req = meta.get("order");
    req.onsuccess = () => {
      try {
        result = fn(items, meta, req.result);
      } catch (e) {
        error = e;
        tx.abort();
      }
    };
  });
}
export async function readLibrary(known) {
  const record = await run(
    false,
    (items, meta, data) =>
      data && { ...data, records: known === data.rev ? null : items.getAll() },
  );
  if (!record) return null;
  if (!record.records) return { rev: record.rev };
  // Read v11 inline rows without rewriting them. Only a subsequent edit
  // moves their photos to the Blob representation.
  const map = new Map(
    record.records.result.map((row) => {
      if (row.media instanceof Blob && row.data && row.id === row.data.id) {
        if (!row.media.size || row.data.photo)
          throw Error("Incomplete photo storage.");
        return [row.id, { ...row.data, [media]: row.media }];
      }
      return [row.id, pack(row)];
    }),
  );
  const rows = record.ids.map((id) => map.get(id));
  if (map.size !== rows.length || !validInventory(rows))
    throw Error("Stored collection is incomplete. No data was changed.");
  return { rows, rev: record.rev };
}
export async function writeLibrary(rows, base, rev) {
  const next = crypto.randomUUID(),
    prior = new Map(base.map((r) => [r.id, r])),
    ids = rows.map((row) => row.id);
  return run(true, (items, meta, data) => {
    if (data?.rev !== rev) throw Error(conflict);
    for (const row of rows) {
      if (prior.get(row.id) !== row) {
        const { [media]: file, ...data } = pack(row);
        items.put(file ? { id: row.id, data, media: file } : row);
      }
      prior.delete(row.id);
    }
    for (const id of prior.keys()) items.delete(id);
    meta.put({ rev: next, ids }, "order");
    return next;
  });
}
export async function forgetLibrary(rev) {
  return run(true, (items, meta, data) => {
    if (!rev || data?.rev !== rev) throw Error(conflict);
    items.clear();
    meta.clear();
  });
}
