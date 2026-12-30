// Server-side. Only bounded, quoted name fields may appear as tentative text.
import { readReply } from "./cloudflare-vision.js";
import { labelStudyConfig } from "../intelligence/label-study.js";
import { readFacts } from "../label-facts.js";

const fields = labelStudyConfig.responseSchema
  .toJSON()
  .required.filter((k) => !["ambiguous", "evidence"].includes(k));
const clean = (s) =>
  typeof s === "string" &&
  s.length > 0 &&
  s.length <= 100 &&
  s.trim() === s &&
  !/[\p{C}<>]|https?:/iu.test(s);
const compact = (s) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
function quoted(doc) {
  if (
    !doc ||
    Object.keys(doc).length !== fields.length + 2 ||
    !Array.isArray(doc.ambiguous) ||
    doc.ambiguous.length ||
    !Array.isArray(doc.evidence) ||
    doc.evidence.length > 12 ||
    !doc.evidence.every(clean) ||
    !clean(doc.brand)
  )
    return false;
  return fields.every(
    (k) =>
      doc[k] === null ||
      (clean(doc[k]) &&
        (doc.evidence.includes(doc[k]) ||
          (["brand", "expression"].includes(k) &&
            doc.expression &&
            (doc.evidence.includes(doc.brand + " " + doc.expression) ||
              (k === "expression" &&
                doc.evidence.some((_, start) =>
                  doc.evidence
                    .slice(start + 1)
                    .some(
                      (_, offset) =>
                        doc.evidence
                          .slice(start, start + offset + 2)
                          .join(" ") === doc.expression,
                    ),
                )))))),
  );
}
function unique(recognize, text) {
  if (!text?.trim() || text.length > 600 || readFacts(text).ambiguous) return;
  const r = recognize({}, text);
  if (r.multiple || r.conflict || r.needsYear || r.candidates.length !== 1)
    return;
  const c = r.candidates[0];
  if (!c.id || c.brandOnly || c.family || c.conflicts?.length) return;
  return c;
}
// A clipped producer can leave the device with a single brand result.
// Require independent, complete expression words in all three readings.
// Generic spirit/style wording and release-specific markings cannot upgrade it.
function supportedVariant(phone, hosted, doc, text, recognize) {
  if (
    !hosted ||
    !doc.expression ||
    phone.multiple ||
    phone.conflict ||
    phone.needsYear ||
    phone.candidates.length !== 1 ||
    readFacts(text).ambiguous
  )
    return;
  const candidate = phone.candidates[0];
  if (!candidate.brandOnly || candidate.conflicts?.length || candidate.family)
    return;
  const words = (value) =>
    value
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[a-z0-9]+/g) || [];
  const brand = compact(doc.brand);
  const producer = compact(candidate.fields.brand);
  const variant = words(doc.expression);
  if (
    brand.length < 4 ||
    ![brand, brand + compact(doc.expression)].includes(producer) ||
    compact(hosted.fields.brand) !== producer ||
    !variant.some(
      (w) =>
        w.length >= 6 &&
        !words(doc.brand).includes(w) &&
        !/^(?:whisky|whiskey|bourbon|tequila|vodka|brandy|liqueur|cognac|scotch|straight|kentucky|reserve|single|barrel|blended|original|silver|blanco|premium|london|distilled|imported|canadian|american|bottled|handmade|french|aged|double|añejo|reposado|spiced|anejo)$/.test(
          w,
        ),
    ) ||
    /\b(?:vintage|batch|limited|edition|cask|strength|single barrel|private|release|store pick|(?:19|20)\d{2})\b/i.test(
      text + " " + doc.expression,
    )
  )
    return;
  const includes = (value) =>
    (" " + words(value).join(" ") + " ").includes(
      " " + variant.join(" ") + " ",
    );
  if (!includes(text) || !includes(hosted.label)) return;
  // Do not promote a variant if completing the local brand reveals a rival.
  const retry = recognize({}, doc.brand + "\n" + text);
  if (
    retry.multiple ||
    retry.needsYear ||
    retry.conflict ||
    retry.candidates.length !== 1
  )
    return;
  const next = retry.candidates[0];
  if (
    next.conflicts?.length ||
    (next.id !== hosted.id &&
      !(next.brandOnly && compact(next.fields.brand) === producer))
  )
    return;
  return hosted;
}
// Suggest only an unambiguous spirit, never a batch, price or SKU.
// Elmer T. Lee is the Bourbon producer in pinned record 2064.
function suggestedSpirit(name) {
  const explicit =
    name.match(
      /\b(?:bourbon|tequila|mezcal|scotch|vodka|cognac|liqueur|gin|rum|brandy|baijiu|pisco|amaro|aquavit|armagnac|soju|shochu|grappa)\b/gi,
    ) || [];
  if (/\belmer\s+t\.?\s+lee\b/i.test(name)) explicit.push("Bourbon");
  const unique = new Set(explicit.map((v) => v.toLowerCase()));
  if (
    unique.size !== 1 ||
    /\b(?:flavou?red|finished|finish|barrel aged|cream|cocktail)\b/i.test(name)
  )
    return;
  const [cat] = unique;
  return cat[0].toUpperCase() + cat.slice(1);
}
function measured(doc, hints) {
  const found = {};
  for (const k of ["proof", "age", "size", "abv"]) {
    const parsed = doc[k] && readFacts(doc[k]);
    if (parsed && !parsed.ambiguous && parsed.hints[k])
      found[k] = parsed.hints[k];
  }
  const combined = { ...hints, ...found };
  if (
    combined.proof &&
    combined.abv &&
    Math.abs(+combined.proof - 2 * combined.abv) > 0.11
  )
    return;
  return found;
}
export async function previewReview(response, text, recognize, catalogId) {
  let reason = "provider";
  try {
    const reply = await readReply(response, () => {}, catalogId, true);
    return previewFields(JSON.parse(reply), text, recognize);
  } catch {
    return { reason };
  }
}
export function previewFields(doc, text, recognize) {
  const reason = "schema";
  try {
    // Ambiguous optional measurements must never become an exact match.
    // Check identity separately and expose only a catalog name for review.
    if (Array.isArray(doc?.ambiguous) && doc.ambiguous.length) {
      if (
        !doc.ambiguous.every(
          (k) => ["age", "size", "proof", "abv"].includes(k) && doc[k] === null,
        )
      )
        return { reason: "ambiguous" };
      const checked = previewFields({ ...doc, ambiguous: [] }, text, recognize);
      return checked.details
        ? { reason: "measurement", suggestion: checked.details.name }
        : checked;
    }
    if (!quoted(doc)) return { reason };
    // Do not infer a vintage or batch. Keep unsupported numbers out of the form.
    if (doc.releaseYear || doc.batch) {
      const parsed = readFacts(
        [doc.batch, doc.releaseYear].filter(Boolean).join("\n"),
      );
      const phone = readFacts(text);
      if (
        parsed.ambiguous ||
        phone.ambiguous ||
        !doc.expression ||
        (doc.batch && !parsed.hints.edition) ||
        (doc.releaseYear && !parsed.hints.year) ||
        Object.keys(parsed.hints).some(
          (k) =>
            !["edition", "year"].includes(k) ||
            (phone.hints[k] && phone.hints[k] !== parsed.hints[k]),
        )
      )
        return { reason: "release" };
      const base = previewFields(
        { ...doc, batch: null, releaseYear: null },
        text,
        recognize,
      );
      const identity = base.details || base.transcription;
      if (!identity) return { reason: "release" };
      return {
        reason: "transcription",
        transcription: { ...identity, ...base.proposed, ...parsed.hints },
      };
    }
    // A bare percentage is ambiguous in free text (e.g. 100% agave).
    // Only normalize it inside the already quoted provider ABV field.
    if (/^\d{1,2}(?:[.,]\d{1,2})?\s*%$/.test(doc.abv))
      doc = { ...doc, abv: doc.abv + " ABV" };
    if (doc.abv && !readFacts(doc.abv).hints.abv)
      return { reason: "measurement" };
    const hosted = unique(
      recognize,
      fields
        .map((k) => doc[k])
        .filter(Boolean)
        .join("\n"),
    );
    const local =
      unique(recognize, text) ||
      supportedVariant(recognize({}, text), hosted, doc, text, recognize);
    if (!local) {
      // Keep all single-reader facts in the unverified review.
      const phone = recognize({}, text);
      const only = phone.candidates[0];
      // A lone producer reading can support a transcription, never an exact ID.
      const sameProducer =
        phone.candidates.length === 1 &&
        only.brandOnly &&
        !only.conflicts?.length &&
        (compact(only.fields.brand) === compact(doc.brand) ||
          (compact(only.fields.brand).length >= 6 &&
            compact(doc.brand + " " + doc.expression).startsWith(
              compact(only.fields.brand),
            )));
      if (
        phone.multiple ||
        phone.conflict ||
        phone.needsYear ||
        (phone.candidates.length && !sameProducer) ||
        readFacts(text).ambiguous ||
        !doc.expression ||
        compact(doc.brand).length < 4 ||
        compact(doc.expression).length < 3 ||
        compact(doc.brand) === compact(doc.expression) ||
        !/\p{L}/u.test(doc.expression) ||
        !/\p{L}/u.test(doc.brand)
      )
        return { reason: "local" };
      const hints = readFacts(text).hints;
      for (const k of ["age", "proof", "abv", "size"]) {
        const value = doc[k] && readFacts(doc[k]).hints[k];
        if (value && hints[k] && +value !== +hints[k])
          return { reason: "conflict" };
      }
      const name = compact(doc.expression).startsWith(compact(doc.brand))
        ? doc.expression
        : doc.brand + " " + doc.expression;
      const values = measured(doc, hints);
      if (!values) return { reason: "conflict" };
      const category = suggestedSpirit(name);
      return {
        reason: "transcription",
        transcription: {
          name,
          brand: doc.brand,
          ...(category ? { category } : {}),
          ...values,
        },
      };
    }
    if (!hosted || hosted.id !== local.id) return { reason: "disagreement" };
    // Both readings must support this producer. Token spacing, case and
    // punctuation can vary. Recognition, not substring overlap, decides ID.
    const brand = compact(doc.brand);
    if (brand.length < 4 || !compact(local.label).includes(brand))
      return { reason: "brand" };
    const hints = readFacts(text).hints;
    const strengths = [
      hints,
      local.fields,
      readFacts([doc.proof, doc.abv].filter(Boolean).join("\n")).hints,
    ]
      .flatMap((f) => [f.proof && +f.proof, f.abv && 2 * f.abv])
      .filter(Number.isFinite);
    if (
      strengths.length &&
      Math.max(...strengths) - Math.min(...strengths) > 0.11
    )
      return { reason: "conflict" };
    const details = {
      name: local.label.replaceAll(" · ", " "),
      brand: local.fields.brand,
      category: local.fields.category,
    };
    for (const k of ["age", "proof", "abv", "size"]) {
      if (hints[k] && local.fields[k] && +hints[k] !== +local.fields[k])
        return { reason: "conflict" };
      if (!doc[k]) continue;
      const value = readFacts(doc[k]).hints[k];
      if (!value) continue;
      if ([hints[k], local.fields[k]].some((v) => v && +v !== +value))
        return { reason: "conflict" };
      if (hints[k] === value) details[k] = value;
    }
    const extra = measured(doc, hints);
    if (!extra) return { reason: "conflict" };
    const proposed = Object.fromEntries(
      Object.entries(extra).filter(([k]) => !details[k]),
    );
    for (const k of ["type", "distillery", "country", "region"]) {
      const field = local.fields[k];
      if (
        field &&
        clean(field) &&
        compact(field).length > 3 &&
        compact(text).includes(compact(field))
      )
        proposed[k] = field;
    }
    return {
      id: local.id,
      details,
      ...(Object.keys(proposed).length ? { proposed } : {}),
    };
  } catch {
    return { reason };
  }
}

