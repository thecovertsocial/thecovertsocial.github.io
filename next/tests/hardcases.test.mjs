/* Difficult, realistic identification cases — head to head.

   Every case is a label a collector could actually photograph: OCR-joined
   words, dropped apostrophes, sibling releases that differ only by proof or
   age, stacked age lines read bottom-first, and O/0 confusion in "proof".

   The suite scores two engines on the same 12,473-row catalogue:
     - shipped   `suggestions()` from v2/catalog.js on covert-social-v2.1
     - prototype `search(createIndex(...), parseLabel(...))`
   and prints a comparison table so the difference is visible, not asserted.

   Expectations encode one rule: never confidently name the wrong sibling.
   Abstaining is allowed; naming Weller Special Reserve for a Full Proof label
   is a failure. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { suggestions } from "../../v2/catalog.js";
import { createIndex, parseLabel, search } from "../engine/recognize.js";

const rows = JSON.parse(gunzipSync(readFileSync(new URL("../../catalog.bin", import.meta.url))).toString());
const index = createIndex(rows);

const has = (re) => (row) => row && re.test(`${row.brand} ${row.style ?? ""} ${row.edition ?? ""}`);
const weller = (expr) => (row) => row.brand === "W.L. Weller" && new RegExp(expr, "i").test(row.style ?? "");

/** Each case: a hard label and what the top answer must satisfy. */
const CASES = [
  {
    id: "weller-full-proof",
    text: "WELLER\nFULL PROOF\nKENTUCKY STRAIGHT BOURBON WHISKEY\n114 PROOF · 750 ML",
    must: weller("Full Proof"),
    why: "sibling differs only by the expression in `style`",
  },
  {
    id: "weller-antique-107",
    text: "W L WELLER\nANTIQUE 107\n107 PROOF 750ML",
    must: weller("Antique 107"),
    why: "initials written without periods",
  },
  {
    id: "eagle-rare-10",
    text: "EAGLE RARE\n10 YEARS OLD\nKENTUCKY STRAIGHT BOURBON\n90 PROOF",
    must: (r) => r.brand === "Eagle Rare" && r.age === "10",
    why: "same brand as the 20-year Double Eagle",
  },
  {
    id: "eagle-double-eagle",
    text: "EAGLE RARE\nDOUBLE EAGLE VERY RARE\n20 YEARS OLD\n101 PROOF",
    must: has(/Double Eagle/i),
    why: "the rare expression must beat the everyday 10-year",
  },
  {
    id: "1792-bib",
    text: "1792\nBOTTLED IN BOND\n100 PROOF 750 ML",
    must: (r) => r.brand === "1792" && /Bottled-in-Bond/i.test(r.style ?? ""),
    why: "six sibling releases, only proof and expression differ",
  },
  {
    id: "1792-small-batch",
    text: "1792 SMALL BATCH 93.7 PROOF",
    must: (r) => r.brand === "1792" && /Small Batch/i.test(r.style ?? ""),
    why: "decimal proof printed on the label",
  },
  {
    id: "makers-46",
    text: "MAKER'S MARK 46\n94 PROOF",
    must: has(/Maker's Mark.*46/),
    why: "expression is a bare number",
  },
  {
    id: "makers-cask-strength",
    text: "MAKER'S MARK\nCASK STRENGTH",
    must: has(/Maker's Mark.*Cask Strength/),
    why: "every word of the expression is a generic spirits term",
  },
  {
    id: "bookers-batch",
    text: "BOOKER'S\nBATCH 2023-01\n126.6 PROOF",
    must: (r) => r.brand === "Booker's" && /2023-01/.test(r.edition ?? ""),
    why: "batch code is the identity, not the brand",
  },
  {
    id: "russells-10",
    text: "RUSSELL'S RESERVE\n10 YEAR\n90 PROOF",
    must: (r) => r.brand === "Russell's Reserve" && r.age === "10",
    why: "apostrophe dropped by OCR",
  },
  {
    id: "knob-creek-12",
    text: "KNOB CREEK\n12 YEAR\n100 PROOF",
    must: (r) => r.brand === "Knob Creek" && r.age === "12",
    why: "seven age statements under one brand",
  },
  {
    id: "old-forester-1920",
    text: "OLD FORESTER\n1920 PROHIBITION STYLE\n115 PROOF",
    must: has(/1920/),
    why: "the expression is a year that is not a release year",
  },
  {
    id: "mckenna-bib",
    text: "HENRY MCKENNA\n10 YEAR\nBOTTLED IN BOND\n100 PROOF",
    must: (r) => r.brand === "Henry McKenna" && /Bottled-in-Bond/i.test(r.style ?? ""),
    why: "age and bond status both printed",
  },
  {
    id: "lagavulin-16",
    text: "LAGAVULIN\n16 YEARS\nISLAY SINGLE MALT SCOTCH\n86 PROOF",
    must: (r) => r.brand === "Lagavulin" && r.age === "16",
    why: "same brand ships 8, 11 and 16 year expressions",
  },
  {
    id: "ardbeg-uigeadail",
    text: "ARDBEG\nUIGEADAIL\nNON CHILL FILTERED\n108.4 PROOF",
    must: has(/Uigeadail/i),
    why: "Gaelic expression with no age statement",
  },
  {
    id: "pappy-15",
    text: "PAPPY VAN WINKLE'S FAMILY RESERVE\n15 YEAR\n107 PROOF",
    must: has(/15 Year/i),
    why: "15, 20 and 23 year siblings",
  },
  {
    id: "weller-joined-ocr",
    text: "WELLERFULLPROOF 114 PROOF 750ML",
    must: weller("Full Proof"),
    why: "OCR joined the brand and expression into one word",
  },
  {
    id: "jim-beam-joined",
    text: "JIMBEAM\nDEVIL'S CUT\n90 PROOF",
    must: has(/Devil/i),
    why: "joined brand word, apostrophe dropped",
  },
];

/** Facts that must survive a damaged label, independent of matching. */
const FACT_CASES = [
  {
    id: "stacked-age-bottom-first",
    text: "KNOB CREEK\nyears\n12\naged\n100 PROOF",
    check: (f) => f.age === 12,
    why: "some readers return the three stacked age lines bottom first",
  },
  {
    id: "proof-zero-confusion",
    text: "WELLER FULL PROOF\n114 PR0OF",
    check: (f) => f.proof === 114,
    why: "OCR reads O as 0 inside PROOF",
  },
  {
    id: "proof-caption-above-value",
    text: "EAGLE RARE\nPROOF\n101\n750 ML",
    check: (f) => f.proof === 101,
    why: "caption and value on separate lines",
  },
  {
    id: "conflicting-proof",
    text: "WELLER\n90 PROOF\n100 PROOF\n750 ML",
    check: (f, warnings) => f.proof === undefined && warnings.length > 0,
    why: "two different proofs must be withheld, never averaged",
  },
  {
    id: "release-year-not-founding",
    text: "OLD FORESTER 1920 PROHIBITION STYLE\nRELEASED 2024\n115 PROOF",
    check: (f) => f.year === "2024" && f.proof === 115,
    why: "1920 is the expression, not the release year",
  },
  {
    id: "batch-identifier",
    text: "BOOKER'S\nBATCH 2023-01\n126.6 PROOF",
    check: (f) => /2023-01/.test(String(f.edition ?? "")),
    why: "batch code carries the identity",
  },
];

const table = [];

test("difficult identification cases", async (t) => {
  for (const c of CASES) {
    await t.test(c.id, () => {
      const parsed = parseLabel(c.text);
      const mine = search(index, parsed, { limit: 3 })[0];
      const shipped = suggestions(rows, c.text)[0];

      const mineOk = Boolean(mine && c.must(mine.entry));
      const shippedOk = Boolean(shipped && c.must(shipped));

      table.push({
        case: c.id,
        why: c.why,
        mine: mine ? `${mine.entry.brand}${mine.entry.style ? " · " + mine.entry.style.split("·").pop().trim() : ""}` : "—",
        mineOk,
        shipped: shipped ? `${shipped.brand}${shipped.style ? " · " + shipped.style.split("·").pop().trim() : ""}` : "—",
        shippedOk,
      });

      assert.ok(mineOk, `${c.id}: top answer was ${table.at(-1).mine} (${c.why})`);
    });
  }
});

test("damaged-label facts", async (t) => {
  for (const c of FACT_CASES) {
    await t.test(c.id, () => {
      const { fields, warnings } = parseLabel(c.text);
      assert.ok(c.check(fields, warnings), `${c.id}: ${JSON.stringify(fields)} — ${c.why}`);
    });
  }
});

test("comparison table", () => {
  const pad = (s, n) => String(s).padEnd(n).slice(0, n);
  const lines = table.map(
    (r) =>
      `${pad(r.case, 26)} ${pad(r.mineOk ? "PASS" : "FAIL", 5)} ${pad(r.shippedOk ? "PASS" : "FAIL", 5)} ` +
      `mine=${pad(r.mine, 42)} shipped=${r.shipped}`,
  );
  console.log(`\n${pad("case", 26)} ${pad("mine", 5)} ${pad("2.1", 5)} top answer\n${"-".repeat(120)}`);
  console.log(lines.join("\n"));
  const minePass = table.filter((r) => r.mineOk).length;
  const shippedPass = table.filter((r) => r.shippedOk).length;
  console.log(`\nprototype ${minePass}/${table.length} · shipped 2.1 ${shippedPass}/${table.length}\n`);
});
