/* Illustrative secondary-market tiers.

   IMPORTANT: these are hand-curated indicative ranges for a prototype, not a
   market feed. The catalogue in this repo contains no prices at all, and Open
   Prices (which the shipped app queries) has almost no coverage for allocated
   American whiskey. Ranges are labelled "indicative" everywhere they surface,
   and any real deployment should replace this table with a licensed sales feed
   or the collector's own comps — the valuation engine already prefers comps.

   `match` tokens must survive nameKey() (see engine/text.js), i.e. avoid words
   the generic list strips, such as RESERVE, SINGLE, BARREL, BOURBON. */

export const MARKET_TIERS = [
  {
    match: ["PAPPY", "VAN", "WINKLE", "15"],
    low: 1400, high: 2100, confidence: "Medium", updated: "2026-12",
    note: "Van Winkle 15yr Family Reserve — allocated, thin market",
  },
  {
    match: ["PAPPY", "VAN", "WINKLE", "20"],
    low: 2600, high: 3800, confidence: "Medium", updated: "2026-12",
    note: "Van Winkle 20yr Family Reserve",
  },
  {
    match: ["PAPPY", "VAN", "WINKLE", "23"],
    low: 4800, high: 7000, confidence: "Low", updated: "2026-12",
    note: "Van Winkle 23yr — very thin market, wide spread",
  },
  {
    match: ["EAGLE", "RARE", "17"],
    low: 900, high: 1500, confidence: "Medium", updated: "2026-12",
    note: "Eagle Rare 17yr (Buffalo Trace Antique Collection)",
  },
  {
    match: ["GEORGE", "STAGG"],
    low: 320, high: 520, confidence: "Medium", updated: "2026-12",
    note: "George T. Stagg (Antique Collection), varies by proof",
  },
  {
    match: ["WILLIAM", "LARUE", "WELLER"],
    low: 1100, high: 1700, confidence: "Low", updated: "2026-12",
    note: "William Larue Weller — cask strength wheated",
  },
  {
    match: ["WELLER", "FULL", "PROOF"],
    low: 180, high: 280, confidence: "Medium", updated: "2026-12",
    note: "Weller Full Proof — allocated in most states",
  },
  {
    match: ["WELLER", "SPECIAL"],
    low: 45, high: 85, confidence: "Medium", updated: "2026-12",
    note: "Weller Special Reserve — state-dependent allocation",
  },
  {
    match: ["WELLER", "107"],
    low: 90, high: 150, confidence: "Medium", updated: "2026-12",
    note: "Weller Antique 107",
  },
  {
    match: ["BLANTONS"],
    low: 95, high: 160, confidence: "Medium", updated: "2026-12",
    note: "Blanton's Single Barrel — store pick premium not included",
  },
  {
    match: ["TAYLOR", "SMALL"],
    low: 110, high: 180, confidence: "Medium", updated: "2026-12",
    note: "E.H. Taylor Jr. Small Batch",
  },
  {
    match: ["TAYLOR", "BARREL", "PROOF"],
    low: 320, high: 480, confidence: "Low", updated: "2026-12",
    note: "E.H. Taylor Barrel Proof",
  },
  {
    match: ["STAGG"],
    low: 150, high: 240, confidence: "Medium", updated: "2026-12",
    note: "Stagg (formerly Stagg Jr.) batch releases",
  },
  {
    match: ["MICHTERS", "10"],
    low: 180, high: 260, confidence: "Medium", updated: "2026-12",
    note: "Michter's 10 Year Bourbon",
  },
  {
    match: ["BOOKERS"],
    low: 95, high: 140, confidence: "Medium", updated: "2026-12",
    note: "Booker's small batch, varies by batch",
  },
  {
    match: ["ELIJAH", "CRAIG"],
    low: 90, high: 140, confidence: "Medium", updated: "2026-12",
    note: "Elijah Craig Barrel Proof, batch and proof dependent",
  },
  {
    match: ["FOUR", "ROSES", "BARREL", "STRENGTH"],
    low: 85, high: 130, confidence: "Medium", updated: "2026-12",
    note: "Four Roses Barrel Strength",
  },
  {
    match: ["RUSSELLS", "13"],
    low: 180, high: 280, confidence: "Low", updated: "2026-12",
    note: "Russell's Reserve 13 Year",
  },
  {
    match: ["LAGAVULIN", "16"],
    low: 90, high: 115, confidence: "High", updated: "2026-12",
    note: "Lagavulin 16 — widely distributed, stable pricing",
  },
  {
    match: ["REDBREAST", "12"],
    low: 65, high: 85, confidence: "High", updated: "2026-12",
    note: "Redbreast 12 — widely distributed",
  },
];

/** Look up the illustrative tier for a bottle name, for UI hints. */
export function tierFor(name) {
  return MARKET_TIERS.find((t) =>
    t.match.every((token) => name.toUpperCase().includes(token)),
  );
}
