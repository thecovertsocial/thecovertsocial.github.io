# Covert Social — cross-branch comparison

What the most advanced existing implementation does, what this prototype does,
and where the two should be combined. Written after auditing every branch in the
repository, not just `main`.

---

## Method

| Step | What was done |
| --- | --- |
| Branch inventory | `git fetch --all`, then file trees and commit graphs for all six development branches. |
| Source recovery | `covert-social-v2.1` (`24eea01`) checked out into a worktree and copied **unchanged** into `v2/` on this branch. |
| Read the real implementation | `v2/app.js` (2,495 lines), `catalog.js`, `recognize.js`, `label-facts.js`, `bottle-vision.js`, `vision-reader.js`, `scan-live.js`, `mobile-ui.js`, `merge.js`, `validation.js`, `projection.js`, plus `PROGRESS.md`, `RECOGNITION.md`, `COVERAGE.md`, `MARKET-SOURCES.md`, `HOSTED-VISION.md`, `REAL-PHOTOS.md`, `PAGES-RELEASE.md`. |
| Build the recovered source | `npm ci && npm run build` on `node:24-bookworm-slim` → 845 KB `public/app.js`. Build succeeded. |
| Run its test suite | Nine non-browser suites attempted: **5 pass** (`recognition`, `market`, `price-watch`, `research-study`, `m2`), **4 abort** on a missing Chromium binary (`sync`, `provider`, `intelligence`, `firebase-vision`) — a container limitation, not a source defect. `test.js` and `gallery-test.js` are browser-only. |
| Compare engines | 18 difficult identification cases scored against both engines on the same 12,473-row catalogue (`next/tests/hardcases.test.mjs`). |
| Verify the prototype | 57/57 tests pass; on-device OCR measured in a real browser; camera sheet verified without a camera present. |

Everything claimed as measured below was run in this session. Claims that come
from the team's own documents are labelled as such and were not re-run.

---

## 1. What is actually where

| Branch | Commit | What it holds |
| --- | --- | --- |
| `main` = `covert-social-pages-rc` | `7d34feb` | The deployed 2.0 artifact only: minified `app.js`, vendor chunks, OCR assets, `catalog.bin`. No sources. |
| **`covert-social-v2.1`** | `24eea01` | **The most advanced source tree.** 175 files in `v2/`, 30+ tests, CI on Chromium and mobile WebKit, 60+ measured commits. |
| `covert-social-v2` | `7545761` | Earlier source tree with the `intelligence/` researcher, local LLM harness, feed preparation. |
| `covert-social-gift-release` | `84e10a6` | The single-file "gift" build plus its gate/staging/compat test matrix. |
| `covert-social-verify-7d34feb` | `0f208ae` | Verification copy of the 2.0 release candidate. |
| `development/v2` | `70461f1` | The twelve root modules only (v1.3-era shell). |

**This corrects the first audit.** It claimed there was no editable source, no
build system, no tests and no development branches. All four were wrong: the
clone only had `main`, so only the deployed bundle was visible.

**The recovery is real.** The source builds and its core suites pass, so `v2/` is
the genuine editable tree rather than a partial export. It is kept in its own
directory, unchanged, so the deployed root artifact is untouched.

---

## 2. Feature by feature

Legend: ✅ present · ⚠️ present but limited · ❌ absent.
"Verified" means this session measured or ran it; "documented" means the claim
comes from the team's own records.

