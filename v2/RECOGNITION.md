# Covert Social 2.1 development record

**Earlier checkpoint.** See [new real-photo results](REAL-PHOTOS.md) and [market evidence](MARKET-SOURCES.md) for the current scanner, tests and restrictions.

[Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1) · 26–27 December 2026 · `covert-social-v2.1`

The branch starts at `84e10a6` on the 2.0 source line. Before the first change, all 29 generated Pages files matched deployed `7d34feb` byte for byte. The release tag `v1.3-recovery` still points to `70461f1`. The work here is isolated. No deployment, customer login, production data read, rule publication, billing change or durable credential was needed.

## What changed

- **Add bottle.** Camera and photo library try local barcode decoding, then local English Tesseract LSTM OCR. When a code is unknown the label can still help. The device worker searches the same 12,473 entries as typed names. It ranks candidates using distinctive brand and expression terms, rarity of those terms in the index, age, strength and edition. It checks size when provided by a label or known GTIN. Global Spirits Inventory has no reliable package-size column. An apparent volume cannot establish a SKU.
- **Confirm a photo.** Compare up to three suggestions with the bottle. Correct the transcription under **Review label text**, or accept only the printed specifications. Every OCR suggestion requires a manual choice. A code alone can fill an exact checked reference subject to review before save. A photo uploaded to the editor becomes part of the private bottle if saved. Recognition sends no image to a model provider. Only a separate barcode lookup contacts a public service.
- **Name only.** Supported expressions fill empty fields. Medium-confidence family matches fill only brand and category. Confirm ambiguous expressions, check the source and edit details before saving. Leave release, strength and size blank when unsupported. For dated releases such as Eagle Rare 17 Year, **Enter release year** opens and focuses the year field. The year narrows the choices. The collector still chooses the edition. A different stated age is filtered from the short reference list. Explicitly cleared specification fields are protected. A source already entered by the collector takes priority. On the original 36 reference names, 17 filled corroborated specifications, 18 additional names filled family fields only, and one remained for review. These are known references, outside the holdout.
- **Pricing.** The editor displays dated US retail listings and MSRP for exact, compatible names. Follow a source link to check the evidence. No listing changes valuation, purchase cost or history. The unverified annual releases remain review-only. The explicit **Check Open Prices** action sends the barcode to look up observed USD prices. Receipt reports are separate from shelf tags. A saved estimate remains the collector's own. Numeric zero is not substituted for a missing market price.
- **Reliability.** A reconnect with the editor open now retries the usual conflict-checked save when online. Pending edits still reconcile first. The mobile dialog allows space for the sticky footer. Local counters in Settings record only UI, catalog, image and OCR error counts for the current tab. No exception text, private record or tracking identifier is sent.

## Frozen evaluation

[Sample](docs/recognition-sample.json) committed at `0a5a68e` before the new matcher. Only public factual test identifiers and attributes are used. The fixture never enters the shipped catalog. It is an evaluation of unseen inputs against an existing catalog, not a random estimate of all spirits. Similar expressions, other sizes and the same brands can occur in earlier studies. The evaluation uses 25 conservatively assigned expression IDs in the pinned catalog, without a second independent review. Seventeen products lacked a sufficiently clear comparison record, including ambiguous releases. A missing judgment never earns a hit. Top three means the expected expression appeared in the first three, without implying an exact batch or barcode. Changes after this freeze used fixture feedback. The independent check below uses a different metric. A fresh expression-level set and a second reviewer are needed before widening automatic approval.

