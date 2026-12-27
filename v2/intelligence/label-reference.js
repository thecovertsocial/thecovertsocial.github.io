// Require all three printed elements. A name-only retail hit cannot resolve
// a photograph or prove a batch, annual release, or bottle code.
import { readFacts } from "../label-facts.js";

const normalized = (s) =>
  s
    .normalize("NFKC")
    .replace(/’/g, "'")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
export function printedListing(row, text, find) {
  if (!text || text.length > 600 || row.barcode || row.edition || row.year)
    return;
  const { hints, ambiguous } = readFacts(text);
  if (ambiguous || !hints.size || (!hints.proof && !hints.abv)) return;
  const name = normalized(
    text.replace(
      /\b\d{1,4}(?:[.,]\d+)?\s*(?:ml|cl|l|proof|%\s*(?:alc(?:\.?\s*\/\s*vol)?|abv|vol))\b/gi,
      " ",
    ),
  );
  if (
    !name ||
    (row.name && normalized(row.name) !== name) ||
    /\b(?:19\d\d|20\d\d|edition|release|vintage|limited|private|pick|lot|batch\s*#?\d+)\b/i.test(
      name,
    )
  )
    return;
  const listing = find({ ...row, name });
  if (
    !listing ||
    normalized(listing.name) !== name ||
    +hints.size !== listing.size ||
    (hints.proof && +hints.proof !== listing.proof) ||
    (hints.abv && Math.abs(2 * hints.abv - listing.proof) > 0.01) ||
    !listing.entries.some(
      (e) => e.kind.endsWith("retail listing") && !e.edition,
    )
  )
    return;
  return { listing, hints };
}
