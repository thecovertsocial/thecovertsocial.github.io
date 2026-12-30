// JSON arrays remain readable by older clients. Newline boundaries allow
// incremental import without a second copy of the full collection as text.
import { validInventory } from "./validation.js";
// Keep images out of the shelf's JS object graph. An immutable Blob holds
// exactly the JSON properties needed to reconstruct all photos and credits.
// Unlike a URL, a Blob survives reload and can be spliced into a backup
// without reading every image into a new string.
export const deviceLimit = 1_900_000_000;
export const media = Symbol("private gallery");
export function pack(row) {
  if (!row?.photo || row[media]) return row;
  if (!validInventory([row])) throw Error("Invalid bottle or gallery.");
  const meta = { ...row },
    photos = {};
  for (const key of ["photo", "photoRole", "photoCredit", "extraPhotos"]) {
    if (Object.hasOwn(meta, key)) {
      photos[key] = meta[key];
      delete meta[key];
    }
  }
  meta[media] = new Blob([JSON.stringify(photos).slice(1, -1)]);
  return meta;
}
export async function unpack(row) {
  if (!row?.[media]) return row;
  const { [media]: file, ...meta } = row;
  const gallery = JSON.parse("{" + (await file.text()) + "}");
  if (
    !gallery.photo ||
    Object.keys(gallery).some(
      (k) => !["photo", "photoRole", "photoCredit", "extraPhotos"].includes(k),
    )
  )
    throw Error("Unreadable gallery.");
  const full = { ...meta, ...gallery };
  if (!validInventory([full]))
    throw Error("Gallery needs recovery. Restore a private backup.");
  return full;
}
function record(row) {
  const json = JSON.stringify(row);
  return row[media]
    ? new Blob([json.slice(0, -1), ",", row[media], "}"])
    : new Blob([json]);
}
const sizes = new WeakMap();
export function bytesOf(rows) {
  let n = 3;
  for (const row of rows) {
    if (!sizes.has(row)) sizes.set(row, record(row).size);
    n += 2 + sizes.get(row);
  }
  return n;
}
export function archive(rows) {
  return new Blob(
    [
      "[\n",
      ...rows.flatMap((row, i) => [
        record(row),
        i === rows.length - 1 ? "\n" : ",\n",
      ]),
      "]",
    ],
    { type: "application/json" },
  );
}
export async function readArchive(file, compact = false) {
  if (file.size > deviceLimit) throw Error("Device backup exceeds 1.9 GB.");
  if (file.size <= 31000000) {
    const data = JSON.parse(await file.text());
    return compact && Array.isArray(data) ? data.map(pack) : data;
  }
  const rows = [],
    reader = file.stream().getReader(),
    decode = new TextDecoder("utf-8", { fatal: true });
  let buffer = "",
    finished = false,
    started = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decode.decode(value, { stream: !done });
      let i;
      while ((i = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, i).trimEnd();
        buffer = buffer.slice(i + 1);
        if (!started && line === "[") {
          started = true;
          continue;
        }
        if (!started || finished || rows.length >= 20000)
          throw Error("Invalid backup.");
        finished = !line.endsWith(",");
        const row = JSON.parse(finished ? line : line.slice(0, -1));
        rows.push(compact ? pack(row) : row);
      }
      if (buffer.length > 2_000_000)
        throw Error("Use a recent JSON backup for large collections.");
      if (done) break;
    }
    if (!finished || buffer.trim() !== "]") throw Error("Incomplete backup.");
    return rows;
  } finally {
    await reader.cancel();
  }
}
