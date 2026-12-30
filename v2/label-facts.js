// Explicit units only. Avoid treating release years or a printed price as proof.
export const labelHints = (text) => readFacts(text).hints;
export function readFacts(text) {
  let ambiguous = false;
  const fields = {};
  // A line break frequently separates a caption from the value. Only
  // reverse a proof line if the whole line is an explicit caption/value.
  let source = String(text)
    .slice(0, 600)
    .replace(/\b(\d{2,4}\s*(?:ml|cl))(?=\d{1,2}(?:[.,]\d{1,2})?\s*%)/gi, "$1 ")
    .replace(
      /\b(?:alc(?:ohol)?\.?\s*\/\s*vol\.?|abv)\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%/gi,
      "$1% ABV",
    )
    .replace(
      /\b(\d{1,2})(?:\s+ans\s+d['’]âge|\s+años\s+de\s+edad|\s+jahre\s+alt)\b/gi,
      "$1 years",
    )
    // Some readers return the three stacked age lines bottom first.
    .replace(
      /^[ \t]*years?[ \t]*\r?\n[ \t]*(\d{1,2})[ \t]*\r?\n[ \t]*aged[ \t]*$/gim,
      "AGED $1 YEARS",
    )
    .replace(/\baged(\d{1,2})(?=years?\b|years?old\b)/gi, "aged $1")
    .replace(
      /^[ \t]*(pr[o0][o0]f)[ \t]*[:#][ \t]*(?:\r?\n[ \t]*)?(\d{1,3}(?:[.,]\d{1,2})?)[ \t]*$/gim,
      "$2 $1",
    );
  // Only an explicit release marker qualifies. Founding and bottling dates
  // and the numbers in ordinary "small batch" text are not identifiers.
  const years = new Set(
    [
      ...source.matchAll(
        /\brelease(?:d)?(?:\s+year)?[\s:#-]+((?:19|20)\d{2})\b(?![./-]\d)/gi,
      ),
    ].map((m) => m[1]),
  );
  const batches = new Set();
  for (const m of source.matchAll(
    /\bbatch\b[\s:]*(?:(no\.?|number|#)[\s:]*)?([a-z0-9]+(?:-[a-z0-9]+)*)\b/gi,
  )) {
    const id = m[2].toUpperCase();
    if (/\bsmall\s+$/i.test(source.slice(0, m.index)) && !m[1]) continue;
    if (
      !/\d/.test(id) ||
      id.length > 16 ||
      (!m[1] && !/[A-Z]/.test(id)) ||
      /^\d+-?(?:PROOF|ML|CL|L|Y|YO|YEARS?|YRS?)$/.test(id) ||
      /^[.,/-]\d|^\s*(?:proof\b|%|ml\b|years?\b)/i.test(
        source.slice(m.index + m[0].length),
      )
    )
      continue;
    batches.add("Batch " + id);
  }
  if (years.size > 1 || batches.size > 1) ambiguous = true;
  if (years.size === 1) fields.year = [...years][0];
  if (batches.size === 1) fields.edition = [...batches][0];
  const number = (s) => Number(s.replace(",", "."));
  function unique(field, pattern, convert, max) {
    const values = new Set(
      [...source.matchAll(pattern)].map((m) => convert(number(m[1]), m[2])),
    );
    const [v] = values;
    if (values.size > 1) ambiguous = true;
    if (values.size === 1 && v > 0 && v <= max) fields[field] = String(v);
  }
  unique(
    "age",
    /(?<!\d[.,])\b(\d{1,2})[\s-]*(?:(?:years?|yrs?)(?:old)?|yo|y)\b/gi,
    (v) => v,
    99,
  );
  unique(
    "abv",
    /(?<!\d[.,])\b(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:alc|abv|vol)\b/gi,
    (v) => v,
    100,
  );
  // OCR sometimes reads either O as zero. Accept that correction only
  // with an independent ABV on the label and an exact strength match.
  let strengthConflict = false;
  if (fields.abv) {
    const expected = 2 * fields.abv;
    source = source.replace(
      /(?<!\d[.,])\b(\d{1,3}(?:[.,]\d{1,2})?)\s*pr(?:0[o0]|o0)f\b/gi,
      (match, value) => {
        if (number(value) === expected) return value + " proof";
        strengthConflict = true;
        return match;
      },
    );
  }
  unique(
    "proof",
    /(?<!\d[.,])\b(\d{1,3}(?:[.,]\d{1,2})?)\s*proof\b/gi,
    (v) => v,
    200,
  );
  unique(
    "size",
    /\b(\d{1,4}(?:[.,]\d+)?)\s*(ml|cl|l)\b/gi,
    (v, u) => {
      const size = v * { ml: 1, cl: 10, l: 1000 }[u.toLowerCase()];
      return Math.abs(size - Math.round(size)) < 1e-6 ? Math.round(size) : NaN;
    },
    5000,
  );
  if (
    strengthConflict ||
    (fields.abv &&
      fields.proof &&
      Math.abs(+fields.proof - 2 * fields.abv) > 0.11)
  ) {
    ambiguous = true;
    delete fields.abv;
    delete fields.proof;
  }
  return { hints: fields, ambiguous };
}

// These guesses can only edit the review textarea. They never enter readFacts,
// catalog matching or hosted corroboration until a person corrects the text.
export function labelCorrections(text) {
  if (!text || text.length > 600) return [];
  const { hints, ambiguous } = readFacts(text);
  if (ambiguous) return [];
  const edits = [];
  for (const match of text.matchAll(
    /^[ \t]*(\d{2,3}(?:[.,]\d{1,2})?)[ \t]*p(?:[rh1][o0]{2}[f5]|r[o0]{2})[ \t]*$/gim,
  )) {
    const value = Number(match[1].replace(",", "."));
    if (/r[o0]{2}$/i.test(match[0].trim()) && !hints.abv) continue;
    if (value < 40 || value > 200 || hints.proof) continue;
    edits.push({ field: "proof", match, replacement: value + " PROOF" });
  }
  for (const match of text.matchAll(
    /^[ \t]*(?:aged[ \t]*)?([iIl1-9][oO0-9]?)[ -]*(?:y[e3]ars?|yrs?)(?:[ -]*old)?[ \t]*$/gim,
  )) {
    const value = Number(match[1].replace(/[il]/i, "1").replace(/o/i, "0"));
    if (hints.age || !/\d/.test(match[1])) continue;
    edits.push({ field: "age", match, replacement: value + " YEARS" });
  }
  return edits.flatMap(({ field, match, replacement }) => {
    if (
      edits.filter((e) => e.field === field).length !== 1 ||
      /\b(?:batch|lot|sku|item|barrel|serial)\s*(?:no\.?|number|#)?[:\s]*$/i.test(
        text.slice(0, match.index),
      )
    )
      return [];
    const corrected =
      text.slice(0, match.index) +
      replacement +
      text.slice(match.index + match[0].length);
    const result = readFacts(corrected);
    if (corrected.length > 600 || result.ambiguous || !result.hints[field])
      return [];
    return [{ field, original: match[0].trim(), replacement, corrected }];
  });
}
