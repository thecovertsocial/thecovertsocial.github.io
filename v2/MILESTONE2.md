# Covert Intelligence · Milestone 2

Development build based on `21c1d57`. Measurements on 24 December 2026 UTC. Use synthetic records only. [Release gates and rollback](MIGRATION.md) and [the original catalog study](COVERAGE.md) cover separate questions.

## Try the preview

- Sign up, add **Redbreast 12** by name alone, sign out and close the tab. Sign in again after a few seconds. Look for Midleton Distillery and the source under Bottle research. **Four Roses** needs a decision. **Oban 14 Year Old Single Malt Scotch Whisky** demonstrates a medium confidence label match.
- **1792 Small Batch** shows dated state listings under Bottle research. For a live check, enter **Jack Daniel's Old No. 7** and UPC `082184090466`. Once local research finishes, choose **Check public sources**, then refresh the research list. Confirm an image only if it matches. Edit the bottle to rotate a sideways image. Price tags are references. This does not change your estimate.
- For local Qwen3, ask “I am new to tasting Scotch. How should I approach the aroma?” then “What if it is too intense?” Check the **Local Qwen3** label. Close the dialog to start a fresh conversation. Compare proof or ask about costs to use the saved-data answers instead.

## Previously unseen names

Frozen test fixture in [docs/holdout.json](docs/holdout.json). Source is the [pinned Ontario snapshot](https://github.com/chowe123/LCBO-Data/blob/15af8ca3db1b9731e7b147a488ed5d467f8b512d/lcbo_all_products.csv). Retain 750 mL Spirits|Whisky rows with brand, positive ABV and checksum-valid GTIN. Exclude the original 40 GTINs. Keep the last row per 14-digit padded code. Order 561 eligible rows by SHA-256 of `covert-m2:` plus SKU. Take 20 with ages written as year, years, yr, yrs or yo, and 20 without. Exclude SKU 1099 because the expression appeared in the original study with another code. The 85 development rows were separate. Only the name went into the matcher. This measures new test inputs, not spirits unknown to the underlying catalog. No test UPCs or names are loaded into the app from the fixture.

| Name-only outcome | Previous branch | M2 |
|---|---:|---:|
| Automatic | 0/39 | 5/39 (12.8%) |
| Candidates for owner review | 23/39 | 16/39 (41.0%) |
| Manual | 16/39 | 18/39 (46.2%) |

The five checked expressions were Glenkinchie 12, Pappy Van Winkle's Family Reserve 15, Loch Lomond 12, The Deveron 12 and Oban 14. Each agreed with the brand line and age in the held-out label. This is a small age-enriched sample. A review suggestion is not an identification. These single-source matches can fill brand, category, type, age and a non-blend distillery. Proof, ABV, composition, size, year, release, prices and GTIN stay blank. Generic names, multiple plausible variants, conflicts and unknown barcodes require review or manual entry. The older sample still gives 17 automatic, 18 review and one manual from its 36 curated expressions.

## Live provider audit

Both APIs returned a final response for every code. The 79 cases had 28 Open Food Facts hits and 51 misses. Three hits were rejected for multiple brands, a conflicting volume and no usable label. Another two holdout hits described 700 mL bottles, not the 750 mL study products. They were excluded from compatible totals, including one image and one inconsistent strength. Only six of the remaining 23 candidates explicitly reported 750 mL. The others lack a size. Brand, expression, market and edition still require verification even when a barcode matches.

| Barcode outcome | Original 40 | Unseen 39 | Total 79 |
|---|---:|---:|---:|
| Raw product hits | 23 | 5 | 28 (35.4%) |
| Usable candidates with no known size conflict | 20 | 3 | 23 (29.1%) |
| Matching-path image file, checked for readability | 19 | 2 | 21 (26.6%) |
| Explicit matching volume | 5 | 1 | 6 |
| Brand supplied | 14 | 1 | 15 |
| Category derived from listing | 15 | 2 | 17 |
| Usable ABV | 3 | 0 | 3 |
| At least one returned USD price | 13 | 0 | 13 |
| Eligible USD tag | 2 | 0 | 2 (2.5%) |

Among 23 compatible candidates all had a label, often generic. Eight lacked a brand, six a category, 17 a size, 20 an acceptable strength and two a usable front image. This adapter does not establish distillery, mash bill, age or release. The holdout candidates were King George V, Howler Head and Peanut Butter Whiskey. Only King George V supplied the matching volume. The other two have photos but incomplete labeling. These results do not justify automatic barcode-only approval. The exact-code parser alone accepted 25 candidates and 22 front files before checking the two 700 mL mismatches against the study size. A known different size blocks the worker suggestion. No matching size is assumed when missing.

The only qualifying Open Prices results were a $33.99 Bulleit 95 Rye label from 2026-11-11 and the $16.73 Jack Daniel's label from 2026-11-29. These are low-confidence, dated retail asks. Zero verified resale transactions, auction results or market valuations were obtained. There was no adequate series for a market trend.

- The live browser test used a disposable Node database and real server requests. It showed a reviewable Jack Daniel's image, a $16.73 USD tag dated 2026-11-29 and no estimate. Confirmation, rotation, attribution, and the empty estimate survived the save. This checks the server route. Browser-only cross-origin lookup is tested with fixtures. Production iPhone connectivity remains untested.
- [Open Food Facts](https://world.openfoodfacts.org/) product data and [Open Prices](https://prices.openfoodfacts.org/) are ODbL. Front images carry separate CC BY-SA 3.0 contributor attribution. Respect trademark and label rights. Confirm the product, retain credit and mark adaptations. No live photos or raw API dumps are distributed. Public requests require an opt-in lookup with a valid barcode. The app never sends account IDs, notes or owner images. Providers still receive normal connection information. A provider failure leaves independent results usable. Both failing triggers bounded retry.
- Product validation checks exact equivalent GTIN, contradicting sizes including volumes in label text, multiple brands, declared volume units and conflicts with checked strength. For example, Buffalo Trace returned 33.4172661870504 in an alcohol field despite the 45% reference. The app drops that value. Price filters exclude duplicate, future, malformed, discounted, non-USD and unsupported evidence. USD receipt reports are distinct from shelf tags. A price is never automatically a resale or fair-value observation.
- Reproduce with `node live-audit.js` and `node live-audit.js --holdout`. These are explicit network checks outside CI. The first catalog run stopped on HTTP 429. Only the unmeasured rows were resumed after a pause, with eight-second spacing. The CLI checks magic bytes. During this study image bytes were additionally checked using Pillow. Exact totals may change over time. The sample is too small to infer population accuracy.

## Reusable feeds and permissions

- Verified Global Spirits Inventory against its upstream published checksum and the installed 12,473-record index using `node intelligence/catalog-check.js`. Attribution, cleanup and regeneration are in [INTELLIGENCE.md](INTELLIGENCE.md).
- Adapted from [BarrelDex (barreldex.com)](https://barreldex.com/data/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the compiled download under its [data license](https://barreldex.com/legal/data-license/). Third-party state figures retain source credits and are not relicensed. Only the official [JSON download](https://barreldex.com/data/bottles.json) was ingested. Of 256 products, 212 retained dated references including 208 NC and 128 VA listings, 14 official and four press-reported MSRPs. Reject truncated names, ambiguous duplicates, unverified figures and weaker name-only state joins. Display only an exact normalized name with no conflicting size, proof, ABV, age or release information. Dates describe retrieval. Listings matched 14 original names and no holdout names. Check size and edition on the label. No site scraping, images or secondary values.
- [DramValue](https://huggingface.co/datasets/datamatters24/dramvalue-whisky-prices/tree/838e007d096e720eb797a4792172cfbd4d462c34), CC0 dataset card. The 2026-08-20 bottle snapshot has 30,324 rows. Deduplication, text limits and an explicit whiskey descriptor retained 10,489 spellings. Show up to three unverified name hints with the same numeric tokens. These hints do not fill records. Category errors and ambiguous currency made cached price statistics unsuitable. Aggregate auction-house data cannot verify individual bottles. The individual prices file redirected to a blocked host. Only `us.aws.cdn.hf.co` would be needed to investigate this redirect further. Nothing depends on it. Source types, currency, buyer fees, completed sales, duplicate lots and rights would still require verification.
- Rebuild pinned supplements using `node intelligence/prepare-feeds.js /private/bottles.json /private/dramvalue_bottles.csv`. Review changed data, terms, source attribution, dates, importer exclusions, compressed hashes and research revision on an isolated branch before accepting a refresh. Both catalogs are checked at startup. No auto-update from a mutable download.
- [UPCitemdb](https://www.upcitemdb.com/api/) advertises 100 free Explorer calls per day. No trial account or API calls were needed. No reusable image grant established. WhiskyHunter required access beyond the public page. The tested Iowa legacy dataset endpoint returned 404. No public auction feed, historical secondary-market verification or paid service is active.

## Free-only conversational inference

The verified option is CPU inference on an existing Linux x64 host, with no remote model API, tokens, billing, or automatic upgrade. There is no claim of a permanently free hosted account. The host must have sufficient resources and be running. The preview can sleep. No paid service was enabled. Alternatives and the separate classifier are covered in [INTELLIGENCE.md](INTELLIGENCE.md). A free allocation on a metered account does not enforce zero spending.

From v2 on Node 24 with the main lockfile installed, run the following to opt in on another host.

```sh
(cd llm && npm ci --ignore-scripts --omit=optional && node prepare.js)
node llm/test-live.js
npm run build
node llm/test-web.js
COVERT_MODEL=local-qwen node preview.js
```

The optional lockfile pins node-llama-cpp 3.22.5 and the prebuilt Linux CPU binary. The five Apache-2.0 TriPilot data packages carry license, notice and provenance for [Qwen3 0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) quantized by [Unsloth](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF). Preparation reassembles Q4_K_M locally, then checks the whole model SHA-256 before installation and loading. Allow about 1 GB of disk. The release archive excludes binaries, weights, node_modules and credentials. A missing model, busy slot, timeout, quota, unsupported claim or model failure leaves the deterministic Concierge available. A tokenizer metadata warning from llama.cpp occurred on load. Both real-generation and browser tests completed. A loaded-machine run hit fallback at 11 seconds. The bounded generation timeout was adjusted to 16 seconds, below the client's 20-second limit.

Only the private Node owner API supports the LLM. Tasting questions and follow-ups use the model, with a maximum of three relevant bottle names. Saved notes, prices, images and entire inventories are excluded. The model receives what the owner types. Two recent turns stay in process memory by session, conversation and revision for up to ten minutes, with sign-out clearing context. Limits are 60 calls per owner and 200 per database per UTC day, one inference at a time and 112 generated tokens. No tools, writes, shell, web or deployment access. Model answers are labeled suggestions and can be wrong. The app routes collection facts, comparisons, prices and navigation through deterministic code. Do not use a small model to verify bottle identity or valuation.

## Operation and QA

[Firestore worker operations](FIREBASE.md) describe the independent daemon. The static emulator demo has research and no chat server. The Node preview has integrated chat, local research, external lookups, separate accounts and its own SQLite queue. Neither is a connected production client.

Run `npm ci`, `npm run build`, `npm run test:all` and `npm audit --audit-level=high` in the source checkout. Run the optional model checks separately. Use `npm audit --omit=optional` inside llm. Browser tests need Chromium or CHROMIUM. CI runs deterministic regression and emulator checks, with no model, cloud billing or external price dependencies. The local test matrix included mobile and desktop browser flows, accessibility checks, offline OCR and sync, 40 synthetic barcode images, role and revocation behavior, exports, backup, conflicts and deletion, model isolation and fallback, malformed worker output, price separation and migration rehearsal. See the CI result for the exact commit before promoting a build.
