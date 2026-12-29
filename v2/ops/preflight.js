// Local, read-only rehearsal. Input is one owner's array of { id, record }
// extracted from an authorized private backup. Never print values or IDs.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { validInventory } from "../validation.js";
import { fields } from "../intelligence/fill.js";

const keys = new Set(
  "id name brand category type edition age year proof abv size qty distillery country region status price value date location rating notes favorite photo barcode source custom tasting valueSource confidence history addedAt mashBill photoCredit".split(
    " ",
  ),
);
export function preflight(snapshot) {
  if (!Array.isArray(snapshot)) throw Error("Expected array");
  const seen = new Set(),
    issues = {};
  const flag = (kind) => (issues[kind] = (issues[kind] || 0) + 1);
  let active = 0,
    deleted = 0;
  for (const doc of snapshot) {
    const id = doc?.id,
      row = doc?.record;
    if (
      !row ||
      typeof id !== "string" ||
      !id.trim() ||
      id !== row.id ||
      id.includes("/") ||
      /^(__.*__|\.{1,2})$/.test(id) ||
      Buffer.byteLength(id) > 1500
    ) {
      flag("identity");
      continue;
    }
    if (seen.has(id)) flag("duplicate");
    seen.add(id);
    if (Object.keys(doc).some((k) => !["id", "record"].includes(k)))
      flag("wrapper");
    if (row.deleted === true) {
      deleted++;
      if (Object.keys(row).some((k) => !["id", "deleted"].includes(k)))
        flag("tombstone");
      continue;
    }
    active++;
    if (!validInventory([row]) || "deleted" in row) flag("invalid");
    if (Object.keys(row).some((k) => !keys.has(k))) flag("extension");
    if (
      !row.brand?.trim?.() ||
      row.brand.length > 180 ||
      row.name?.length > 180
    )
      flag("legacyLabel");
    if (Buffer.byteLength(JSON.stringify(row)) > 850000) flag("large");
    if (
      ["photoCredit", "mashBill"].some(
        (k) => k in row && (typeof row[k] !== "string" || row[k].length > 2000),
      )
    )
      flag("metadata");
  }
  if (active > 20000) flag("volume");
  return { active, deleted, issues, ok: Object.keys(issues).length === 0 };
}

// Compare the last recorded worker patch against today's record. The caller
// must have private, per-field evidence. No writes and no deletion recovery.
export function rollbackReview(before, enriched, current, applied) {
  if (
    !before ||
    !enriched ||
    !current ||
    before.deleted ||
    enriched.deleted ||
    current.deleted ||
    !before.id ||
    [enriched, current].some(
      (r) =>
        r.id !== before.id ||
        r.name !== before.name ||
        r.barcode !== before.barcode,
    )
  )
    return { hold: true };
  const candidate = [],
    preserve = [];
  for (const key of new Set(applied)) {
    if (
      ![...fields, "source"].includes(key) ||
      String(before[key] ?? "").trim() ||
      !String(enriched[key] ?? "").trim() ||
      current[key] !== enriched[key]
    )
      preserve.push(key);
    else candidate.push(key);
  }
  return { candidate, preserve };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    const report = preflight(JSON.parse(readFileSync(0, "utf8")));
    console.log(JSON.stringify(report));
    if (!report.ok) process.exitCode = 1;
  } catch {
    console.error("Invalid snapshot. No changes made.");
    process.exitCode = 2;
  }
}
