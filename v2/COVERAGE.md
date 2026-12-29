# Covert Social barcode study

**24 December 2026 update.** [Milestone 2](MILESTONE2.md) supersedes earlier network, model and Firebase research status below. It includes the live provider audit, previously unseen sample, signed-out worker test and local Qwen3. See [release and rollback gates](MIGRATION.md). No live migration or production deployment.

Measured 20 December 2026. This study used 40 familiar 750 mL bottlings, including 20 bourbons, six ryes, two Tennessee whiskeys, two Canadian whiskies, three Irish whiskeys and seven Scotches. It is a deliberately selected sample drawn from a historic Michigan listing. It is neither a sales ranking nor a population estimate.

**36 of 40 codes (90%) had a matching 750 mL product in at least one other published catalog.** The preview includes those 36 as a small offline reference. The 90% is a cross-catalog result on this specific sample. The scanner regression reuses this set and therefore cannot predict success on unseen bottles. Four single-source codes receive manual fallback by default. Other countries, sizes, batches and packaging can have different numbers.

## Method and findings

I retrieved public snapshots from the four linked repositories. I used the first GTIN field in the Michigan file, kept leading zeros, checked each digit checksum, matched equivalent UPC-A and EAN-13 by padding to 14 digits, checked 750 mL and inspected the returned names. A shorthand name can establish a product-family match alongside a code and size. It does not verify a batch, age statement or year. No matching by price, fuzzy name, category or state item number was counted.

