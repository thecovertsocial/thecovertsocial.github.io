// Diagnostic rankings only. Never return a bottle or observations to the app.
export function photoScore(recognize, ids, text) {
  if (!ids.length) return "unscored";
  if (!text?.trim()) return "uncertain";
  const { candidates, conflict, multiple, needsYear } = recognize({}, text);
  const top = candidates[0];
  if (
    conflict ||
    multiple ||
    needsYear ||
    !top?.id ||
    top.family ||
    top.brandOnly
  )
    return "uncertain";
  return ids.includes(top.id) ? "exact" : "incorrect";
}

// Compare raw transcription independently of provider identity and local
// corroboration. Never send expected IDs or OCR text to the model.
export function transcriptionScore(recognize, ids, doc) {
  if (!ids.length) return "unscored";
  const keys = [
    "brand",
    "expression",
    "abv",
    "proof",
    "size",
    "age",
    "releaseYear",
    "batch",
  ];
  const valid = (s) =>
    typeof s === "string" &&
    s.length > 0 &&
    s.length <= 100 &&
    s.trim() === s &&
    !/[\p{C}<>]|https?:/iu.test(s);
  if (
    !doc ||
    Object.keys(doc).length !== keys.length + 2 ||
    !Array.isArray(doc.ambiguous) ||
    doc.ambiguous.length ||
    !Array.isArray(doc.evidence) ||
    doc.evidence.length > 12 ||
    !doc.evidence.every(valid) ||
    !doc.brand ||
    keys.some((k) => doc[k] !== null && !valid(doc[k]))
  )
    return "uncertain";
  return photoScore(
    recognize,
    ids,
    keys
      .map((k) => doc[k])
      .filter(Boolean)
      .join("\n"),
  );
}
