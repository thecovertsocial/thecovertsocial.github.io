# In-app price evidence and background checks

[Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1) · 27 December 2026 · development branch only

## Coverage

**Price comparison** on bottle details keeps dated sources separate. No averaging, currency conversion or changes to private valuation, purchase cost or history. Without compatible evidence, the amount stays unknown. The four Sample Reserve observations exist only in the isolated lab and are fictional.

| Provider | Observation or restriction | Status |
| --- | --- | --- |
| [BarrelDex](https://barreldex.com/data/) | Adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credited state retail listings and MSRP. Latest index retrieval 22 November 2026. | 211 of 212 base listings produced a card, 125 produced multiple cards. This checks the adapter against its own inputs. |
| Michigan and checked reference products | Historical 750 mL price book dated 3 August 2025. See [reference definitions](reference.js). | 36/36 had a historical card, 12/36 had multiple cards including retail or MSRP evidence. No evidence of resale. |
| [Open Prices](https://prices.openfoodfacts.org/) | ODbL. Separate receipt reports and asking prices, date and USD required. | Live exact-code requests for [15 additional products](docs/recognition-us.json) returned zero eligible observations, consistent with the previous 0/18 Ontario check. |
| [DramValue](https://huggingface.co/datasets/datamatters24/dramvalue-whisky-prices) | CC0 declaration. Statistics lacked sufficient currency and sale-type evidence. Transaction download redirected to a blocked host, us.aws.cdn.hf.co. | Names only. Do not treat summary data as sales. |
| [Whisky Hunter](https://whiskyhunter.net/api/?format=openapi) | Five public API routes for aggregate auction and distillery data. | No bottle-level valuations. |
| [Bourboneur](https://bourboneur.com/press-market-data/) | Bourbon Blue Book is one product. Its licensing invitation does not grant reuse. | Permission pending, no contact or feed. |
| [WhiskyFindr](https://www.whiskyfindr.com/bourbon-value) | External estimates. [Terms §9](https://www.whiskyfindr.com/terms-of-service) require permission for automated access and reuse. | No automated access or feed. |
| [BourbonValues](https://bourbonvalues.com/) | Claimed private-group transactions. Neither permission to reuse them nor an authorized feed was established. | No feed. |
| [Whiskystats](https://data.whiskystats.com/getting_started/pricing) | Coordinator reported €9/month for 500 credits, approximately 31 new bottles at 1 search + 10 auction + 5 retail credits each before other use. | Excluded by the zero budget. No coverage or display-rights verification. |

The last four rows rely on the [coordinator’s record](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1#issuecomment-8113861707). Direct public page checks were blocked by the network. No scraping, search proxy, account, free trial or subscription was used. No authorized exact completed-sale feed has been substantiated. Do not treat a page with an asking price or an auction listing as proof of a completed sale.

## Adapter and data boundaries

**Compare other sources → Open a quotes file** reads a local JSON document up to 500,000 bytes. The [parser](intelligence/market.js) accepts a top-level schema of `covert-quotes-1` and a `quotes` array of at most 500 objects. Supply only observations you have the right to use. All imported amounts are labeled unverified. Nothing is stored after leaving that view and no URL is automatically fetched.

- Require name, brand and integer size in mL. Match edition, year, age and barcode on both sides when present. Include numeric proof if the record specifies proof or ABV. Price evidence cannot disambiguate a release.
- Set source, date (YYYY-MM-DD), positive amount, currency (USD, GBP, EUR, CAD or AUD) and type (msrp, retail, receipt, secondary, sale, hammer or inclusive). Optional low/high must contain the amount. Samples must be a positive integer. Optional links must be HTTPS without credentials, query or fragment.
- Duplicate source, type, day, currency and amount collapse into one display card. This is unsuitable for counting individual auction lots. Future authorized feeds must retain the original dated lot identifier, edition, volume, currency, seller’s sale status and fee basis. Verify duplicate syndication and duration of permitted storage independently.

## Search research and permissions

[Tavily’s official Python SDK](https://github.com/tavily-ai/tavily-python/blob/46505f119e6ac0f30d63a4dce0ed9f923705ad97/README.md) documents rate-limited keyless search and extraction and advertises 1,000 credits per month for personal use. The latter is not a guaranteed keyless allowance. [Implementation](https://github.com/tavily-ai/tavily-python/blob/46505f119e6ac0f30d63a4dce0ed9f923705ad97/tavily/tavily.py) supports restricting domains and excluding answers, images and raw content. Direct [keyless documentation](https://docs.tavily.com/documentation/keyless) and [terms](https://www.tavily.com/terms) were network-blocked. Card requirements, allowed application use, CORS and current quota are unverified.

[Offline study](intelligence/auction-study.js) has no live transport and an empty domain list. Tests inject a fictional host. It requires consent and a checked public SKU, excludes custom editions, and builds the query from the public reference only. At most one attempt per code and three per study, up to five results each. A quota envelope or error closes that study. Only exact permitted HTTPS links survive. No snippets, prices or private fields are saved. Before any real search require authorized domains, confirmed terms and a server-side durable cap across restarts. Search can identify leads only. Never use search to recover a restricted price list.

### Unsent permission drafts for Avery

**Bourboneur**

> I’m building a small, private family collection app. Would you permit a zero-cost, low-volume Bourbon Blue Book integration for signed-in collectors? We would show your estimate separately, with attribution, bottle edition, size, currency, range, date and a link. Could you share a permitted API or sample export, request limits, display and caching terms, and how to handle corrections or revocation?

**WhiskyFindr**

> Would you grant written permission for a private family app to retrieve and display a limited number of your bourbon estimates at no cost? Does that permission cover redistribution of your upstream provider’s data? We would clearly label estimates, date and attribute each one, and honor required links and expiry. Please specify an authorized interface, scope, rate limits and retention rules.

**BourbonValues**

> Do you offer a no-cost, permissioned feed of anonymized completed-sale observations for a small private family collection app? Can you confirm the right to display these results without group, seller or member identities, and describe how completed sales, bottle editions, sizes, dates, currencies, fees and corrections are validated? Please include attribution, storage limits and a sample with display rights.

No outreach was sent.

## Automation and release boundaries

- The static collector app can check compatible barcodes while the owner's tab is active after opt-in. It allows 16 checks per tab at intervals of at least 30 seconds. Results expire after 15 minutes. Stop, account changes and outstanding edits prevent stale or inappropriate use. Photo and price requests send only a product code. Test fixtures exercise the response paths.
- The standalone development server has a [SQLite price watcher](intelligence/price-watch.js). Explicit owner consent is per bottle. It polls every 30 seconds, claims for 90 seconds, checks daily, and retries failures after 1, 5 and 60 minutes before daily retry. It shares a default 30 public requests per owner per UTC day with research. Changed identity, deletion and revocation invalidate jobs. [Tests](price-watch-test.js) use an isolated database, simulated time and provider responses. They cover restart and signed-out operation while the process runs.
- The [Firebase worker](FIREBASE.md) remains a separate emulator-tested path. A static Pages site cannot run the standalone worker. No permanent host or live job has been enabled. Keep worker credentials away from clients and do not grant access to production. Existing [migration and rollback gates](PAGES-RELEASE.md) still apply.

## 29 December 2026 · Dated sources

- [Michigan Liquor Control Commission](https://www.michigan.gov/lara/bureau-list/lcc/spirits-price-book-info), [price book](https://www.michigan.gov/lara/-/media/Project/Websites/lara/lcc/Price-Book/11-1-26-PRICE-BOOK-PDF.pdf?hash=05F921139EA367C15E2D17C1DCEFD0EA&rev=887d265325f64127bd2ee830ac7ad53e), PDF pages 227 and 666. Effective 1 November 2026 through 6 February 2027. Twelve manually transcribed minimum shelf observations before 6% sales tax for Bombay Sapphire and Olmeca Altos Plata, Añejo and Reposado. No automatic valuation. A 700 mL 80-proof Bombay Sapphire cannot take the Michigan 750 mL 94-proof minimum. Require exact name, brand, strength and size and withhold on edition, year, barcode or other conflicts.
- [Whisky.Auction lot 225827](https://whisky.auction/auctions/lot/225827/plantation-5-year-old-barbados-rum), Plantation 5 Year Old Barbados Rum, 70 cl, 40%, 3 November 2026. The auction page reports a £20 winning bid. Research only. No fee-inclusive price, currency conversion or automated reuse inferred. Exclude ambiguous withdrawn lots, failed reserves and aftersales from direct comparisons. No authorized bulk transaction feed established.

### Mixed-spirit coverage check · 29 December 2026

Checked the 212 pinned [BarrelDex](https://barreldex.com/data/) listings under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the nine new photo brands. None supplied a comparable listing. The [Open Prices](https://prices.openfoodfacts.org/) ODbL API request for Campari was blocked by the network (403). Coverage there is unknown. No price was added or estimated, and no new licensed completed-sale feed was verified.
