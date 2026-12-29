/* Label recognition: turn a photographed label (or typed text) into ranked,
   catalogue-backed bottle candidates with per-field proposals.

   Two independent halves:
     1. parseLabel()   — deterministic field extraction (proof, age, size, flags)
     2. createIndex()  — inverted index over the 12,473-entry spirits catalogue
        search()        — IDF-weighted token scoring + phrase + numeric agreement

   The current app extracts only age/abv/proof/size with four regexes and ranks
   candidates with no numeric agreement check. This module adds edition/barrel
   metadata, distillery resolution and an explainable score. */

import { GENERIC, normalizeText, tokenize, distinctive, nameKey, skeleton } from "./text.js";

const PROOF = /\b(\d{2,3}(?:\.\d)?)\s*(?:PROOF|PROOF\.|°)\b/;
const ABV = /\b(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:ALC|ALCOHOL|ABV|BY\s*VOL)?/;
const AGE = /\b(\d{1,2})\s*(?:YEARS?|YRS?|YO)\b|\bAGED\s+(\d{1,2})\b/;
const SIZE_ML = /\b(\d{3,4})\s*ML\b/;
const SIZE_L = /\b(1|1[.,]5|1[.,]75|2|3|4[.,]5)\s*L(?:ITER|ITRE)?\b/;
const YEAR = /\b(19[5-9]\d|20[0-4]\d)\b/;
const RICK = /\bRICK\s*(?:NO\.?\s*)?(\d+)/;
const FLOOR = /\bFLOOR\s*(?:NO\.?\s*)?(\d+)/;
const WAREHOUSE = /\bWAREHOUSE\s*([A-Z0-9]{1,3})\b/;
const BARREL = /\bBARREL\s*(?:NO\.?\s*|#\s*)?([A-Z0-9]{1,6})\b/;
const DSP = /\bDSP[-\s]?([A-Z]{2})?[-\s]?(\d{1,5})\b/;

/** Edition / production flags that materially change a bottle's identity. */
export const FLAGS = [
  ["single barrel", /\bSINGLE\s+BARREL\b/],
  ["small batch", /\bSMALL\s+BATCH\b/],
  ["barrel proof", /\bBARREL\s+PROOF\b|\bFULL\s+PROOF\b/],
  ["cask strength", /\bCASK\s+STRENGTH\b/],
  ["store pick", /\bSTORE\s+PICK\b|\bPRIVATE\s+SELECT\b|\bBARREL\s+SELECT\b|\bPICK(?:ED)?\s+BY\b/],
  ["bottled in bond", /\bBOTTLED\s+IN\s+BOND\b|\bBIB\b/],
  ["wheated", /\bWHEAT(?:ED)?\b/],
  ["high rye", /\bHIGH\s+RYE\b/],
  ["cask finish", /\b(?:SHERRY|PORT|RUM|MADEIRA|SAUTERNES|TOASTED|STRAGGED?|CABERNET|MARSALA)\s+(?:CASK|FINISH|BARREL)/],
  ["single cask", /\bSINGLE\s+CASK\b/],
];

/** Category hints, most specific first. */
const CATEGORY_HINTS = [
  ["Bourbon", /\bBOURBON\b/],
  ["Rye", /\bRYE\s+WHISK/],
  ["Tennessee Whiskey", /\bTENNESSEE\s+WHISK/],
  ["Scotch", /\bSCOTCH\b|\bSINGLE\s+MALT\b|\bISLAY\b|\bSPEYSIDE\b|\bHIGHLAND\b/],
  ["Irish Whiskey", /\bIRISH\s+WHISK/],
  ["Japanese Whisky", /\bJAPANESE\s+WHISK/],
  ["Mezcal", /\bMEZCAL\b/],
  ["Tequila", /\bTEQUILA\b/],
  ["Rum", /\bRUM\b/],
  ["Cognac", /\bCOGNAC\b/],
  ["Armagnac", /\bARMAGNAC\b/],
  ["Gin", /\bGIN\b/],
  ["Vodka", /\bVODKA\b/],
];

const num = (v) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Extract structured fields from label text.
 * @returns {{fields: object, flags: string[], warnings: string[], normalized: string, tokens: string[]}}
 */
export function parseLabel(raw) {
  const normalized = normalizeText(raw);
  const tokens = tokenize(normalized);
  const fields = {};
  const warnings = [];
  const flags = FLAGS.filter(([, re]) => re.test(normalized)).map(([name]) => name);

  const proof = PROOF.exec(normalized);
  if (proof) fields.proof = num(proof[1]);

  const abv = ABV.exec(normalized);
  if (abv) fields.abv = num(abv[1]);

  const age = AGE.exec(normalized);
  if (age) {
    const years = num(age[1] ?? age[2]);
    if (years && years <= 60) fields.age = years;
  }

  const ml = SIZE_ML.exec(normalized);
  if (ml) fields.size = num(ml[1]);
  else {
    const l = SIZE_L.exec(normalized);
    if (l) fields.size = Math.round(num(l[1]) * 1000);
  }

  // A year is only a release year if it is not part of proof/abv/size/rick text.
  const year = YEAR.exec(normalized.replace(PROOF, " ").replace(ABV, " ").replace(SIZE_ML, " "));
  if (year && !(age && Number(age[1]) === Number(year[1]))) fields.year = num(year[1]);

  const rick = RICK.exec(normalized);
  if (rick) fields.rick = rick[1];
  const floor = FLOOR.exec(normalized);
  if (floor) fields.floor = floor[1];
  const warehouse = WAREHOUSE.exec(normalized);
  if (warehouse) fields.warehouse = warehouse[1];
  const barrel = BARREL.exec(normalized);
  if (barrel && !/PROOF|STRENGTH/.test(normalized.slice(barrel.index, barrel.index + 20)))
    fields.barrel = barrel[1];
  const dsp = DSP.exec(normalized);
  if (dsp) fields.dsp = `${dsp[1] ?? ""}${dsp[2]}`.trim();

  const category = CATEGORY_HINTS.find(([, re]) => re.test(normalized));
  if (category) fields.category = category[0];

  // Consistency checks the current app does not perform.
  if (fields.proof && fields.abv) {
    const expected = fields.abv * 2;
    if (Math.abs(fields.proof - expected) > 1.5)
      warnings.push(
        `Proof ${fields.proof} and ${fields.abv}% ABV disagree (${fields.abv}% is ${expected} proof).`,
      );
  }
  if (fields.abv && fields.abv > 75) warnings.push(`${fields.abv}% ABV looks too high for spirits.`);
  if (fields.size && ![200, 375, 500, 700, 750, 1000, 1750, 3000, 4500].includes(fields.size))
    warnings.push(`${fields.size} mL is an unusual bottle size — check the label.`);

  return { fields, flags, warnings, normalized, tokens };
}

/**
 * Build an inverted index with IDF weights.
 * @param {Array<object>} entries catalogue rows: brand, distillery, style, edition, category, abv, proof, age
 */
export function createIndex(entries) {
  const postings = new Map(); // token -> entry indices
  const entryTokens = new Array(entries.length);
  const docFreq = new Map();

  entries.forEach((entry, i) => {
    const weighted = new Map(); // token -> weight
    const add = (value, weight) => {
      if (!value) return;
      for (const raw of tokenize(normalizeText(value))) {
        if (raw.length < 3 && !/\d/.test(raw)) continue;
        // Initials ("W.L", "E.H", "Jr") never appear on a label the way the
        // catalogue writes them, so counting them as missing distorts coverage.
        if (isInitial(raw)) continue;
        const t = skeleton(raw);
        const prev = weighted.get(t) ?? 0;
        if (weight > prev) weighted.set(t, weight);
      }
    };
    add(entry.brand, 3);
    add(entry.distillery, 2);
    add(entry.edition, 2);
    add(entry.style, 1);
    entryTokens[i] = weighted;
    for (const t of weighted.keys()) {
      let list = postings.get(t);
      if (!list) postings.set(t, (list = []));
      list.push(i);
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  });
  const total = Math.max(1, entries.length);
  const idf = new Map();
  for (const [t, df] of docFreq) idf.set(t, Math.log(1 + total / df));

  return { entries, postings, entryTokens, idf, builtAt: Date.now() };
}

/** IDF of a token, with a sane fallback for tokens absent from the catalogue. */
const weightOf = (index, token) => index.idf.get(token) ?? Math.log(1 + index.entries.length);

/** "W.L", "E.H", "Jr" — initials carry no matching signal on a label. */
const isInitial = (token) => /\./.test(token) || /^[A-Z]{1,2}$/.test(token);

/**
 * Rank catalogue entries against parsed label text.
 * @param {ReturnType<typeof createIndex>} index
 * @param {{fields: object, normalized: string, tokens: string[]}} parsed
 * @param {{limit?: number}} [options]
 */
export function search(index, parsed, { limit = 6 } = {}) {
  const labelTokens = distinctive(parsed.tokens).map(skeleton);
  if (!labelTokens.length) return [];

  // Candidate generation: entries sharing at least one distinctive label token.
  const hits = new Map(); // entry index -> matched tokens
  for (const token of labelTokens) {
    const list = index.postings.get(token);
    if (!list) continue;
    for (const i of list) {
      let set = hits.get(i);
      if (!set) hits.set(i, (set = new Set()));
      set.add(token);
    }
  }

  const results = [];
  for (const [i, matched] of hits) {
    const entry = index.entries[i];
    const weighted = index.entryTokens[i];

    let totalWeight = 0;
    for (const [t, w] of weighted) totalWeight += weightOf(index, t) * w;
    let matchedWeight = 0;
    for (const t of matched) matchedWeight += weightOf(index, t) * (weighted.get(t) ?? 0);
    const coverage = totalWeight ? matchedWeight / totalWeight : 0;

    // Phrase bonus: the catalogue brand appears verbatim in the label text.
    const brandKey = nameKey(entry.brand);
    const phrase = brandKey.length >= 4 && parsed.normalized.includes(brandKey) ? 1 : 0;
    const brandTokens = tokenize(normalizeText(entry.brand)).filter(
      (t) => !GENERIC.has(t) && !isInitial(t),
    );
    const brandHit = brandTokens.length
      ? brandTokens.filter((t) => matched.has(skeleton(t))).length / brandTokens.length
      : 0;

    let numeric = 0;
    let numericChecks = 0;
    const numericNotes = [];
    if (parsed.fields.proof && entry.proof) {
      numericChecks++;
      const d = Math.abs(Number(entry.proof) - parsed.fields.proof);
      numeric += d <= 0.6 ? 1 : d <= 2 ? 0.5 : 0;
      if (d > 2) numericNotes.push(`proof ${parsed.fields.proof} vs ${entry.proof}`);
    }
    if (parsed.fields.abv && entry.abv) {
      numericChecks++;
      const d = Math.abs(Number(entry.abv) - parsed.fields.abv);
      numeric += d <= 0.6 ? 1 : d <= 1.2 ? 0.5 : 0;
    }
    if (parsed.fields.age && entry.age) {
      numericChecks++;
      numeric += Number(entry.age) === Number(parsed.fields.age) ? 1 : 0;
    }
    if (parsed.fields.category && entry.category) {
      numericChecks++;
      numeric += entry.category === parsed.fields.category ? 1 : 0;
    }
    const numericScore = numericChecks ? numeric / numericChecks : 0.5;

    // Brands sit at the top of a label; a distillery credit sits at the bottom.
    // Position is what separates "WELLER ... BUFFALO TRACE DISTILLERY" from a
    // Buffalo Trace branded bottle with the same words.
    const positions = brandTokens
      .map((t) => parsed.normalized.indexOf(t))
      .filter((i) => i >= 0);
    const at = positions.length ? Math.min(...positions) : -1;
    const position = at >= 0 && at < parsed.normalized.length * 0.35 ? 1 : 0;

    const score = Math.min(
      1,
      0.4 * coverage + 0.24 * brandHit + 0.18 * numericScore + 0.1 * phrase + 0.08 * position,
    );

    results.push({
      entry,
      score,
      band: score >= 0.62 ? "strong" : score >= 0.38 ? "possible" : "weak",
      matched: [...matched].sort(),
      // Only distinctive catalogue words count as "missing": generic words such
      // as KENTUCKY or BOURBON are on the label but are not matching signals.
      missing: [...new Set(tokenize(normalizeText([entry.brand, entry.edition, entry.style].join(" "))))]
        .filter((t) => !GENERIC.has(t) && !isInitial(t) && !matched.has(skeleton(t)))
        .slice(0, 4),
      numericNotes,
    });
  }

  results.sort((a, b) => b.score - a.score || a.entry.brand.localeCompare(b.entry.brand));

  // Collapse near-identical catalogue rows (same brand + edition + proof).
  const seen = new Set();
  const unique = [];
  for (const r of results) {
    const key = `${nameKey(r.entry.brand)}|${nameKey(r.entry.edition ?? "")}|${r.entry.proof ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
    if (unique.length >= limit) break;
  }
  return unique;
}

/**
 * Merge a chosen candidate into a bottle record: only blank fields are filled,
 * conflicts are reported instead of silently overwritten.
 */
export function mergeCandidate(record, candidate, parsed) {
  const entry = candidate.entry;
  const applied = [];
  const conflicts = [];
  const proposed = {
    brand: entry.brand,
    distillery: entry.distillery,
    category: entry.category,
    proof: entry.proof,
    abv: entry.abv,
    age: entry.age,
    edition: entry.edition,
    mashBill: entry.mashBill,
    style: entry.style,
  };

  const out = { ...record };
  for (const [key, value] of Object.entries(proposed)) {
    if (value === undefined || value === null || value === "") continue;
    const current = out[key];
    if (current === undefined || current === null || current === "") {
      out[key] = value;
      applied.push(key);
    } else if (String(current).trim().toLowerCase() !== String(value).trim().toLowerCase()) {
      conflicts.push({ key, current, proposed: value });
    }
  }

  // Parsed label facts win over the catalogue for bottle-specific numbers.
  for (const key of ["proof", "abv", "age", "size"]) {
    if (parsed.fields[key] !== undefined) out[key] = parsed.fields[key];
  }
  if (parsed.flags.length) out.flags = parsed.flags;

  // The catalogue often keeps the expression ("Full Proof", "Antique 107") in
  // `style` rather than `edition`; promote it into the display name so the
  // bottle is identifiable on the shelf and priceable by tier.
  const styleTail = String(entry.style ?? "").split("·").pop().trim();
  if (!out.name) out.name = [entry.brand, entry.edition || styleTail].filter(Boolean).join(" ");

  out.source = entry.source
    ? `Global Spirits Inventory · CC BY 4.0 · ${entry.source}`
    : out.source;

  return { record: out, applied, conflicts };
}
