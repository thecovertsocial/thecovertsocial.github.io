# Covert · Collector prototype

An isolated, dependency-free prototype of the next Covert Social experience:
premium iPhone-first UI, a real recognition engine, explainable valuations and
fast intake.

It shares **nothing** with `app.js` except the app's own `catalog.bin` and
fonts. It keeps its demo collection under its own localStorage key
(`covert-next:v1`), so the shipped app's data is never read or written.

- Audit and roadmap: [`AUDIT.md`](./AUDIT.md)
- Shipped app: `/index.html` (in the sandbox preview the root serves this
  prototype; the shipped app is linked from the More tab)

## Run it

Nothing to install or build — it is plain ES modules.

```sh
# serve the repository root over HTTP and open /next/
python3 -m http.server 8080      # then http://localhost:8080/next/

# engine tests (no network, real catalogue)
cd next && node --test tests/*.test.mjs
```

In the Base44 sandbox it is already served at the preview root.

## Screens

| Tab | What it does |
| --- | --- |
| **Shelf** | Local-first collection with value range, cost basis, confidence, typo-tolerant search, category filters. Tap a bottle for its sheet. |
| **Add** | Paste or sample label text → parsed facts, warnings, ranked catalogue candidates with per-field review → one-tap save. Plus "add a lot": paste a receipt, review drafts, save them all at once. |
| **Value** | Portfolio value range, unrealised gain, confidence mix, concentration risk, needs-attention list, duplicate consolidation, CSV insurance schedule. |
| **More** | Theme, backup export, demo reset, and measured performance for this session. |

## Structure

```
next/
  index.html            shell + strict CSP (no inline script or style)
  app.css               design tokens, iPhone-first layout, sheets, tabs
  app.js                router, tab bar, sheet host, store wiring
  lib/dom.js            tiny h() builder — user data only via textContent
  lib/store.js          local-first collection store (own storage key)
  lib/catalog.js        lazy loader: catalog.bin → DecompressionStream → index
  engine/text.js        normalisation, tokenising, OCR skeleton, trigrams
  engine/recognize.js   label parsing, inverted index, scoring, field merge
  engine/valuation.js   comps → tier → cost basis, ranges + confidence + reasons
  engine/intake.js      receipt parsing, duplicates, fuzzy search
  data/demo.js          21 realistic bottles + sample label texts
  data/market.js        illustrative curated tiers (replace with a real feed)
  tests/                30 node tests against the real 12,473-row catalogue
```

## Design decisions worth knowing

**Recognition is explainable.** Every candidate carries a score, a confidence
band, the tokens it matched, the distinctive words it could not find on the
label, and any numeric disagreement ("proof 114 vs 90"). The UI shows that
instead of a bare "confidence: high".

**OCR noise is handled by class, not by guessing.** Characters OCR confuses are
collapsed to one class on both sides of the comparison, so `PRO0F` matches
`PROOF` without a repair table that would turn `ANT1QUE` into `ANTLQUE`.

**Brands beat distillery credits.** A label reads "WELLER … BUFFALO TRACE
DISTILLERY"; the same words appear in two catalogue brands. The scorer weights
brand tokens highest, ignores initials (`W.L`, `E.H`), and gives a bonus when the
brand appears in the top third of the label — which is where brands live.

**Valuations never invent a number.** Priority is: your own comps
(recency-weighted median, half-life ~7 months) → a curated tier → your cost
basis → "not valued". Each result carries a range, a confidence band, a date and
a reason list. With no evidence the bottle says so.

**Local-first, by construction.** The collection opens with no account and no
network. The store is a small interface, so an IndexedDB or sync adapter can be
dropped in behind it.

## What is mocked or missing

- **Demo data.** 21 bottles, seeded on first run, resettable from More.
- **Market tiers are illustrative**, not a market feed — `data/market.js` says so
  and the UI repeats it. Replace with a licensed feed or your own comps.
- **Camera OCR is not wired.** The OCR runtime (Tesseract core + worker) lives
  inside the shipped app's minified bundle, so this prototype recognises label
  *text* and documents the adapter seam; it does not pretend to read photos.
  `engine/recognize.js` is the part that matters and is fully tested.
- **No cloud sync.** Single device, localStorage, by design for a safe preview.

## Integrating later

1. Lift `engine/` and `lib/dom.js` into the recovered source tree — they have no
   DOM or framework dependencies.
2. Keep the shipped app's CSP and replace `innerHTML` templates with the `h()`
   builder as screens are touched.
3. Feed the recognition engine the text the existing Tesseract worker already
   produces; the engine needs only a string.
4. Point `matchTier` at a real valuation source before showing money to users.