Selection used ascending SHA-256 of `covert-21:` plus the source ID within each group. Exclude previously studied exact normalized names and, when available, codes from the Michigan and Ontario studies. From [BarrelDex](https://barreldex.com/data/) take 12 non-allocated and 12 allocated names with proof and no truncation flag. Allocation is a scarcity proxy, not evidence of market value or popularity. From the [Ontario snapshot](https://github.com/chowe123/LCBO-Data/blob/15af8ca3db1b9731e7b147a488ed5d467f8b512d/lcbo_all_products.csv) take six 375 mL, six 750 mL and six 1 L bottles. Require a brand, checksum-valid UPC/EAN, 35–65% ABV and vodka, whisky, gin, tequila, rum or brandy classification. Retain the last occurrence per padded code. Ontario product images and retailer descriptions are excluded.

| Sample | Names 2.0 | Names 2.1 | Rendered labels 2.0 | Rendered labels 2.1 |
| --- | ---: | ---: | ---: | ---: |
| Non-allocated, 12 | 5 | 9 | 0 | 9 |
| Allocated, 12 | 4 | 4 | 1 | 4 |
| Ontario, 18 | 9 | 10 | 1 | 10 |
| All 42 | 18 (42.9%) | 23 (54.8%) | 2 (4.8%) | 23 (54.8%) |

The 2.0 typed baseline uses the original matcher. The 2.0 photo baseline uses its small reference suggestion path with no private or imported rows, mapping the reviewed compatible expressions to inventory IDs. Each comparison uses the same OCR output. On the 42 names only one received automatic completion. Its expression agreed with the assigned ID. Zero observed incorrect auto-matches in a single automatic decision provides very little evidence about error rates. All 42 photos stayed behind confirmation. Of the 42 generated photos, 23 put the expected expression first, 15 returned no ranked result and four offered unverified alternatives. ABV and volume were read correctly in 42/42 each from supplied printed values. This does not measure the correctness of every distillery, mash bill or attribution in a third-party index.

The controlled inputs were JPEGs rendered from source names, ABV and volume. Clear labels gave 10/14 hits, dim labels 7/14 and smaller tilted labels 6/14. Conditions used different products, so the difference cannot isolate a lighting effect. On headless Chromium with a 375 × 812 touch viewport, median / p95 OCR plus ranking measured 1,007 / 1,778 ms versus 1,004 / 1,772 ms for the small reference path. The shared timing includes OCR and the baseline search before worker ranking. The catalog worker took 729 ms to start separately. Times exclude camera autofocus, barcode decoding, user review and network requests. A phone-sized viewport runs on the Cloud CPU. No 2.1 physical iPhone timing is claimed.

### Independent typed-name check

After developing the ranker we compared 120 further Ontario products using only their names as input. Here the measure is a normalized brand match in the first three, also requiring the printed age if stated. It cannot verify the full expression. It is a separate check from the 42-item study.

| Ontario products | 2.0 hits | 2.1 hits | 2.1 no suggestion | Automatic fills |
| --- | ---: | ---: | ---: | ---: |
| Age in title, 60 | 38 | 37 | 15 | 12 |
| No age in title, 60 | 20 | 20 | 32 | 1 |
| Overall, 120 | 58 | 57 | 47 | 13 |

This check found no overall improvement. The new matcher withheld some dated releases when the title omitted a year. Of 13 automatic fills, 12 matched the normalized brand. All 12 ages supplied matched their titles. SKU 409490 failed the strict brand comparison. The source brand is “Singleton” and the returned brand is “The Singleton of Dufftown”, consistent with the longer product title. We kept the mismatch in the results. No automatic result in this set filled strength, edition or volume. These observations do not establish release accuracy.

<details>
<summary>Test identifiers and selection method</summary>

Use the same Ontario CSV linked above, SHA-256 `0d97430311a7d745076790e2884c2a767a3da67947c0d4ae567916c0e7684e17`. Retain spirits bottles with brand, 30–65% ABV and a checksum-valid UPC/EAN. Exclude prior sample codes and normalized names. Keep the last row for each padded code. Detect ages with `\b(\d{1,2})[ -]*(?:years?|yo|yrs?)\b` ignoring case. Within each group take the lowest 60 SHA-256 values of `cs21-independent:` plus SKU. Some distinct SKUs have the same title. Normalize brands using NFKD and lowercase, stripping a leading “the ” and all characters outside ASCII letters and digits. Compare the first three from `createMatcher` and `createRecognizer` on the pinned inventory. The following SKUs fix the exact sample without copying descriptions or imagery.

With age

```
464636 387316 41992 42212 35067 352104 906305 252312 249680 25559
41994 26752 19822 5090 387209 18808 435883 441048 13055 619320
10177 46172 37132 337667 400069 19578 29700 34673 34641 23082
24970 10737 624940 409490 46727 42052 602029 492520 38700 30654
400077 46173 35068 207647 400671 333070 364349 23075 42932 14354
35893 24781 39988 439075 35988 36403 39893 582205 324863 31428
```

Without age

```
36272 24690 561068 242107 13723 11292 24758 493015 47628 217067
41989 45898 55145 44161 16081 217950 363986 34756 22768 23819
26808 10763 35961 476911 26408 14318 576355 30721 38930 15806
503060 600551 34688 34588 42038 227678 210252 298729 522821 369819
11494 27650 225698 492454 19035 21714 38556 211334 14401 47400
369793 19517 45585 33268 30633 631853 27678 39939 49018 44141
```

</details>

### Real photo pilot

Separately, 19 matching-path front images from the original study and four from the Ontario GTINs were fetched from Open Food Facts for local evaluation. Each image went directly through the in-browser OCR pipeline without its GTIN or metadata. No image was committed or uploaded to a remote model. The audit compared the expected brand with the first three suggestions, ignoring punctuation and case. It did not count a brand as a confirmed release. Public product assignments can themselves be wrong.

| Contributor images | 2.0 brand present | Initial 2.1 | After fragment review |
| --- | ---: | ---: | ---: |
| Original reference codes, 19 | 4 | 1 | 3 |
| New Ontario codes, 4 | 0 | 1 | 1 |
| Total, 23 | 4 | 2 | 4 |

Only four final images produced any candidate. Nineteen produced none. The original matcher sometimes matched a short substring by chance. The final fallback requires at least two distinctive words, one exact, and returns a single checked family for review with no inferred SKU or strength. We developed that fallback after inspecting failures in this pilot. A separate trial enlarging the four new images and using sparse text segmentation did not produce trustworthy expression identification. That slower path was discarded. Even the photo with a matching brand could show another expression or market strength. Do not treat these photos as validation of exact releases. For now favor scanning the barcode or photographing a straight, well-lit close-up of the name and expression. The outstanding research priority is an independent set of consented, full-resolution iPhone photos across lighting, angle and counterexamples.

## Source checks and cost

- [Global Spirits Inventory](https://github.com/the-remade-agency/global-spirits-inventory) by E. Pace, The Remade Agency, CC BY 4.0. The live manifest and download checksum still match the pin. The existing import reduced 12,889 source rows to 12,473 catalog records. See [ingestion and rights](INTELLIGENCE.md).
- The 18 new Ontario GTINs produced six raw matches on [Open Food Facts](https://world.openfoodfacts.org/), five parsable entries, three reported brands and four valid image files. All five lacked an explicit volume and usable ABV. One tequila entry was just a category, and the returned Tanqueray record had a misspelled name. [Open Prices](https://prices.openfoodfacts.org/) returned no eligible USD observations for these 18 codes. Product and price databases are ODbL. Open Food Facts contributors retain photo attribution under CC BY-SA 3.0. Respect label rights and credit changes. No contributor images are committed.
- Adapted from [BarrelDex](https://barreldex.com/data/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with original state and producer credits. Its [JSON download](https://barreldex.com/data/bottles.json) still matches the reviewed digest `efd741cf0b0d965b2e6340fb7a76f7e404106c546ae78d8514738b6c2a7c6d91`. The 212 retained listings include 208 NC and 128 VA state price references, 14 official MSRP references and four press-reported MSRPs. Latest retrieval date in the index is 22 November 2026. All 24 BarrelDex sample names have compatible entries by construction. This is not independent price verification.
- The [DramValue dataset](https://huggingface.co/datasets/datamatters24/dramvalue-whisky-prices/tree/838e007d096e720eb797a4792172cfbd4d462c34) lists CC0. Its individual prices file still redirects to the blocked host `us.aws.cdn.hf.co`. That exact additional HTTPS host would enable sampling. It would not establish lot completion, identity, currency, fee treatment or redistribution rights. No verified individual secondary sale or auction transaction is imported. No paid source is proposed.
- Tesseract and the ranker run offline with no API charge. The [SmolVLM 256M model card](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/tree/d039ab0d4b9311b617e8ffec1d06c8464364aeb3) reports Apache 2.0 and OCRBench 52.6. This is not a bottle test. No extra weights were bundled. [Workers AI pricing](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/workers-ai/platform/pricing.mdx) lists 10,000 neurons per account per day for Workers Free, requiring a plan upgrade above that. Paid overage is $0.011 per 1,000 neurons. No account or hosted model was enabled. Any remote photo processing would require separate informed consent and a server-side privacy and quota boundary.

## Background service and security

The collector app on this branch performs foreground enrichment only. The separate [worker](intelligence/firestore-worker.js) and [emulator client](firebase-demo.js) exercise durable signed-out processing in isolation. Requests carry name and barcode only to the lookup function. The worker waits for asynchronous responses, bounds attempts and retries, and checks the job identity and attempt in a transaction. A losing concurrent update may be treated as superseded only after a permitted read verifies that the same job advanced. Revocation or an unchanged job still fails closed. Only the owner client can merge the result. The client rejects changed phases, duplicate candidates, inconsistent strength, malformed attribution and unsupported sale claims.

See [worker operations](FIREBASE.md) for an always-on Node 24 service, scoped short grants and approximate quotas. The 120-second polling interval permits at most 720 base polls daily per uninterrupted process, with up to ten jobs per poll plus reads and writes. A static Pages site cannot keep this service running. No permanent host, service identity or billing was enabled. The legacy guest, membership and tombstone policy review in [PAGES-RELEASE.md](PAGES-RELEASE.md) remains applicable. Staging rules and emulator policies are separate from production. Any future grant, policy migration and rollback must be independently reviewed before deployment. Any proposed fix goes through an isolated branch, automated tests and human release approval.

## Regression results

Both jobs in [GitHub Actions run 52067704477](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52067704477) passed on [399fd2d](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/399fd2d2cb355efbff34647366152ec600f9b72a). The checks include dependency audit, browser workflows, exports, backup, offline recovery, simulated camera, accessibility, gallery, the official Auth and Firestore emulators, shared and guest access, revocation, signed-out jobs, the original V1 client, service worker upgrade and rollback. The new 375 × 812 browser test uses a generated label for both file inputs, blocks external requests and checks saved data after reconnect, the photo prompt, corrected OCR and the release-year choice. Local testing used the Auth emulator and Hidane for the gift client. Security enforcement results come from the official emulator job on GitHub.

The local barcode regression decoded 40/40 generated UPC images. The 36 checked codes matched and the four unknowns used the manual path. These were generated codes, so they cannot measure camera focus or lighting. No physical 2.1 phone test was performed.

## Reproduction

Use Node 24 and the existing lockfile from `v2`. Run `npm ci`, `npm run build`, `npm run test:all`, `npm run test:recognition`, `npm run study:recognition`, `npm run test:pages` and `npm run test:staging`. The study builds only the loopback gift client. The branch workflow also runs Google's official emulator suite and `sh gift-check.sh`. The optional public network audits are `node intelligence/catalog-check.js` and `node live-audit.js --recognition`. The latter spaces requests and stops on rate limiting. Use synthetic inventory only. No test command publishes.

On a physical iPhone, check both Safari and the installed app on an isolated HTTPS test origin. Verify camera permission, a curved or reflective label, small type, rotated photo, an ambiguous release, an offline edit and reconnect while the editor stays open. Keep real customer data outside staging.
