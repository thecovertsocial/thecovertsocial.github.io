import { oneOff, photoNames, reviewBrands } from "./brand-review.js";
// Catalog retrieval runs in a dedicated device worker. OCR and incomplete
// labels can propose a result but cannot approve it.
import { createMatcher, candidate } from "./matcher.js";
import { readFacts } from "../label-facts.js";
import { reference } from "../reference.js";
import { sameCode } from "../providers.js";

const words = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/\bwhisky\b/g, "whiskey")
    .replace(/\bbib\b/g, "bottled in bond")
    .replace(/\b(\d{1,2})[ -]?(?:years?|yrs?|yo|y)\b(?: old\b)?/g, "$1")
    .match(/[\p{L}0-9]+/gu) || [];
const key = (s) => words(s).join(" ");
const common = new Set(
  "a the de an and with of for in by on old aged years year yrs yo batch single double proof barrel cask barrels bottled distillery distilled alc abv vol alcohol volume alcvol Kentucky canadian scotch irish american straight tennessee highland lowland islay speyside whiskey bourbon rye malt vodka tequila cognac liqueur rum gin spirit spirits blended blend small special reserve bottle estate hand made imported product usa limited edition signature dry london extra original gold white black select red bond still pot premium oak wood strength ml cl"
    .toLowerCase()
    .split(" "),
);
const salient = (x) => !common.has(x) && x.length > 1 && !/^\d+$/.test(x);
const personalRelease =
  /\b(private|pick|store|barrel proof|cask strength|single barrel|vintage|release|limited|batch\s*#?\s*\d+|edition|(?:19|20)\d\d)\b/i;
const specific = (value) => new Set(words(value).filter(salient));
// Reviewed producer links in the pinned catalog disambiguate generic styles.
// Require the printed age and full expression. Never derive names from URLs.
const expressions = new Map([
  [
    "https://www.thebalvenie.com/en-gb/our-whisky-collection/cask-finishes/doublewood-12/",
    { age: "12", name: "DoubleWood", pattern: /\bdouble ?wood\b/ },
  ],
  [
    "https://shop.us.thebalvenie.com/products/the-balvenie-caribbean-cask-14",
    { age: "14", name: "Caribbean Cask", pattern: /\bcaribbean ?cask\b/ },
  ],
]);
function printedExpression(r, query) {
  const entry = expressions.get(r.source);
  if (!entry || r.brand !== "The Balvenie" || r.age !== entry.age) return;
  const text = query.join(" ");
  if (
    !query.includes("balvenie") ||
    !query.includes(entry.age) ||
    query.some((w) => /^\d{1,2}$/.test(w) && w !== entry.age) ||
    /\b(single barrel|single cask|peated|batch|vintage|edition)\b/.test(text) ||
    !entry.pattern.test(text) ||
    [...expressions.values()].some((e) => e !== entry && e.pattern.test(text))
  )
    return;
  return entry.name;
}
const differs = (a, b, tolerance = 0) =>
  a && b && Math.abs(Number(a) - Number(b)) > tolerance;
const mismatched = (r, q) =>
  differs(r.age, q.age) ||
  differs(r.abv, q.abv, 0.051) ||
  differs(r.proof, q.proof, 0.11) ||
  differs(r.proof, q.abv && 2 * q.abv, 0.11) ||
  differs(r.abv, q.proof && q.proof / 2, 0.055);
const units =
  /\b\d{1,4}(?:[.,]\d+)?\s*(?:ml|cl|l|proof|%\s*(?:alc\/?vol|alc|vol|abv)?)(?!\p{L})/giu;
function facts(row, text) {
  const { hints, ambiguous } = readFacts(text);
  const conflict =
    ambiguous ||
    differs(hints.year, row.year) ||
    (hints.edition && row.edition && key(hints.edition) !== key(row.edition)) ||
    mismatched(hints, row) ||
    differs(hints.size, row.size) ||
    differs(row.proof, row.abv && 2 * row.abv, 0.11);
  return { hints, conflict, q: { ...row, ...hints } };
}
function family(product, strong = false) {
  const { barcode, brand, category, name, source } = product;
  return {
    id: "ref-" + barcode,
    label: name,
    fields: { brand, category },
    conflicts: [],
    confidence: strong ? "Medium" : "Review",
    source,
    date: "2025-08-03",
    strong,
    family: true,
  };
}

// OCR frequently joins a printed word to ornamentation or cuts off its
// ending. Require two distinct words with one full, non-generic anchor.
// No arbitrary substring matches, SKU guesses or one-word corrections.
function fragments(row, text, query) {
  if (
    row.name ||
    row.barcode ||
    row.year ||
    row.edition ||
    personalRelease.test(text)
  )
    return [];
  const hits = reference.filter((r) => {
    if (
      mismatched(r, row) ||
      differs(r.size, row.size) ||
      (row.brand && key(row.brand) !== key(r.brand)) ||
      (row.category && key(row.category) !== key(r.category)) ||
      (row.age && !r.age)
    )
      return false;
    const needed = words(r.name);
    if (query.some((w) => /^\d{2,}$/.test(w) && !needed.includes(w)))
      return false;
    const tokens = [
      ...new Set(needed.filter((w) => salient(w) && w.length >= 4)),
    ];
    if (tokens.length < 2 || !tokens.some((w) => query.includes(w)))
      return false;
    const available = [...query];
    return tokens.every((w) => {
      const i = available.findIndex(
        (t) =>
          t === w ||
          (t.length >= 4 && oneOff(t, w)) ||
          (t.length >= 6 && w.startsWith(t)) ||
          (t.length <= w.length + 2 && t.endsWith(w)),
      );
      if (i < 0) return false;
      available.splice(i, 1);
      return true;
    });
  });
  return hits.length === 1 ? [family(hits[0])] : [];
}
// A clipped brand can still have a complete numeric name on the label.
// Require its own printed strength and a full matching style. Exclude aged
// and special releases rather than borrowing their details from a sibling.
function numberedLabel(entries, row, raw, hints) {
  if (
    !hints.abv ||
    hints.age ||
    hints.edition ||
    hints.year ||
    personalRelease.test(raw) ||
    /\b(?:finish(?:ed)?|years?|yrs?|rye|bonded|aged|cask|barrel)\b/i.test(
      raw,
    ) ||
    Object.values(row).some(Boolean)
  )
    return;
  const text = " " + key(raw) + " ";
  const matches = entries.filter(({ r, brand }) => {
    const [name, number] = brand;
    if (+number !== 2 * hints.abv || mismatched(r, hints)) return false;
    const phrase = name.slice(0, -1) + " " + number + " " + key(r.style);
    return (
      text.includes(" " + phrase + " ") &&
      words(raw)
        .filter((w) => /^\d+$/.test(w))
        .every((w) => w === number)
    );
  });
  if (matches.length !== 1) return;
  const c = candidate(matches[0].r, row, false);
  if (c.conflicts.length) return;
  c.fields = { brand: c.fields.brand, category: c.fields.category };
  return c;
}

// The top result can be a family. An alternate needs label evidence
// that distinguishes it from the leader, not just the same brand.
function photoChoices(ranked) {
  const [first] = ranked;
  if (first.c.family) return [first.c];
  return ranked
    .filter(
      (item, i) =>
        i === 0 ||
        item.c.family ||
        item.evidence.some((word) => !first.evidence.includes(word)),
    )
    .slice(0, 3)
    .map((item) => item.c);
}

export function createRecognizer(rows) {
  const baseline = createMatcher(rows);
  const detect = photoNames(rows);
  const index = new Map();
  const entries = rows.map((r) => {
    const brand = words(r.brand),
      identity = new Set(words(r.label + " " + r.category));
    const keys = [
      ...new Set([
        ...brand.filter(salient),
        ...brand.filter((w) => /^\d{4}$/.test(w)),
        ...specific(r.distillery),
      ]),
    ];
    const item = {
      r,
      brand,
      keys,
      identity,
      details: specific(r.style + " " + (r.edition || "")),
    };
    for (const k of keys) {
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(item);
    }
    return item;
  });
  const numbered = entries.filter(
    ({ r, brand }) =>
      !r.conflict &&
      !r.age &&
      !r.edition &&
      brand.length === 2 &&
      /^[a-z]{5,}$/.test(brand[0]) &&
      brand[1] === r.proof &&
      words(r.style).length >= 3,
  );
  // Automatic completion requires an exact checked name or a distinctive
  // typed expression. A photograph always goes through human review.
  return (row, photoText = "") => {
    const photo = !!photoText;
    const text = String(photoText || row.name || "").slice(0, 600);
    const { hints, conflict, q } = facts(row, text);
    if (conflict) return { candidates: [], hints: {}, conflict: true };
    const raw = text.replace(units, " ");
    const typed = String(row.name || "").trim();
    const checked = reference.find((x) => key(x.name) === key(typed));
    const barcode = reference.find((x) => sameCode(row.barcode, x.barcode));
    if (
      barcode &&
      (differs(barcode.size, q.size) ||
        mismatched(barcode, q) ||
        (checked && barcode !== checked))
    )
      return { candidates: [], hints: {}, conflict: true };
    if (
      checked &&
      !photo &&
      !row.barcode &&
      !row.edition &&
      !row.year &&
      !mismatched(checked, q) &&
      !differs(checked.size, q.size) &&
      ["brand", "category", "country", "region"].every(
        (k) => !row[k] || !checked[k] || key(row[k]) === key(checked[k]),
      )
    ) {
      // A known expression without a scanned SKU establishes its family only.
      // Preserve richer two-source matches where available.
      const cross = baseline({ ...row, name: typed }).find((c) => c.strong);
      if (cross) return { candidates: [cross], hints };
      if (!personalRelease.test(typed) && !/rare breed/i.test(typed)) {
        return { candidates: [family(checked, true)], hints };
      }
    }
    const original = photo ? [] : baseline({ ...row, name: typed });
    const auto = original.find((c) => c.strong);
    if (
      auto &&
      !differs(checked?.size, q.size) &&
      !row.year &&
      !row.edition &&
      !mismatched(auto.fields, q) &&
      (!personalRelease.test(typed) ||
        (checked &&
          checked.proof &&
          !/private|pick|vintage|release|limited|edition/i.test(typed))) &&
      !/\b(?:batch|lot|no)\s*#?\s*\d+/i.test(typed)
    ) {
      return { candidates: [auto], hints };
    }
    const query = words(
      [raw, row.brand, row.edition, row.year].filter(Boolean).join(" "),
    );
    const found = photo ? detect(raw) : [];
    let expanded = false;
    if (
      !typed &&
      !row.barcode &&
      !row.brand &&
      found.length === 1 &&
      found[0].exact
    ) {
      const parts = words(found[0].row.brand);
      const i = query.indexOf(parts.join(""));
      if (
        i >= 0 &&
        parts.length > 1 &&
        parts.every((w) => w.length >= 3) &&
        !parts.every((w) => query.includes(w))
      ) {
        query.splice(i, 1, ...parts);
        expanded = true;
      }
    }
    const have = new Set(query);
    const ids = new Set(
      original.map((c) => entries[+c.id - 1]).filter(Boolean),
    );
    for (const w of have) for (const e of index.get(w) || []) ids.add(e);
    const ranked = [];
    let needsYear = false;
    const explicitYear = row.year || raw.match(/\b(?:19|20)\d\d\b/)?.[0];
    const colour =
      photo &&
      key(raw).match(/\b(red|blue|black|green|gold|white) label\b/)?.[1];
    if (colour) {
      const labels = new Set(
        key(raw).match(/\b(?:red|blue|black|green|gold|white) label\b/g),
      );
      if (labels.size > 1) return { candidates: [], hints: {}, conflict: true };
    }
    // Do not substitute a standard bottling for an explicitly printed
    // strength expression, even when the brand and age are identical.
    const printed = " " + query.join(" ") + " ";
    const styles = photo
      ? [
          "black",
          "double oak",
          "single barrel",
          "single cask",
          "barrel strength",
          "cask strength",
        ].filter((phrase) => printed.includes(" " + phrase + " "))
      : [];
    // Preserve an explicit expression even if a conflicting strength
    // eliminates its catalog row. Never substitute the standard bottle.
    const makers46 = photo && /\bmakers ?mark (?:no )?46\b/.test(printed);
    const strengthStyle = styles.some((phrase) => phrase.endsWith(" strength"));
    // Flavours and finishes are variant evidence in either direction.
    // Never substitute a plain bottling for a named flavour (or vice versa).
    const flavours =
      /^(?:honey|apple|peach|coconut|pineapple|watermelon|vanilla|cherry|mango|lemon|raspberry|grapefruit|coffee|caramel|cinnamon|peanut|salted|marshmallow|chocolate|spiced|bonded|stout|caskmates|caribbean)$/;
    // A grain can be part of the catalog brand, even though it is a
    // common word for ranking. Never infer a rye variant from its producer.
    // Also catch adjacent words joined by label OCR.
    const printedGrain = photo && printed.match(/(malt|rye) ?whiske?y\b/)?.[1];
    const modifiers = photo ? query.filter((w) => flavours.test(w)) : [];
    const varieties = [
      "bourbon",
      "scotch",
      "tequila",
      "cognac",
      "rum",
      "gin",
      "vodka",
      "mezcal",
      "rye",
      "reposado",
      "anejo",
      "blanco",
      "peated",
      "unpeated",
    ];
    for (const { r, keys, identity, brand, details } of ids) {
      const hits = brand.filter((w) => have.has(w));
      if (r.conflict || mismatched(r, q)) continue;
      // Do not fall through from an unreadable Old No. label to a
      // different Jack Daniel's expression on generic whiskey wording.
      if (
        photo &&
        identity.has("jack") &&
        identity.has("daniels") &&
        ((!have.has("daniels") && !have.has("gentleman")) ||
          (identity.has("gentleman") && !have.has("gentleman")) ||
          (identity.has("rye") && !have.has("rye")))
      )
        continue;
      if (makers46 && !identity.has("46")) continue;
      if (colour && !identity.has(colour)) continue;
      if (photo) {
        // A shared spirit name is insufficient for a numbered brand
        // (e.g. Pastis 51). Proof and volume were already stripped.
        if (
          brand.length === 2 &&
          /^\d+$/.test(brand[1]) &&
          key(r.style?.split(" · ")[0]) === brand[0] &&
          !have.has(brand[1])
        )
          continue;
        if (printedGrain && !identity.has(printedGrain)) continue;
        if (brand.includes("rye") && !have.has("rye") && printedGrain !== "rye")
          continue;
        const variants = (r.style || "").split(" · ").map(key);
        const knownExpression = printedExpression(r, query);
        const descriptive =
          /^(?:smooth|sweet|mash|royal|sour|smoky|cream|light|finished|finish|distilled|premium|extra|solera|gran|reserva|original|london|dry|style|barrel|cask|select|special|irish|blend|bottled|blended|distillery|overproof|grappa|brut|classic|reserve|aged|superior|silver|gold|black|white|label|product|imported)$/;
        if (
          !hits.some(
            (w) =>
              (salient(w) && !flavours.test(w) && !descriptive.test(w)) ||
              /^\d{4}$/.test(w),
          )
        )
          continue;
        // Require identifying words from the producer, not just a spirit,
        // finish or portion of a compound brand.
        const anchors = brand.filter(
          (w) => salient(w) && !descriptive.test(w) && !flavours.test(w),
        );
        if (anchors.length && !anchors.some((w) => have.has(w))) continue;
        if (brand.some((w) => /^\d{2,4}$/.test(w) && !have.has(w))) continue;
        if (r.age && !q.age && !have.has(r.age) && details.size) continue;
        if (!knownExpression && modifiers.some((w) => !identity.has(w)))
          continue;
        if (brand.some((w) => flavours.test(w) && !have.has(w))) continue;
        if (/\b(?:cask|barrel) strength\b/.test(key(r.style)) && !strengthStyle)
          continue;
        if (
          /\boverproof\b/.test(key(r.style)) &&
          !/\boverproof/.test(printed) &&
          !q.abv &&
          !q.proof
        )
          continue;
        if (
          query.some((w) => /^(?:reserve|overproof|overproofrum)$/.test(w)) &&
          !identity.has("reserve") &&
          !identity.has("overproof") &&
          !knownExpression
        )
          continue;
        if (
          /\b(?:gin|rum|tequila|vodka)\b/.test(key(r.brand)) &&
          !brand.every((w) => have.has(w))
        )
          continue;
        if (
          !r.age &&
          !r.edition &&
          brand.length === 1 &&
          variants.at(-1) === brand[0] &&
          variants[0] === "vodka" &&
          !have.has("vodka") &&
          !q.abv &&
          !q.proof
        )
          continue;
        const whole = brand.every((w) => have.has(w));
        if (
          !whole &&
          brand.some(
            (w) =>
              w.length >= 4 &&
              salient(w) &&
              !descriptive.test(w) &&
              !have.has(w) &&
              !query.some((t) => t.length >= 5 && oneOff(t, w)),
          )
        )
          continue;
        const style = variants[0];
        if (
          /^(reposado|blanco|anejo|extra anejo|joven)$/.test(style) &&
          !printed.includes(" " + style + " ") &&
          !(/^(?:blanco)$/.test(style) && /\b(?:silver|plata)\b/.test(printed))
        )
          continue;
        if (
          !knownExpression &&
          !q.age &&
          !q.proof &&
          !q.abv &&
          !query.some(
            (w) => !brand.includes(w) && (identity.has(w) || salient(w)),
          ) &&
          new Set(hits).size < 2
        )
          continue;
        // Require the variant itself. "Select Reserve" and "Gold Reserve"
        // share a descriptor. Neither should establish the other.
        if (variants.length > 1 && !knownExpression && !r.edition) {
          const last = variants.at(-1);
          const tail = words(last).filter((w) => !brand.includes(w));
          if (
            last.endsWith(" reserve") &&
            !tail.filter((w) => !/^\d+$/.test(w)).every((w) => have.has(w))
          )
            continue;
          const descriptiveOnly =
            /(?: base| origin| agave| multi origin)$/.test(last) ||
            /^(?:vegan|distilled|intensely smooth premium|100 agave)$/.test(
              last,
            );
          const specificTail = tail.filter(
            (w) =>
              salient(w) ||
              /^(?:gold|black|green|blue|white|red|blanco|reposado|anejo|bonded|double)$/.test(
                w,
              ),
          );
          if (
            specificTail.length &&
            !descriptiveOnly &&
            !tail.every((w) => have.has(w)) &&
            !have.has(tail.join("")) &&
            !specificTail.some((w) => have.has(w) && !descriptive.test(w)) &&
            !(
              r.age &&
              (q.age || have.has(r.age)) &&
              ["peated", "sherry cask"].includes(last)
            ) &&
            !(r.category === "Cognac" && /^1[5-8]\d{2}/.test(last)) &&
            !(last === "carta blanca superior" && have.has("superior"))
          )
            continue;
        }
        // A Cognac cru is shared across grades. Require visible grade
        // or expression evidence before ranking a particular bottling.
        if (r.category === "Cognac" && variants.length > 1) {
          const suffix = words(variants.at(-1));
          const numberedName =
            /^1[5-8]\d{2}$/.test(suffix[0]) &&
            have.has(suffix[0]) &&
            suffix.length > 1;
          if (!numberedName && !printed.includes(" " + variants.at(-1) + " "))
            continue;
          if (
            query.some(
              (w) => /^(?:vs|vsop|xo|xxo|extra)$/.test(w) && !identity.has(w),
            )
          )
            continue;
        }
        // "Crème irlandaise" is a translation of Irish cream. Require
        // a named flavour shared by brand and style before offering it.
        const flavour = variants.at(-1);
        if (
          variants[0] === "cream liqueur" &&
          variants.length >= 3 &&
          brand.includes(flavour) &&
          !have.has(flavour)
        )
          continue;
        // A single "Triple Distilled" does not prove "Triple Triple".
        if (
          variants.some(
            (variant) =>
              /^([a-z]{4,}) \1$/.test(variant) &&
              !printed.includes(" " + variant + " "),
          )
        )
          continue;
        // Do not infer Sherry Edition or Origin Series from Black Label.
        if (
          colour &&
          variants.some(
            (variant, i) =>
              variant.startsWith(colour + " label") &&
              !printed.includes(" " + variants.slice(i).join(" ") + " "),
          )
        )
          continue;
      }
      if (strengthStyle && !/\b(?:cask|barrel) strength\b/.test(key(r.label)))
        continue;
      const anchors = keys.filter((w) => have.has(w));
      // A common label word alone should never make a rare bottle appear.
      if (
        photo &&
        !hits.some(
          (w) =>
            w.length >= 4 ||
            (!common.has(w) && have.has(w) && hits.length >= 2),
        )
      )
        continue;
      if (
        !anchors.length ||
        !hits.length ||
        !hits.some((w) => salient(w) || /^\d{4}$/.test(w))
      )
        continue;
      // "Old" and a partial brand cannot establish a numbered release.
      if (
        photo &&
        brand.some(
          (w, i) => /^\d+$/.test(w) && brand[i - 1] === "no" && !have.has(w),
        )
      )
        continue;
      // Shared descriptors alone can point to an unrelated producer.
      if (
        photo &&
        !hits.some(
          (w) => salient(w) && !/^(smooth|royal|sour|mash)$/.test(w),
        ) &&
        hits.some((w) => /^(smooth|royal|sour|mash)$/.test(w))
      )
        continue;
      if (hits.length < Math.ceil(brand.filter(salient).length * 0.55))
        continue;
      if (explicitYear && !identity.has(explicitYear)) continue;
      if (q.age && !r.age && !identity.has(String(q.age))) continue;
      if (varieties.some((w) => have.has(w) && !identity.has(w))) continue;
      const uncommon = query.filter(salient);
      const missing = uncommon.filter(
        (w) => !identity.has(w) && !keys.includes(w),
      );
      if (uncommon.length && missing.length === uncommon.length) continue;
      if (!photo && missing.length > Math.max(1, uncommon.length * 0.4))
        continue;

      const coverage = [...have].filter((w) => identity.has(w));
      const quality = anchors.reduce(
        (n, w) => n + Math.log(1 + rows.length / index.get(w).length),
        0,
      );
      // OCR can join adjacent label words. Reward only the whole printed
      // expression after an independently matched brand, never substrings.
      let joined = false;
      if (photo && hits.length === brand.length && r.style?.includes(" · ")) {
        const suffix = words(r.style.split(" · ").at(-1));
        if (
          suffix.length >= 2 &&
          suffix.some(salient) &&
          suffix.every((w) => /^[a-z]{3,}$/.test(w))
        ) {
          const phrase = suffix.join("");
          joined = phrase.length >= 8 && have.has(phrase);
        }
      }
      const expression =
        photo && !typed && !row.barcode && !row.edition && !row.year
          ? printedExpression(r, query)
          : undefined;
      if (
        expanded &&
        !joined &&
        !(
          found.length === 1 &&
          found[0].exact &&
          key(found[0].row.brand) === key(r.brand) &&
          r.style?.includes(" · ") &&
          words(r.style.split(" · ").at(-1)).some(salient) &&
          words(r.style.split(" · ").at(-1)).every((w) => have.has(w))
        )
      )
        continue;
      const score =
        (expression ? 24 : 0) +
        (joined ? 18 : 0) +
        quality +
        6 * hits.length -
        5 * (brand.length - hits.length) +
        coverage.reduce((n, w) => n + (salient(w) ? 6 : 2), 0) -
        [...details].filter((w) => !have.has(w)).length * 3 -
        missing.length * 3 +
        (q.age && r.age ? 16 : r.age && !have.has(r.age) ? -6 : 0) +
        (have.has(r.age) ? 12 : 0) +
        ((q.abv && r.abv) || (q.proof && r.proof) ? 10 : 0) +
        (r.edition ? (explicitYear ? 12 : -8) : 0);
      const c = candidate(r, { ...row, name: typed }, false);
      if (
        photo &&
        !r.age &&
        !r.edition &&
        r.style &&
        r.style
          .split(" · ")
          .every((part) =>
            (" " + key(r.brand) + " ").includes(" " + key(part) + " "),
          )
      )
        c.label = r.brand;
      else if (
        photo &&
        !r.age &&
        !r.edition &&
        r.style?.endsWith(" · " + r.brand)
      )
        c.label = r.label.slice(0, -(" · " + r.brand).length);
      if (expression)
        c.label = r.brand + " · " + expression + " · " + r.age + " Year";
      c.strong = false;
      c.confidence = "Review";
      if (
        c.conflicts.some(
          (k) =>
            ![
              "barcode",
              "type",
              "region",
              "country",
              "distillery",
              "mashBill",
            ].includes(k),
        )
      )
        continue;
      if (q.edition && !words(q.edition).every((w) => identity.has(w)))
        continue;
      if (
        barcode &&
        !words(barcode.brand)
          .filter(salient)
          .every((w) => identity.has(w))
      )
        continue;
      if (
        r.edition &&
        !explicitYear &&
        !row.edition &&
        !words(r.edition).every((w) => have.has(w))
      ) {
        if (
          /\b(?:19|20)\d\d\b/.test(r.edition) &&
          !missing.length &&
          brand.filter(salient).every((w) => have.has(w))
        )
          needsYear = true;
        continue;
      }
      if (
        photo &&
        !r.age &&
        !r.edition &&
        key(r.style) === "single malt" &&
        brand.filter(salient).length === 1
      ) {
        c.family = true;
        c.fields = { brand: r.brand, category: r.category };
        c.id = "family-" + r.id;
      }
      if (r.age && !q.age && !have.has(r.age) && !details.size) {
        // A printed style may be shared by multiple ages. Offer only the
        // visible family and never copy strength or age from a sibling.
        const phrase = r.style
          ?.split(" · ")
          .at(-1)
          .replace(/^\d+ years? /i, "");
        if (
          !photo ||
          typed ||
          row.barcode ||
          row.edition ||
          row.year ||
          r.edition ||
          found.length !== 1 ||
          !found[0].exact ||
          key(found[0].row.brand) !== key(r.brand) ||
          !phrase ||
          words(phrase).length < 3 ||
          !(" " + query.join(" ") + " ").includes(" " + key(phrase) + " ") ||
          query.some((w) => /^\d{1,2}$/.test(w))
        )
          continue;
        c.label = r.brand + " · " + phrase;
        c.fields = { brand: r.brand, category: r.category };
        c.family = true;
        c.id = "family-" + r.id;
        ranked.push({ score: score + 20, c });
        continue;
      }
      if (
        photo &&
        typed &&
        words(typed)
          .filter(salient)
          .some((w) => !identity.has(w) && !keys.includes(w))
      )
        continue;
      const evidence = photo
        ? [
            ...coverage.filter(
              (w) => !brand.includes(w) && (salient(w) || /^\d+$/.test(w)),
            ),
            ...(joined || expression ? [key(expression || r.style)] : []),
            ...styles.filter((phrase) =>
              (" " + key(r.style) + " ").includes(" " + phrase + " "),
            ),
            ...(q.proof && r.proof ? ["proof"] : []),
            ...(q.abv && r.abv ? ["abv"] : []),
          ]
        : [];
      ranked.push({ score, c, evidence });
    }
    ranked.sort((a, b) => b.score - a.score);
    // Never offer an arbitrary vintage, even when there is only one
    // dated release in the pinned index. Ask for label evidence instead.
    if (!ranked.length && needsYear)
      return { candidates: [], hints, needsYear };
    if (photo) {
      if (!ranked.length && !found.length) {
        const match = numberedLabel(numbered, row, raw, hints);
        if (match) return { candidates: [match], hints };
      }
      const candidates = ranked.length
        ? photoChoices(ranked)
        : fragments(q, raw, query);
      if (
        typed ||
        row.barcode ||
        row.brand ||
        row.year ||
        row.edition ||
        row.category ||
        row.distillery ||
        row.proof ||
        row.abv ||
        row.age ||
        row.size
      )
        return { candidates, hints };
      const explicit = reference.find(
        (r) => colour && key(r.name) === key(raw) && !mismatched(r, q),
      );
      if (explicit) {
        // A clean colour label can have both a reference and a catalog
        // record. Resolve only a unique, complete unaged expression.
        const only = candidates[0];
        if (
          candidates.length === 1 &&
          !only.family &&
          !only.conflicts?.length &&
          !only.fields.age &&
          !only.fields.edition &&
          key(only.fields.brand) === key(explicit.brand) &&
          key(
            only.fields.brand + " " + only.fields.type?.split(" · ").at(-1),
          ) === key(explicit.name)
        ) {
          const { brand, category } = only.fields;
          return {
            candidates: [{ ...only, fields: { brand, category } }],
            hints,
          };
        }
        return { candidates: [family(explicit)], hints };
      }
      const choices = reviewBrands(found, candidates);
      const multiple = found.length > 1 && choices !== candidates;
      return { candidates: choices, hints: multiple ? {} : hints, multiple };
    }
    const best = ranked[0]?.c;
    // A fully spelled, unique standard expression can identify the product.
    // Numeric and release-specific fields still need independent evidence.
    if (
      best &&
      !photo &&
      !row.barcode &&
      !row.year &&
      !row.edition &&
      !best.conflicts.length &&
      !best.fields.edition &&
      !personalRelease.test(typed + " " + best.label) &&
      new URL(best.source).pathname.length > 1
    ) {
      const exact = (c) =>
        key(c.fields.brand + " " + c.fields.type) === key(typed);
      if (
        exact(best) &&
        ranked.filter((x) => exact(x.c)).length === 1 &&
        specific(typed).size >= 2 &&
        (!best.fields.age || have.has(best.fields.age)) &&
        ranked.every(
          (x) =>
            x.c === best || key(x.c.fields.brand) !== key(best.fields.brand),
        )
      ) {
        const { brand, category, type } = best.fields;
        return {
          candidates: [
            {
              ...best,
              fields: { brand, category, type },
              strong: true,
              confidence: "Medium",
            },
          ],
          hints,
        };
      }
    }
    return { candidates: ranked.slice(0, 3).map((x) => x.c), hints };
  };
}
