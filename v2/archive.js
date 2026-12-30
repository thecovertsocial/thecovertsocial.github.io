// JSON arrays remain readable by older clients. Newline boundaries allow
// incremental import without a second copy of the full collection as text.
export const deviceLimit = 200_000_000;
const sizes = new WeakMap();
export function bytesOf(rows) {
  let n = 3;
  for (const row of rows) {
    if (!sizes.has(row)) sizes.set(row, new Blob([JSON.stringify(row)]).size);
    n += 2 + sizes.get(row);
  }
  return n;
}
export function archive(rows) {
  return new Blob(
    [
      "[\n",
      ...rows.map(
        (row, i) =>
          JSON.stringify(row) + (i === rows.length - 1 ? "\n" : ",\n"),
      ),
      "]",
    ],
    { type: "application/json" },
  );
}
export async function readArchive(file) {
  if (file.size > deviceLimit) throw Error("Device backup exceeds 200 MB.");
  if (file.size <= 31000000) return JSON.parse(await file.text());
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
        rows.push(JSON.parse(finished ? line : line.slice(0, -1)));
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