| Capability | Shipped 2.1 (`v2/`) | Prototype (`next/`) |
| --- | --- | --- |
| Editable source tree | ✅ 175 files, esbuild, lockfile | ✅ 15 modules, no build step |
| Automated tests | ✅ 30+ suites, CI on Chromium **and mobile WebKit** (documented; 5 suites re-run here) | ✅ 57 assertions incl. 18 hard identification cases (verified) |
| Firebase Auth + Firestore sync | ✅ email/password, revision conflict resolution, owner scoping | ❌ local only (by design: no production data touched) |
| Offline persistence | ✅ IndexedDB + service worker + offline edit queue | ⚠️ `localStorage`, no queue |
| Multi-photo / photo gallery per bottle | ✅ up to 3 photos preserved across sync and backups (documented) | ❌ |
| Backup / restore / Excel round-trip | ✅ backup export, XLSX import/export | ❌ |
| Guest showcase (read-only share) | ✅ signed guest links, QR codes | ❌ |
| On-device OCR | ✅ Tesseract worker, shipped assets, 30 s budget | ✅ same worker, runtime and model, imported rather than rebuilt (verified: 1.99 s, exact text) |
| Neural label reader | ✅ PaddleOCR PP-OCRv3/v4 via ONNX, own worker, no network | ❌ |
| Hosted vision (Cloudflare Workers AI / Gemma) | ⚠️ gated studies; consent + quota gates, no paid route enabled | ❌ |
| Barcode scanning | ✅ ZXing, UPC-A/EAN-13 checksums, cross-catalog study (documented) | ❌ |
| Field extraction (proof/ABV/age/size/batch/release) | ✅ `label-facts.js`, ambiguity-aware | ✅ **imports `label-facts.js` verbatim** + rick/floor/warehouse/barrel/DSP/edition flags |
| Catalogue matching | ⚠️ `suggestions()`: bag-of-words, brand+edition+barcode, top 5 | ✅ IDF-weighted inverted index, OCR skeleton, joined-word splitting, numeric agreement, position signal |
| Explainable candidate scoring | ⚠️ integer score, no per-field reasons | ✅ 0–1 score, band, matched/missing words, numeric conflicts |
| Sibling-release discrimination | ❌ expression lives in `style`, which the scorer barely weights | ✅ 18/18 hard cases |
| Valuation with provenance | ⚠️ price kinds + adapter interface, no live feed | ✅ range, confidence, reasons, recency-weighted comps, user comps take precedence |
| Portfolio analytics | ⚠️ projection module | ✅ value, concentration, gain, per-bottle contribution |
| Rapid intake (paste a list) | ❌ | ✅ receipt/list paste with price, size, quantity parsing |
| Duplicate detection / merge | ⚠️ `merge.js` for sync conflicts | ✅ merge prompt on intake |
| Runs off its production origin | ❌ **origin-locked** (see §4) | ✅ any static host |
| Runs inside an iframe | ❌ `pages` build rejects `window.top !== window.self` | ✅ |

---

## 3. Difficult identification: measured head to head

`next/tests/hardcases.test.mjs` runs the same label text through both engines on
the same catalogue. Expectations encode one rule: **never confidently name the
wrong sibling.** Abstaining is allowed.

```
case                       mine  2.1   top answer (mine)
-----------------------------------------------------------------------------
weller-full-proof          PASS  FAIL  W.L. Weller · Full Proof
weller-antique-107         PASS  FAIL  W.L. Weller · Antique 107
eagle-rare-10              PASS  FAIL  Eagle Rare · Kentucky Straight Bourbon
eagle-double-eagle         PASS  FAIL  Eagle Rare · Double Eagle Very Rare
1792-bib                   PASS  FAIL  1792 · Bottled-in-Bond
1792-small-batch           PASS  FAIL  1792 · Small Batch
makers-46                  PASS  FAIL  Maker's Mark · 46
makers-cask-strength       PASS  FAIL  Maker's Mark · Cask Strength
bookers-batch              PASS  PASS  Booker's · Charlie's Batch
russells-10                PASS  FAIL  Russell's Reserve · 10 Year
knob-creek-12              PASS  FAIL  Knob Creek · 12 Year
old-forester-1920          PASS  FAIL  Old Forester · 1920 Prohibition Style
mckenna-bib                PASS  FAIL  Henry McKenna · Bottled-in-Bond
lagavulin-16               PASS  FAIL  Lagavulin · Heavily Peated
ardbeg-uigeadail           PASS  FAIL  Ardbeg · Uigeadail
pappy-15                   PASS  FAIL  Pappy Van Winkle's Family Reserve · 15 Year
weller-joined-ocr          PASS  FAIL  W.L. Weller · Full Proof
jim-beam-joined            PASS  FAIL  Jim Beam · Devil's Cut

prototype 18/18 · shipped 2.1 1/18
```

