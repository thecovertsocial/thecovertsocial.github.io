export const types = [
  "Bourbon",
  "Rye",
  "Whiskey",
  "Scotch",
  "Irish whiskey",
  "Tequila",
  "Rum",
  "Gin",
  "Vodka",
  "Cognac",
  "Brandy",
  "Mezcal",
  "Liqueur",
  "Other",
];
export const priceKinds = [
  "Personal estimate",
  "MSRP",
  "Retail ask",
  "Historical shelf price",
  "Reported receipt",
  "Completed sale",
  "Auction result",
  "Market estimate",
];
export const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\d]+/gu, " ");
export const attrs = [
  "name",
  "category",
  "type",
  "brand",
  "edition",
  "age",
  "year",
  "proof",
  "abv",
  "size",
  "distillery",
  "country",
  "region",
  "barcode",
  "source",
  "photo",
  "tasting",
];
export function validCode(value) {
  const raw = String(value);
  if (/^0+$/.test(raw)) return false;
  if (!/^(\d{8}|\d{12,14})$/.test(raw)) return false;
  return (
    [...raw]
      .reverse()
      .reduce((sum, n, i) => sum + Number(n) * (i % 2 ? 3 : 1), 0) %
      10 ===
    0
  );
}
const key = (row) =>
  row.barcode
    ? String(row.barcode).padStart(14, "0")
    : normalize([row.brand, row.name, row.edition, row.size].join(" "));
export function suggestions(rows, q) {
  const query = normalize(q).trim();
  const words = [...new Set(query.split(" ").filter((w) => w.length > 1))];
  if (!words.length) return [];
  const terms = words.filter((w) => /\p{L}/u.test(w));
  const unique = new Map(),
    barcode = validCode(query);
  if (/^\d{8,}$/.test(query) && !barcode) return [];
  for (const row of rows) {
    const id = key(row);
    if (barcode && id !== query.padStart(14, "0")) continue;
    if (unique.has(id)) continue;
    const name = normalize(row.name);
    const label = normalize(
      [
        name,
        row.brand,
        row.edition,
        row.barcode,
        row.category,
        row.distillery,
      ].join(" "),
    );
    if (terms.length && !terms.some((w) => label.includes(w))) continue;
    const score = barcode
      ? Number(id === query.padStart(14, "0"))
      : words.reduce(
          (s, w) => s + (name.includes(w) ? 4 : label.includes(w) ? 2 : 0),
          0,
        ) + (name === query ? 10 : 0);
    if (score)
      unique.set(id, {
        score,
        row: Object.fromEntries(
          attrs
            .filter((k) => row[k] !== undefined && row[k] !== "")
            .map((k) => [k, row[k]]),
        ),
      });
  }
  return [...unique.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.row);
}

// Adapters return dated observations. Only the collector sets the current valuation.
export async function quotes(provider, barcode) {
  const items = await provider.history(barcode);
  return items.filter(
    (q) =>
      priceKinds.includes(q.kind) &&
      q.source &&
      q.currency === "USD" &&
      Number.isFinite(q.amount) &&
      q.amount >= 0 &&
      Number.isFinite(Date.parse(q.date)),
  );
}

// Catalog imports are local reference data. Never copy personal inventory fields.
export function catalogRows(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20000)
    throw Error("Expected 1–20,000 products.");
  const byKey = new Map();
  for (const raw of input) {
    if (
      !raw ||
      !["name", "brand", "source"].every(
        (k) => typeof raw[k] === "string" && raw[k].trim(),
      )
    )
      throw Error("Every product needs a name, brand and source.");
    const row = Object.fromEntries(
      attrs
        .filter((k) => typeof raw[k] === "string" || typeof raw[k] === "number")
        .map((k) => [k, String(raw[k]).trim()]),
    );
    if (
      row.photo &&
      !/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/=]+$/.test(row.photo)
    )
      throw Error("Catalog photos must be embedded JPEG, WebP or PNG images.");
    byKey.set(key(row), row);
  }
  return [...byKey.values()];
}

