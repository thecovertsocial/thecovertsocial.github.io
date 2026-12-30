// Keep the original main-photo field readable by older clients. Secondary
// views travel with the record but are never part of the guest projection.
export const roles = ["Front", "Back", "Close-up"];
export function views(row) {
  return row.photo
    ? [
        {
          photo: row.photo,
          role: row.photoRole || "Front",
          credit: row.photoCredit || "",
        },
        ...(row.extraPhotos || []),
      ]
    : [];
}
export function withViews(row, items) {
  if (items.length > roles.length)
    throw Error("Remove a photo before adding another.");
  const [first, ...rest] = items;
  const out = {
    ...row,
    photo: first?.photo || "",
    photoCredit: first?.credit || "",
  };
  delete out.extraPhotos;
  delete out.photoRole;
  if (first && first.role !== "Front") out.photoRole = first.role;
  if (rest.length) out.extraPhotos = rest;
  return out;
}
export function nextView(items) {
  return (
    roles.find((role) => !items.some((x) => x.role === role)) || "Close-up"
  );
}
export function compress(canvas, remaining = 245000) {
  const budget = Math.min(245000, remaining);
  for (const edge of [1440, 1200, 1024, 900]) {
    const scale = Math.min(1, edge / Math.max(canvas.width, canvas.height));
    const dst = document.createElement("canvas");
    dst.width = Math.max(1, Math.round(canvas.width * scale));
    dst.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = dst.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, dst.width, dst.height);
    for (const quality of [0.88, 0.79, 0.69]) {
      const value = dst.toDataURL("image/jpeg", quality);
      if (value.startsWith("data:image/jpeg;base64,") && value.length <= budget)
        return value;
    }
  }
  throw Error(
    "Photo too large to keep legible. Try a closer label photo or remove another view.",
  );
}
// Split encoded photos below Excel's 32,767-character cell limit. Join by
// key rather than row position so sorting the collection sheet is safe.
export function workbook(rows, labels) {
  const data = [[...Object.values(labels), "Photo key", "Photo parts"]],
    photos = [["Covert photos 1", "Part", "Data"]];
  rows.forEach((row, i) => {
    const items = views(row),
      key = "b" + (i + 1);
    const parts = items.length
      ? JSON.stringify(items).match(/[\s\S]{1,24000}/gu)
      : [];
    data.push([
      ...Object.keys(labels).map((k) =>
        k === "favorite" ? (row[k] ? "Yes" : "No") : String(row[k] ?? ""),
      ),
      parts.length ? key : "",
      String(parts.length),
    ]);
    parts.forEach((s, j) => photos.push([key, String(j + 1), "p" + s]));
  });
  return [
    { sheet: "Bottles", data },
    { sheet: "Photo data", data: photos },
  ];
}
export function unpackPhotos(sheets) {
  const all = new Map(),
    used = new Set();
  const fail = () => {
    throw Error(
      "Incomplete photo data. Restore the original workbook or JSON backup.",
    );
  };
  for (const { data } of sheets)
    if (data[0]?.[0] === "Covert photos 1") {
      for (const [id, n, part] of data.slice(1)) {
        if (
          !id ||
          !Number.isSafeInteger(+n) ||
          +n < 1 ||
          typeof part !== "string" ||
          !part.startsWith("p")
        )
          fail();
        if (!all.has(id)) all.set(id, new Map());
        if (all.get(id).has(+n)) fail();
        all.get(id).set(+n, part.slice(1));
      }
    }
  return {
    attach(row, header, values) {
      const id = values[header.indexOf("Photo key")],
        count = Number(values[header.indexOf("Photo parts")] || 0);
      if (!id && !count) return row;
      const parts = all.get(id);
      if (!parts || used.has(id) || parts.size !== count) fail();
      used.add(id);
      const items = JSON.parse(
        Array.from(
          { length: count },
          (_, i) => parts.get(i + 1) ?? fail(),
        ).join(""),
      );
      if (
        !Array.isArray(items) ||
        !items.length ||
        items.some(
          (item) =>
            !item?.photo ||
            !roles.includes(item.role) ||
            typeof item.credit !== "string",
        )
      )
        fail();
      return withViews(row, items);
    },
    finish() {
      if (used.size !== all.size) fail();
    },
  };
}

// One bounded canvas per view. Preserve portrait text and remove metadata.
// The consent preview and provider use these same encodings.
export function labelPixels(canvas) {
  for (const bound of [850, 720, 620]) {
    const scale = Math.min(1, bound / Math.max(canvas.width, canvas.height));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = out.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    const pixels = out.toDataURL("image/png");
    if (pixels.startsWith("data:image/png;base64,") && pixels.length <= 2000022)
      return pixels;
  }
  throw Error("Select a closer view of the label.");
}
export async function scanImages(items) {
  const images = [];
  for (const { photo } of items) {
    const img = new Image();
    img.src = photo;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d").drawImage(img, 0, 0);
    images.push(labelPixels(c));
  }
  return images;
}
