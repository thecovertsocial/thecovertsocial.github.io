/* Label facts — the shipped 2.1 extractor, reused rather than rebuilt.

   `v2/label-facts.js` on `covert-social-v2.1` is the production field reader:
   it handles stacked age lines read bottom-first, OCR's O/0 confusion in
   "proof", ABV-vs-proof cross-checks, release-year vs bottling-date, batch
   identifiers and, critically, an `ambiguous` flag that withholds a reading
   instead of guessing. That behaviour is covered by the shipped test suite, so
   the prototype imports it directly instead of maintaining a second, weaker
   copy of the same regexes.

   The prototype adds fields the shipped reader does not extract (rick, floor,
   warehouse, barrel, DSP, edition flags, category). Those stay in
   `engine/recognize.js`; this module owns the merge and the precedence rule:
   the shipped reader wins for every field it covers, and an ambiguous reading
   removes the field from both. */

import { readFacts } from "../../v2/label-facts.js";

export { readFacts };

/** Fields the shipped reader owns, with the type the prototype stores them as. */
const NUMERIC = ["proof", "abv", "age", "size"];
const TEXTUAL = ["year", "edition"];

/**
 * Merge the shipped reader's verdict into the prototype's own field map.
 *
 * @param {Record<string, unknown>} fields  prototype fields, mutated in place
 * @param {string} raw                      label text as read/typed
 * @returns {{ambiguous: boolean, shipped: Record<string, string>, notes: string[]}}
 */
export function mergeShippedFacts(fields, raw) {
  const { hints, ambiguous } = readFacts(raw);
  const notes = [];

  for (const key of NUMERIC) {
    if (hints[key] !== undefined) {
      const value = Number(hints[key]);
      if (Number.isFinite(value)) {
        fields[key] = value;
        continue;
      }
    }
    // The shipped reader withholds a field it cannot read unambiguously. The
    // prototype's own regexes saw the same characters, so they must not keep a
    // value the production reader rejected.
    if (ambiguous && key in fields) delete fields[key];
  }
  for (const key of TEXTUAL) {
    if (hints[key] !== undefined) fields[key] = String(hints[key]);
    else if (ambiguous && key in fields) delete fields[key];
  }

  if (ambiguous) {
    notes.push(
      "Label reads more than one way — strength and age are withheld until you correct the text.",
    );
  }
  return { ambiguous, shipped: hints, notes };
}