// Optional, local CSV import. Review archives are a name index only. In
// particular, neither ratings nor user-reported prices are product metadata.
export async function parseCatalog(file) {
  if (/\.txt$/i.test(file.name)) return parseMichigan(await file.text());
  if (!/\.csv$/i.test(file.name))
    return catalogRows(JSON.parse(await file.text()));
  const { parse } = await import("csv-parse/browser/esm/sync");
  const rows = parse(await file.text(), {
    columns: true,
    bom: true,
    trim: true,
    skip_empty_lines: true,
    max_record_size: 1000000,
  });
  if (!rows.length || rows.length > 20000)
    throw Error("Use a catalog of 1–20,000 rows.");
  if ("Whisky Name" in rows[0]) {
    const unique = new Map();
    for (const row of rows) {
      const name = row["Whisky Name"].trim();
      if (name)
        unique.set(name.toLowerCase(), {
          name,
          source: "Local whisky name index · unverified",
        });
    }
    if (!unique.size) throw Error("No whisky names found.");
    return [...unique.values()];
  }
  return catalogRows(rows);
}

// Michigan's 194-character, UTF-8 file uses amounts with a decimal point.
// Ignore wholesale columns, secondary packaging and ambiguous barcodes.
export function parseMichigan(
  book,
  today = new Date().toISOString().slice(0, 10),
) {
  const rows = book.split(/\r?\n/).filter((v) => v.trim());
  if (
    !rows.length ||
    rows.length > 20000 ||
    rows.some((r) => r.length !== 194 || !/^\d{5}/.test(r))
  )
    throw Error("Use a Michigan price book with 194 characters per line.");
  const byCode = new Map(),
    seen = new Set();
  const categories = new Map([
    ["STRAIGHT BOURBON", "Bourbon"],
    ["BOTTLED IN BOND BOUR", "Bourbon"],
    ["STRAIGHT RYE", "Rye"],
    ["SCOTCH", "Scotch"],
    ["IRISH WHISKEY", "Irish whiskey"],
    ["CANADIAN", "Whiskey"],
    ["AMERICAN BLEND", "Whiskey"],
    ["TENNESSEE WHISKEY", "Whiskey"],
    ["MISCELLANEOUS WHISKE", "Whiskey"],
    ["STRAIGHT CORN", "Whiskey"],
    ["GIN", "Gin"],
    ["FLAVORED GIN", "Gin"],
    ["VODKA", "Vodka"],
    ["FLAVORED VODKA", "Vodka"],
    ["TEQUILA", "Tequila"],
    ["RUM", "Rum"],
    ["COGNAC", "Cognac"],
    ["CORDIALS & LIQUEURS", "Liqueur"],
    ["BRANDY - AMERICAN", "Brandy"],
    ["BRANDY - FOREIGN", "Brandy"],
  ]);
  for (const line of rows) {
    const raw = line.slice(158, 172);
    if (!raw.startsWith("0") || !validCode(raw)) continue;
    if (seen.has(raw)) {
      byCode.delete(raw);
      continue;
    }
    seen.add(raw);
    const name = line.slice(5, 37).trim(),
      id = line.slice(0, 5),
      type = line.slice(90, 110).trim();
    const size = line
      .slice(115, 122)
      .trim()
      .match(/^(\d+) ML$/)?.[1];
    const d = line.slice(186),
      date = d.slice(4) + "-" + d.slice(0, 2) + "-" + d.slice(2, 4);
    const proof = Number(line.slice(110, 115)),
      amount = Number(line.slice(147, 158));
    if (
      !name ||
      !size ||
      +size < 1 ||
      proof <= 0 ||
      proof > 200 ||
      !Number.isFinite(proof) ||
      !/^\d{8}$/.test(d) ||
      date < "2000-01-01" ||
      date > today ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      !/^\d{8}\.\d\d$/.test(line.slice(147, 158)) ||
      amount <= 0
    )
      continue;
    const barcode = raw.startsWith("00") ? raw.slice(2) : raw.slice(1);
    const source = "Imported Michigan price book #" + id + " · " + date;
    byCode.set(raw, {
      name,
      barcode,
      category: categories.get(type) || "",
      size,
      proof: String(proof),
      abv: String(proof / 2),
      source,
      shelf: {
        kind: "Historical shelf price",
        date,
        amount,
        currency: "USD",
        source: source + " · " + size + " mL",
        confidence: "Low",
      },
    });
  }
  if (!byCode.size)
    throw Error("No unambiguous, dated bottle codes found in this price book.");
  return [...byCode.values()];
}
