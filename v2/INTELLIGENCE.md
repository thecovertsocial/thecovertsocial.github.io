# Covert Intelligence · private preview

The Node 24 and SQLite preview runs the researcher and Concierge on the private server. The static Firebase emulator demo has its original feature set. The production app, Firebase project, rules, hosting and data remain separate. Use synthetic accounts and records. This milestone uses no paid service.

## Try it

1. In Add bottle, type **Redbreast 12**. Leave brand empty and ignore the optional 750 mL suggestion. Save.
2. Sign out from Settings, then close the app. Wait a few seconds with the host awake. Sign in again and open Redbreast 12 → Bottle research.
3. The corroborated expression adds Redbreast, Irish whiskey, Midleton Distillery, 12 years, 80 proof, 40% ABV, Single Pot Still and Ireland. The reference points to the [producer](https://www.redbreastwhiskey.com/en/whiskey-collections/redbreast-12-year-old-whiskey/) with an inventory verification date of 2026-06-05. The server records its own matching time separately. The physical bottle, size, barcode and market value remain unverified.
4. Try **Four Roses**. Choose the expression that matches the label, edit manually or set the result aside. Try **Wild Turkey 101** with proof 80 to see a conflict. Saving the review keeps the typed proof and leaves inconsistent ABV blank.
5. Open Covert Intelligence and ask “What is the proof of Redbreast 12?”, “Compare Redbreast 12 and Four Roses”, “Suggest a tasting flight”, “Explain my estimates” or “How do I share?”. Its answers use the signed-in owner's saved collection. Exact card names work best. It cannot browse the web, change bottles, grant permissions or execute commands.

## Mobile walkthrough

These are captures of one automated run with synthetic accounts at 390 × 844. The test closed the page, checked that there were zero active sessions, restarted the server and waited for the queue to finish before signing back in. The tasting flight includes a second bottle after manual confirmation.

| Name only | Returning after sign-out | Concierge |
| --- | --- | --- |
| ![Redbreast 12 entered with no other facts](docs/intelligence/01-name.png) | ![Eight added details with inventory date and citation](docs/intelligence/03-evidence.png) | ![Flight ordered by strength](docs/intelligence/07-flight.png) |

## What was measured

The repeatable name-only check uses the 36 built-in names from the [40-bottle barcode study](COVERAGE.md). There are 17 high-confidence automatic matches (47.2%), 18 sets of candidates for review (50.0%) and one manual fallback (Canadian Club Whisky). These are deliberately selected reference examples, including the names used to build the join table. Candidate availability does not measure identification accuracy on unseen bottles. An entry with an unrecognized barcode, inconsistent facts, only a homepage, a generic family name or variable release requires review or manual entry.

The researcher cross-checks a small set of reviewed expression pairs by brand, category, strength and age when supplied. The larger index ranks suggestions. Only an exact corroborated expression or the corresponding barcode plus brand can qualify for unattended fills. There is no automatic decision based on a fuzzy match, price or model output. An evidence record tracks source, source date when known, match time, confidence or owner confirmation and the fields filled. Manual changes remove evidence for the changed field. A recheck preserves prior evidence on unchanged fields.

## Catalog provenance and rights

Pace, E. [Global Spirits Inventory](https://github.com/the-remade-agency/global-spirits-inventory). The Remade Agency. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted from [the 2026-10-04 snapshot](https://github.com/the-remade-agency/global-spirits-inventory/tree/563188ded25c041e1c13304036ab452cdbd1628e). The package contains a normalized factual subset with new internal IDs. Its verification dates come from the publisher. Individual external producer pages were not independently revisited during this import.

- Verified the source CSV against its published SHA-256. From 12,889 rows, removed 364 variable templates, 49 invalid records and 3 duplicates. Two duplicate groups had conflicting fields, which were cleared. The importer checks date validity, HTTPS source format, strength ranges and proof/ABV consistency. It removes unknown placeholders and price text from designations.
- The 12,473 retained records carry a brand line, category, designation, date and citation. 11,822 carry a named distillery, 11,401 ABV, 11,306 proof, 3,313 a numeric age, 4,879 ingredients or mash bill and 3,908 a batch or label year. A label year may denote a vintage. It never automatically becomes release year. 315 homepage-only entries are review-only.
- The source CSV has 7,442 HTTP image references. Its license covers the dataset. The linked photography has separate rights. Zero of those files or URLs are bundled or hotlinked. The app retains its original illustrations, camera and personal photo support. No retailer prose or tasting notes were imported.
- To reproduce in a source checkout, run `npm ci`, then `node intelligence/prepare.js /path/to/spirits_inventory.csv`. Regeneration is pinned to the reviewed file. For a new release, review rights, checksums, template filtering, joins and test cases in a separate branch, update the expected compressed checksum and increment the catalog revision in `intelligence/research.js`. Compression output can vary by zlib version.

## External integration decisions

| Source | Behavior and evidence |
| --- | --- |
| [Open Food Facts](https://world.openfoodfacts.org/) | Optional **Check public sources** queues a server lookup for a validated barcode. Exact code and known size checks apply. The owner reviews product facts and a bounded JPEG from the official image host before attaching it. The existing on-device opt-in lookup remains available. ODbL data and CC BY-SA 3.0 image attribution are separate. Recheck photo rights before public redistribution. |
| [Open Prices](https://prices.openfoodfacts.org/) | The server accepts dated, exact-code, non-discounted USD unit observations. It deduplicates by ID and separates retail offers from reported receipts. The interface shows up to four. Price observations do not set purchase cost or valuation. Existing historical Michigan prices apply only to corresponding codes and compatible sizes. |
| [DramValue](https://huggingface.co/datasets/datamatters24/dramvalue-whisky-prices), [BarrelDex](https://barreldex.com/data/), [UPCitemdb](https://www.upcitemdb.com/api/) | The network denied access before a usable response. No rights, trial quota, pricing quality or redistribution permission could be confirmed. No data, images or integrations from these three ship. Review the dataset card, data terms and API terms respectively before considering use. |

The two Open Food Facts services were tested using **synthetic responses**. Live server coverage is unknown. The active cloud network has the package-manager preset and no additional hosts. For live testing, apply only `world.openfoodfacts.org`, `images.openfoodfacts.org` and `prices.openfoodfacts.org` to this chat. For license review add only `huggingface.co`, `barreldex.com` and `www.upcitemdb.com`. A separate trial API host can wait until the terms are reviewed. No model endpoint is needed for the default implementation.

No verified auction, resale, current retail or historical secondary-market feed was established. Manually sourced history can be entered with a kind, date, amount and source. The Concierge explains recorded estimates times in-stock quantity, missing estimates, purchase cost and changes for the subset with both values. The user remains responsible for manual history.

## Operating the worker

- A vault save and job reconciliation commit together. Each owner and bottle has a single durable job keyed by the research inputs and catalog version. Public lookup requires a separate owner action. Ordinary name-only matching stays on the server. Saved jobs continue without a browser or session while the server runs. Offline edits enter the queue after sync. A sleeping or stopped host pauses work. Starting the same server with the same database resumes queued work and reclaims expired leases after 60 seconds.
- The worker rechecks the ticket, owner, row ID and fingerprint in a transaction after any provider call. A changed bottle gets fresh work. Deletion removes the job and its evidence. Only empty fields can be filled. Deliberately cleared fields remain suppressed. Changes use the regular vault revision and synchronization path. The owner can retry, set aside, confirm or edit. Managers and guests cannot use owner research or the Concierge.
- A job gets up to three attempts with 5 and 10 second retry delays. Public lookups share a 2.5 second dispatch interval and a 30-attempt daily allowance per owner. SQLite stores daily counters. The queue is suitable for a private collection. A large import drains serially and the vault uses full JSON snapshots. Protect the SQLite file as sensitive. JSON exports keep the bottle fields, including ordinary source information. Queue state, suppression and detailed field evidence live in SQLite. Include the database in a protected, consistent development backup when those must be preserved.
- On startup and every six hours, the server verifies the pinned catalog checksum, checks SQLite, validates collections, checks image headers and reconciles jobs. A failed browser image load shows a fallback. Daily aggregate telemetry contains event categories and counts only. No prompts, stack traces, account identifiers or bottle data enter these counts. Old counters expire after seven days. Usage counters are separate and account-scoped.
- Run `DB_FILE=/path/to/development-copy.sqlite node server.js maintenance` on an isolated copy for a check and triage report. This also reconciles jobs in that copy. The local classifier maps event categories to a bounded set of diagnostic and regression suggestions. It neither writes software nor deploys it. Reproduce problems on synthetic data in a new isolated branch, review the proposed patch and run all checks before updating the development branch.

## Models and cost controls

The active provider is a small **local statistical classifier** trained on bundled examples. It selects an intent. Collection filtering, comparisons, tasting order, calculations and links are deterministic server code. It supports a limited English vocabulary and has no conversational memory. The remote and local generative adapters were tested with fixtures only. No weights, accounts or credentials are bundled.

| Optional provider | Assessment |
| --- | --- |
| [Google Gemma](https://github.com/google-deepmind/gemma) | `COVERT_MODEL=ollama-gemma` selects a separately installed local Gemma 3 1B via loopback Ollama. Review the applicable weight terms before installing. |
| [OpenAI gpt-oss](https://github.com/openai/gpt-oss) | `COVERT_MODEL=ollama-oss` uses local gpt-oss 20B. Apache 2.0. The publisher cites 16 GB for 20B and 80 GB for 120B with MXFP4 weights. No model download or dedicated machine is required for the preview. |
| [Cloudflare Workers AI](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/workers-ai/platform/pricing.mdx) | Published free allocation of 10,000 neurons per day, shared across the account. Paid plans allow overage. The disabled adapter supports Gemma 3 12B. It requires a verified free-only account, `COVERT_MODEL=cloudflare-gemma`, `COVERT_CF_FREE_ONLY=confirmed`, server-only `CF_ACCOUNT_ID` and `CF_AI_TOKEN`, plus consent per question. An environment flag cannot verify account billing. Leave it off without an independently confirmed hard free limit. |

Up to 36 known intent words can be sent to a configured model. Raw questions, vault rows, notes, pricing and photos are excluded. Some dictionary words can overlap bottle names. The server accepts only six intent labels and falls back locally on invalid output or failure. The Concierge limits requests to 20 per minute per account and optional inference to 12 calls per owner per UTC day. Cloud calls are also limited to 12 per database per day. No remote model runs in the researcher.

## Validation and handoff

Run `npm run build`, `npm run test:all`, `npm audit --audit-level=high` and `npm run package` in v2. The new suite can be run alone with `node intelligence-test.js`. It uses a temporary SQLite database, verifies zero sessions, restarts the server during the sign-out scenario and inspects the resulting data after signing back in. Other cases cover review, conflicting strength, explicit clearing, stale leases, duplicate scheduling, quota limits, provider failure, deletion during a lookup, cross-device sync, owner isolation and mobile accessibility. The development workflow also checks the separate Firebase demo against emulators. No CI job deploys.

Before any broader release, verify physical iPhone Safari and installed-app behavior, validate live provider rights and quality, test protected backup recovery and plan a persistently running isolated host. Obtain explicit approval before any deployment or production change.