// Select browser-safe fields explicitly. The lab receives only a public
// re-encoded crop, attribution and proposed catalog fields.
export function practiceSample(item, reference, review) {
  return {
    png: item.png,
    source: reference.source,
    details: review.details ?? null,
  };
}

// Only complete a clipped single-word producer. Preserve the original text
// and all numbers. A rescan cannot replace a concrete or conflicting result.
export function repairClip(text, retry, recognize) {
  const first = recognize({}, text);
  if (
    !text.trim() ||
    first.multiple ||
    first.needsYear ||
    first.conflict ||
    first.candidates.some((c) => !c.brandOnly) ||
    first.candidates.length > 1
  )
    return text;
  const next = unique(recognize, retry);
  if (!next) return text;
  const brand = next.fields.brand.toLowerCase();
  if (
    !/^[a-z]{8,}$/.test(brand) ||
    first.candidates.some((c) => c.fields.brand.toLowerCase() !== brand)
  )
    return text;
  // A missed internal letter also requires a repeated age on both
  // readings and a long matching prefix. Never infer or repair a number.
  const repeatedAge =
    next.fields.age &&
    [text, retry].every(
      (t) =>
        t.split("\n").includes(String(next.fields.age)) &&
        /\byears?\b/i.test(t),
    );
  const clipped = text
    .split("\n")
    .find(
      (s) =>
        s.length >= 7 &&
        s.length < brand.length &&
        (brand.startsWith(s.toLowerCase()) ||
          (repeatedAge &&
            s.length === brand.length - 2 &&
            s.toLowerCase().startsWith(brand.slice(0, 7)) &&
            [...brand].some(
              (_, i) =>
                brand.slice(0, i) + brand.slice(i + 1, -1) === s.toLowerCase(),
            ))),
    );
  if (!clipped || !retry.toLowerCase().split("\n").includes(brand)) return text;
  const lines = retry.toLowerCase().split("\n");
  if (
    !text
      .toLowerCase()
      .split("\n")
      .some(
        (s) =>
          s.length >= 5 && s !== clipped.toLowerCase() && lines.includes(s),
      )
  )
    return text;
  const numbers = (s) => JSON.stringify(s.match(/\d+(?:[.,]\d+)?/g) || []);
  if (numbers(text) !== numbers(retry)) return text;
  const repaired = text
    .split("\n")
    .map((s) => (s === clipped ? next.fields.brand : s))
    .join("\n");
  return unique(recognize, repaired)?.id === next.id ? repaired : text;
}