**Read this honestly.** The shipped scorer is a name/barcode lookup, not a
label-text matcher: it gives a catalogue `name` match 4 points and any other
field 2, and this catalogue has **no `name` field at all** (rows carry `brand`,
`edition`, `style`, `proof`, `age`, `category`, `distillery`). Every match
therefore scores 2 per shared word, and generic words ("proof", "750", "ml")
dominate. `RECOGNITION.md` already records this class of failure ("some catalog
brands include the full title, so brand scoring can fail even when the expression
ID matches"). So 1/18 measures *label-text ranking on this catalogue*, which is
exactly the job the camera path needs — it is not a claim that the shipped app
cannot identify bottles, and it does not exercise its barcode or hosted-vision
paths, which were not run here.

The prototype wins these cases for four concrete reasons, all in
`next/engine/recognize.js`:

1. **Expression weight.** The catalogue keeps the expression in `style`
   ("Full Proof", "Antique 107", "1920 Prohibition Style"). The index weights the
   expression tail at 3 and scores *all* label words, not only non-generic ones —
   which is what separates Maker's Mark Cask Strength from plain Maker's Mark,
   where every word of the expression is a generic spirits term.
2. **Joined-word splitting.** `WELLERFULLPROOF` is segmented into the cheapest run
   of 2–4 real catalogue tokens (`WELLER|FULL|PROOF`). `RECOGNITION.md` lists
   joined words as an open problem.
3. **OCR skeleton.** O/0, I/1/L, S/5, B/8, Z/2 collapse on both sides, so `PR0OF`,
   `ANT1QUE` and `WEL1ER` still match.
4. **Numeric agreement + position.** Proof/ABV/age/category agreement is scored,
   and a brand that appears in the top third of the label beats a distillery
   credit at the bottom — the difference between "WELLER … BUFFALO TRACE
   DISTILLERY" and a Buffalo Trace bottle.

Six damaged-label cases also pass: stacked age lines read bottom-first, `PR0OF`,
a caption above its value, two conflicting proofs (withheld, never averaged), a
release year that is not the founding year, and a batch code.

---

## 4. What the existing version does better

These are not small things, and the prototype does not replace them:

- **A real account and sync model.** Revision-checked writes, per-field conflict
  review, owner scoping, legacy 1.3 recovery, and a 31 MB validated payload. The
  prototype has a `localStorage` stub and no conflict story.
- **Offline as a first-class state.** Service worker, offline edit queue, and a
  documented "trusted device" concept. The prototype loses nothing but also
  protects nothing.
- **Multi-photo records.** Up to three photos per bottle, preserved across sync
  and backups — the feature that makes a collection feel like a collection.
- **Backup and Excel round-trip.** A collector can leave with their data.
- **Guest showcase with QR.** Genuinely differentiating product surface.
- **Neural OCR.** PaddleOCR on ONNX with orientation recovery: their inverted-label
  replay went from 0/13 to 5/13 expression hits and 0 to 13/13 brand hits
  (`RECOGNITION.md`). The prototype has no neural reader.
- **Barcode identification.** ZXing decode plus a four-catalogue coverage study
  (90% of 40 codes, `COVERAGE.md`). The prototype cannot scan a barcode.
- **Engineering discipline.** 30+ suites, Chromium *and* mobile WebKit CI, a
  measurement recorded for every commit, and honest docs that state what did not
  work. This is better than most commercial codebases.
- **Field extraction.** `label-facts.js` handles stacked age lines, caption/value
  splits, O/0 in "proof", ABV↔proof cross-checks and batch heuristics, and
  *withholds* ambiguous readings. The prototype now imports it rather than
  competing with it.

### The origin lock is the most consequential finding

`v2/firebase-gift.js:43` refuses to start unless the origin is exactly
`https://thecovertsocial.github.io` (paths `/`, `/index.html`, `/guest.html`,
and **`window.top === window.self`**). The regular build requires HTTPS on its
Firebase domains. Measured consequence: the rebuilt 2.1 app served from this
sandbox renders "Vault unavailable — Open https://thecovertsocial.github.io/ in a
browser window and try again." instead of the app.

So today the most advanced build can only be exercised on its production origin,
and the `pages` variant cannot be embedded in any iframe at all. That is why the
preview in this environment can only show the prototype: there is no staging
target to point at the real app, and a mistake in 2.1 can only be found after it
is live. A `build:staging` target already exists in `v2/package.json`; it needs a
second Firebase project and a widened-origin guard, not new code.

---

## 5. What the prototype does better

- **Ranking that survives real labels** — 18/18 on sibling-release, OCR-damage and
  joined-word cases, with per-candidate reasons instead of a bare score.
- **Valuation a collector can argue with** — a range, a confidence, the comps
  behind it, recency weighting, and user comps outranking any built-in tier. The
  shipped app has an adapter interface and no feed.
- **Intake speed** — paste a receipt, get records with price, size and quantity;
  duplicates are caught before they land.
- **Portfolio view** — what the shelf is worth, what is concentrated, what moved.
- **It runs anywhere.** No origin lock, no iframe lock, no account, no network.
  That is what makes it reviewable at all.
- **No build step, no dependencies** for the UI: 15 small modules, readable in one
  sitting, which is why the whole thing could be audited and tested in a session.

---

## 6. How to combine them

Ordered by value per unit of risk. None of this was merged or deployed.

1. **Port the matcher into `v2/`.** `next/engine/recognize.js` + `text.js` are pure
   modules with no DOM dependency; `v2/catalog.js` already exports `normalize` and
   `attrs`. Replace the body of `suggestions()` with the index-based ranker,
   keeping its signature and its barcode short-circuit. The 18 hard cases become
   the regression suite.
2. **Keep `label-facts.js` as the only field extractor.** The prototype already
   does this; the reverse port is unnecessary.
3. **Adopt the valuation layer** behind the existing `quotes()` adapter so price
   kinds and provenance stay authoritative.
4. **Add a staging target.** A second Firebase project, `build:staging`, and an
   origin guard that accepts it. Without this, 2.1 cannot be tested before release.
5. **Lift the iframe restriction for a read-only preview mode** — or accept that
   the app can never be previewed in an embedded panel and use a staging URL.
6. **Take the intake and portfolio views into `v2/mobile-ui.js`**, which already
   owns the iPhone shell.

The prototype should not be shipped as the product: it has no account, no sync,
no photos, no backups and no barcode path. Its value is the ranking engine, the
valuation model, the intake flow and the measurement harness.

---

## 7. Bottle data and valuation sources

**What is legitimate and cheap (already proven by the team):**

| Source | Licence / basis | What it gives | Limits |
| --- | --- | --- | --- |
| Michigan price book (`MLCCPriceListLookupWebapp`) | public state listing | name, size, class, proof, **dated shelf price**, UPC | one state, one date; 194-char fixed layout |
| Virginia ABC archive | public archive (2015) | 33/40 codes matched, historic retail | 2015 prices, not current |
| Ontario LCBO archive | public snapshot | brand, ABV, size, images, CAD | CAD only; no conversion |
| Open Food Facts | ODbL database, CC BY-SA photos | product identity, barcode | sparse on allocated bourbon; photos need attribution |
| The bundled catalogue | CC BY 4.0, 12,473 rows | identity, proof, age, edition | **no prices at all** |

**What is not available for free, and must not be invented:**

- No validated current US retail, MSRP, resale or auction feed was found. The
  team's own study found **zero** validated current prices in its sample
  (`COVERAGE.md`), and drafted permission requests to Bourboneur and WhiskyFindr
  that are still unsent (`MARKET-SOURCES.md`).
- Therefore every valuation in this prototype is labelled illustrative, and the
  only price a collector should trust is one they entered or a dated shelf price
  from a state book.

**The honest product decision:** show provenance and ranges, never a single
confident number; let a user comp outrank every built-in tier; and treat a
licensed comp feed as the unlock for real secondary-market values, not as
something to fake in the meantime.

---

## 8. Still incomplete

| Item | State |
| --- | --- |
| Real-camera accuracy on a physical iPhone | **Not measured.** The OCR pipeline was verified on a synthetic label in a desktop browser; the verification browser has no camera device, so the camera gesture itself is unverified. |
| Photo accuracy vs the shipped neural reader | Not compared. Needs the same photo set run through both, on hardware. |
| Hosted vision (Cloudflare/Gemma) | Not exercised — no credentials, and no paid route is enabled by design. |
| Firebase sync / rules | Not exercised. The prototype has no account and no Firestore access. |
| Prototype valuation numbers | Illustrative by construction; no licensed feed. |
| Recovered source as a running preview | The 2.1 build is origin-locked, so it cannot be previewed here. `v2/public/` is also gitignored build output — it exists in this sandbox only. |
| Porting the matcher into `v2/` | Not done. `v2/` is a verbatim copy of the branch; changing it would create a second divergent tree before the team decides where the real work belongs. |