| Source | Matches | What the result supports |
|---|---:|---|
| [Michigan listing](https://github.com/GurmanPlayz/MLCCPriceListLookupWebapp/blob/af60a0ae50e6c942fc1cb5cc7c833ff6d1c48916/webprbk.txt) | 40/40 by selection | File effective 2025-08-03. Name, size, class, proof and a historical shelf figure. The [layout reader](https://github.com/GurmanPlayz/MLCCPriceListLookupWebapp/blob/af60a0ae50e6c942fc1cb5cc7c833ff6d1c48916/index.html) distinguishes this figure from wholesale fields. |
| [Virginia ABC archive, VA](https://github.com/awunderground/Virginia-ABC-Data/blob/f86c74396469afce185eea284c32e18d6d3a5655/virginia-abc-pricelist.csv) | 33/40 (82.5%) | 2015 archive. Split the UPCs column by whitespace. All 33 have proof and a historic retail field. 30 have non-default image links. |
| [Ontario LCBO archive, ON](https://github.com/chowe123/LCBO-Data/blob/15af8ca3db1b9731e7b147a488ed5d467f8b512d/lcbo_all_products.csv) | 22/40 (55%) | July 2026 repository snapshot. Country, brand, alcohol percentage, size, image URLs and CAD prices. Two codes have multiple price entries. No CAD-to-USD inference. |
| [Quick Stop catalog, QS](https://github.com/aadip0204/quickstop-inventory/blob/92b8d1aa532b2ee654ab9edec8374c7b7c4d756b/catalog.json) | 17/40 (42.5%) | February 2026 inventory source. Matched variants by UPC and size. For 16/40 (40%) image bytes were retrieved and checked against the [manifest](https://github.com/aadip0204/quickstop-inventory/blob/92b8d1aa532b2ee654ab9edec8374c7b7c4d756b/data/image-manifest.json). |
| At least two additional catalogs | 28/40 (70%) | No assumption of independence of the underlying retail data sources. |

- **Identification.** All 40 generated UPC-A images decoded in the browser. Of those, 36 led to the expected local match and four to manual entry. This checks the decoder with clean digital images. Real iPhone optics, label glare, damage and camera permissions remain device tests. Twelve UPCs also appeared on additional Michigan rows such as bundled gifts. Always review packaging before saving.
- **Available fields in the built-in sample.** 36 have a name, brand, category, code, size, country and source. 35 have proof and calculated US ABV, 22 have a region and five have an explicit age. Region may describe the listed product origin, not the distilling site. Wild Turkey Rare Breed has conflicting 112.8 and 116.8 proofs. Strength stays blank. No distillery, tasting prose, separate edition or release year was supplied without appropriate evidence. A blank age is unknown. The records do not assert that a brand has no age statement.
- **Prices.** 36 optional Michigan observations. Zero validated current US retail, MSRP, verified resale or auction figures in this study. Among the 33 overlapping US listings, the median absolute difference between Michigan 2025 shelf and Virginia 2015 retail fields was $2.91, the maximum $22.09 and only three differed by $1 or less. Different markets and dates prevent interpreting this as annual appreciation, pricing error or present fair value. A price is a low-confidence reference until the collector checks it. It cannot change estimated value or purchase cost through lookup.
- **Local price-book import.** The 12,776-line Michigan snapshot yielded 11,510 unique usable primary codes, 3,850 in the five whiskey categories, with 28 of the sample codes retained by the strict importer. It excludes all repeated codes even when the base expression can be checked by hand. These totals measure parser acceptance, not independently validated identification. The raw book is not bundled.
- **Photography and rights.** Checking image bytes confirms file availability only. QS records a user-specific permission basis, which conveys no general reuse grant. VA and ON links were counted, not downloaded or licensed. No images from these catalogs ship. No retailer descriptions, reviews or full data exports are included. The reference uses individually checked factual identifiers, original short labels and dated observations. No open redistribution license was found for the snapshots. Review rights before any expanded or commercial use.
- **External services.** The cloud proxy denied the five provider hosts at CONNECT, before an API response. Open Food Facts, Open Prices, Iowa and WhiskyHunter live results remain unknown. An [Open Food Facts ranked research subset](https://github.com/openfoodfacts/openfoodfacts-server/tree/main/projects/foodture) contained just one sampled GTIN with a generic description. That partial selection cannot measure API coverage. The simulated API tests cover exact GTIN, size, source, image processing and price rules. No simulated observations are bundled.

## Reproduce

From v2, run `npm run build` and `node provider-test.js`. The test reads the table below, renders all UPCs with bwip-js, uploads each through the app and checks its suggestions. The same test exercises synthetic online responses and a synthetic price book. It makes no provider calls. The table is the test fixture. Keep leading zeros intact.

To recheck the source comparisons, use the pinned snapshots above. Read the 194-character UTF-8 lines for the listed five-digit item numbers, select columns 159–172 for primary GTIN and 148–158 for shelf amount (one-based, inclusive), then join to VA UPCs, ON upc and QS variants[].upc with the same GTIN and size checks. The last eight characters give MMDDYYYY. Use one observation per code per source. Retain conflicts for review.

When the three Open Food Facts hosts are available, run `node live-audit.js` from v2 to collect candidate fields, front-file checks and qualifying USD counts for these same public codes. It sends no private records, spaces requests to each host at least two seconds apart and stops on network or rate-limit errors. Review brand, exact expression, size, photo rights and region before calling a candidate an identification. Do not count a blocked request as a miss.

## Sample

| 750 mL product | UPC-A | MI item | Other listings | QS photo | Strength agreement |
|---|---|---|---|---|---|
| Buffalo Trace Bourbon | 080244009236 | 00358 | VA + ON + QS | Yes | Yes |
| Eagle Rare 10 Year | 088004021344 | 00953 | VA + ON + QS | Yes | Yes |
| Bulleit Bourbon | 087000005525 | 02086 | VA + QS | Yes | Yes |
| 1792 Small Batch | 080660001203 | 02362 | VA + ON | — | Yes |
| Woodford Reserve Bourbon | 081128010744 | 02675 | — | — | — |
| Four Roses Single Barrel | 040063400027 | 06499 | VA + ON | — | Yes |
| Four Roses Small Batch | 040063400317 | 06500 | VA + ON | — | Yes |
| Woodford Reserve Double Oaked | 081128038960 | 08509 | VA | — | Yes |
| Angel's Envy Bourbon | 085004703003 | 08551 | — | — | — |
| Evan Williams Black Label | 096749021345 | 08687 | VA + ON + QS | Yes | Yes |
| Jim Beam White Label | 080686001409 | 09247 | VA + ON | — | Yes |
| Maker's Mark Bourbon | 085246139431 | 09307 | VA + ON + QS | Yes | Yes |
| Wild Turkey 101 | 721059897501 | 10337 | VA + ON | — | Yes |
| Old Forester 1920 | 081128001155 | 14523 | — | — | — |
| Basil Hayden Bourbon | 080686012405 | 24990 | VA + ON + QS | Yes | Yes |
| Knob Creek Bourbon | 080686016403 | 84840 | VA + QS | Yes | Yes |
| Elijah Craig Small Batch | 096749000067 | 85136 | VA + ON | — | Yes |
| Weller Special Reserve | 088004025748 | 92876 | ON + QS | — | Yes |
| Wild Turkey Rare Breed | 721059000222 | 93286 | VA + ON | — | Conflict |
| Blanton's Original Single Barrel | 080244002039 | 93730 | VA + ON + QS | Yes | Yes |
| Sazerac Rye | 088004139940 | 03186 | VA + ON | — | Yes |
| Bulleit 95 Rye | 082000752967 | 07667 | VA + ON + QS | Yes | Yes |
| Knob Creek Rye | 080686016083 | 08644 | VA | — | Yes |
| Rittenhouse Rye | 096749702756 | 09416 | ON | — | Yes |
| High West Double Rye | 094922049230 | 10934 | VA | — | Yes |
| Woodford Reserve Rye | 081128000646 | 13679 | VA + ON | — | Yes |
| Jack Daniel's Old No. 7 | 082184090466 | 09127 | VA + QS | Yes | Yes |
| Gentleman Jack | 082184038727 | 08787 | VA + QS | Yes | Yes |
| Canadian Club Whisky | 080686821052 | 14107 | VA + QS | Yes | Yes |
| Crown Royal Whisky | 087000007253 | 14887 | VA | — | Yes |
| Tullamore D.E.W. Irish Whiskey | 083664872466 | 19311 | VA + QS | Yes | Yes |
| Jameson Irish Whiskey | 080432500170 | 25467 | VA + ON | — | Yes |
| Redbreast 12 Year | 080432586174 | 84576 | VA + ON | — | Yes |
| Glenfiddich 12 Year | 083664107360 | 17707 | VA + QS | Yes | Yes |
| Johnnie Walker Black Label | 088110011307 | 19907 | VA | — | Yes |
| Johnnie Walker Red Label | 088110021306 | 19967 | VA + QS | Yes | Yes |
| The Glenlivet 12 Year | 080432400630 | 23387 | VA + ON + QS | Yes | Yes |
| Lagavulin Single Malt | 088110140052 | 96426 | VA | — | Yes |
| Laphroaig 10 Year | 080686813019 | 97316 | ON | — | Yes |
| The Macallan Double Cask 12 Year | 812066021598 | 14196 | — | — | — |
