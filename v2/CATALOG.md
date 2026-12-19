# Catalog, scanning and valuation evidence

**Spend incurred for this work: $0.** No subscriptions, account enrollment, API keys, paid services or hosting purchases. No paid provider is recommended. Live coverage, freshness, legal terms, price and time savings of commercial feeds were not established. No dollar or time-saving estimates are assumed.

## Available at no additional cost

Use a photo or the live camera. ZXing decodes a GTIN, including UPC-A/EAN-13 equivalents, checks the check digit, searches local inventory and reference rows and presents suggestions. Unmatched codes can be entered manually. Optional automatic lookup must be enabled in Settings. Explicit lookup works without enabling automatic requests. Each save is confirmed. Scan another restarts the camera only after that save. This is not an unattended bulk importer.

A label photo without a recognized barcode triggers local English Tesseract.js recognition. The camera, OCR worker, language data and runtime are bundled. Photos are not sent externally for OCR. Labels may yield name matches, age, printed proof, ABV and a normalized volume. These are editable suggestions. The scanner does not calculate a proof from an unverified alcohol field. Unmatched bottles can be saved manually. OCR accuracy on curved or reflective glass has not been established.

Settings accepts a licensed reference file, up to 15 MB or 20,000 rows, in JSON or CSV. Supply name, brand and source, then optional category, barcode, size, age, abv, proof, region, country, distillery, edition, year, type, tasting or an authorized embedded photograph. Keep barcodes as text. Browser storage retains this account-scoped index until cleared. The matcher deduplicates by normalized code or product identity, caches recent online suggestions and keeps personal notes and prices out of reference matches. A CSV headed `Whisky Name` is treated as a names-only unverified index.

## What was measured

The [scotchit 2.0.2 package](https://www.npmjs.com/package/scotchit) includes a historical community review CSV. Inspection found 10,758 rows dated November 2011 through December 2014, with 2,853 distinct trimmed case-insensitive names. Review counts by trimmed tag include 2,602 Speyside, 2,105 Islay, 1,699 Bourbon, 338 Rye and 167 Irish. These are review counts, not counts of verified products. No barcode column or photograph exists. The 6,130 nonempty price entries are unverified historical reports. None were imported.

Feeding the CSV to the actual importer yielded 2,853 name suggestions. Five test searches returned matching top names — Lagavulin 16, Buffalo Trace, Bulleit Rye, Redbreast 12 and Glenlivet 12. Knob Creek returned a more specific release. Six targeted probes are insufficient to estimate general coverage. The package declares GPL for software. Separate redistribution rights to review content are unconfirmed. No archive, reviewer identities, ratings or price database are shipped. To reproduce the measurement, inspect the package with `npm pack scotchit@2.0.2 --ignore-scripts` outside the checkout and use its `package/lib/ratings.csv` only where authorized.

## Provider decisions

| Source | Purpose and findings | Decision |
|---|---|---|
| [Open Food Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/) | Product barcode, title, brand, volume, category, alcohol field and small front photo. Public database under ODbL. Images generally CC BY-SA with possible additional rights. Review [terms](https://world.openfoodfacts.org/terms-of-use) and attribution for each use. | Implemented optional barcode lookup with source, timeout, in-memory cache, 1.5-second minimum interval, small-image type and size limits and fallback. Commonly published limits are 100 product reads and 10 searches per minute. Current limits, client identification, CORS, terms and live spirits hit rate could not be rechecked. No online text-search traffic. |
| [Open Products Facts](https://world.openproductsfacts.org/) | Broad consumer product database. No verified spirits coverage or confirmed image permissions for the intended collection. | No automatic fallback or assumed rights. |
| [UPCitemdb](https://www.upcitemdb.com/api/explorer) | Documented trial lookup. Retail listings would be asking prices. | Trial availability, quotas, rights and accuracy unverified. No credential or integration. |
| [Iowa liquor sales](https://data.iowa.gov/resource/m3tr-qhgy.json) | Public administrative records may identify categories, distributors, products, sizes and historic state retail amounts. | State and market specific. A state inventory code is not a GTIN. Verify licensing, IDs and dates before deriving a reference file. |
| [Wikidata](https://www.wikidata.org/) and manufacturer product sheets | Candidate distillery and region identifiers, release, proof, age, size and MSRP. Structured Wikidata facts are generally CC0. Manufacturer photography and Wikimedia files have independent terms. | Use exact-release verification and a rights-cleared import. No scraping or assumed image licenses. |
| [Open Prices](https://prices.openfoodfacts.org/) | Potential dated observations with geographic and currency context. | No guaranteed spirits coverage. Keep receipts, retail asks, MSRP and market estimates separate. |
| [Whisky Auctioneer](https://www.whiskyauctioneer.com/) and WhiskyHunter | Auction results may be lot-specific. Aggregate trends do not establish a completed bottle sale. | No verified rights to a completed-sales feed or per-bottle comparable data. No access controls bypassed. No automated secondary pricing. |
| Pour Picks and WhiskeyFYI clients | Registry descriptions advertise specialist coverage. Access to a client package does not grant database access or a redistribution license. | No verified counts adopted. No third-party MCP server installed with access to private inventory. |

The checkout could reach the npm registry. The configured outbound proxy rejected test connections to the catalog, government, manufacturer and auction hosts below at HTTPS CONNECT with HTTP 403. No product response reached the app. That gives **unknown coverage**, not zero coverage. This restriction applies to this cloud machine. An iPhone using direct browser lookup has its own network and browser policies.

Minimum outbound domains for a live Open Food Facts check are `world.openfoodfacts.org` for products and optionally `images.openfoodfacts.org` for photos. For independent evaluation only, the additional blocked domains were `world.openproductsfacts.org`, `prices.openfoodfacts.org`, `api.upcitemdb.com`, `www.jackdaniels.com`, `www.wikidata.org`, `data.iowa.gov` and `www.whiskyauctioneer.com`. No blanket internet access, payment or privileged token is needed to repeat the public probes.

## Pricing and next verification

Use the editor for USD purchase cost, dated retail ask, MSRP, auction result, completed sale and personal valuation. The observation type is user-supplied, not independently authenticated. Estimates have a source and confidence field. Only the chosen estimate contributes to total value. Appreciation compares in-stock quantities with both cost and value. The price history distinguishes source and date. Future providers implement history(barcode) and return USD observations through quotes() in catalog.js. Validate exact expression, bottle volume, date, geography, currency, sale fees and terms before enabling any feed. Do not infer an auction result from an asking price.

A representative field test should include at least one known label per spirit family, regional variants, rereleases and different bottle sizes. Count correct GTIN, matching expression, correct volume, photograph rights and price evidence separately. Neither the historical sample nor simulated scanner tests substitute for that study.
