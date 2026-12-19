# Covert Social 2.0 · isolated preview

## Handoff

Development branch `covert-social-v2` starts at `70461f1`. V1 remains at the repository root. Run V2 exclusively from `v2/` on its own origin. Never point the preview at a production database, service worker scope, hosting target or customer account. The database starts empty. Use synthetic identities and bottles.

### Running the packaged preview

Extract the tarball, enter `preview/`, and run `node server.js` with Node 24. No npm dependencies are required to run the built archive. Open the local loopback server on port 4173 and create a new test account. Tesseract 5 with English data on PATH enables **Read label**. It runs on the preview server. Camera access requires loopback or HTTPS. Do not serve the folder as a static website.

### From source

Run these commands from `v2/` in the existing isolated checkout.

```sh
npm ci --cache /tmp/npmcs
npm run build
TEST_OCR=1 npm test
npm audit --cache /tmp/npmcs
npm run package
npm start
```

Set CHROMIUM to a local Chromium executable if it differs from /usr/bin/chromium. Omit TEST_OCR on machines without Tesseract. Run the build after editing client files. It bundles app.js and catalog.js, copies locally hosted fonts and derives a service worker revision from asset content. Close old tabs after updating. The test runner uses a separate temporary SQLite file and port 4189, prints its temporary screenshot directory and stops its server. The packaging script prints a tarball path. The package omits development sources, user data and tests. The branch contains all source files. GitHub Actions runs the build, audit and Chromium tests on relevant pushes to the public development branch only. Private repositories skip the hosted job to avoid charges. No deployment job exists.

## Architecture and operational limits

- The single Node process serves only files in public and accepts same-origin JSON API requests. HOST defaults to loopback. PORT defaults to 4173. DB_FILE defaults to .covert-preview.sqlite in /workspace/scratch when available, otherwise the user's home. Use an absolute persistent path outside any web root. External binding requires an HTTPS ORIGIN with no trailing slash and a reverse proxy. Use an access-controlled preview. Registration is open and email ownership is unverified.
- SQLite tables store accounts, expiring sessions, collection documents and shares. Passwords use salted scrypt. Cookies are HttpOnly, SameSite Strict, 30 days and Secure for HTTPS origins. Sessions and invitation tokens are hashed in storage. Login attempts are limited in memory. For operator recovery, verify identity independently and run `node server.js reset test@example.test` in a private terminal with the same DB_FILE. Deliver the single-use 15-minute code privately. Never record it. Reset invalidates old sessions. Email delivery, MFA and federated sign-in are pending.
- Each owner has one versioned collection. Managers can read, export, restore and modify its entire inventory. Only the owner can grant or revoke access. Invites last one day, managers remain until revoked. A guest link is a bearer capability lasting 30 days. Guest responses are projected on the server using a field allowlist derived from V1. Status and product metadata are shared by default, including custom statuses. Keep sensitive material out of those fields. Guest photos exclude GIFs. Access revocation applies on the next request. Already downloaded data cannot be recalled.
- Active pages refresh at 30-second intervals. Every save replaces a single document with a revision check. A stale editor must reload and reapply changes. This prevents stale saves resurrecting deleted bottles. The preview accepts up to 20,000 rows and 31 MB of inventory including base64 photos. Use JSON for lossless inventory export including photos, unknown fields and valuation observations. Restore replaces the full inventory after confirmation. Excel appends records and omits photos, IDs and history. JSON inventory excludes accounts, permissions, catalog and device preferences. For full server recovery, stop the server and securely copy its SQLite database. Test recovery in isolation.
- V1 JSON arrays retain IDs and extra fields. V2 adds fields for history, tasting and catalog attribution. Test a sanitized copy before any migration. Firebase accounts, invitations, IndexedDB and live data do not migrate automatically. No V1 production integration was exercised.
- Service worker caching covers static files only. Offline viewing is opt-in for owners on trusted devices. The unencrypted browser copy survives network loss and is cleared on online sign-out. Remote revocation cannot wipe an offline device. Offline writes are disabled. User-imported reference catalogs stay in IndexedDB until explicitly removed. Use only non-sensitive catalogs.

## What works

Responsive authentication, password reveal and reset, inventory CRUD, grid and list, favorites, custom status, quantities, finishing, restocking, wishlist, filters, search and sorting. The dashboard counts in-stock bottles, value and categories. Settings controls appearance and card values. Insights includes costs, paired appreciation, category counts, random selection, a pourer-assisted blind reveal and comparison of two pinned records. The editor includes tasting and rating, a freeform custom fields area, proof, purchase details and a dated USD price chart. Manual estimates are distinct from recorded asks, MSRP, sales and auction observations. No observation is independently verified.

The editor accepts camera and library photos, ZXing barcode detection, manual codes, Tesseract label suggestions and deduplicated local matches. Confirm every match. Settings imports a licensed JSON catalog array with name, brand, source and optional product fields listed in catalog.js. Use strings for barcodes. No demonstration inventory or invented valuations are shipped. The lounge image is generated decorative artwork. Product images come from uploads or available catalog sources.

## Sources and future integrations

- [Open Food Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/) offers a no-fee barcode endpoint. Look up code sends a user-selected barcode directly, caches matches in memory and attempts to load a small product photo. This environment received HTTP 403. Coverage, CORS, provider identification requirements and image rights remain to be checked before wider release. Review [ODbL and CC BY-SA terms](https://world.openfoodfacts.org/terms-of-use), especially before sharing or redistributing imported images. Prefer licensed manufacturer files or user-owned photography. Do not scrape restricted catalogs.
- [Open Prices](https://prices.openfoodfacts.org/) is a possible no-fee historical retail source with uncertain spirits coverage. Check market, currency, quantity, evidence and license. Manufacturer MSRP and dated retailer receipts remain manual. [Wine-Searcher](https://www.wine-searcher.com/) is a candidate for commercial retail data. Request developer licensing and a quote. Completed sales require a licensed auction feed or receipts with hammer price and buyer fees identified. No current vendor price or free comprehensive secondary feed was verified. Implement a provider with history(barcode) returning date, source, kind, amount and USD currency. Pass it through quotes() in catalog.js and retain provenance. Paid costs incurred are zero.
- [Google Identity](https://developers.google.com/identity/gsi/web) requires a separate OAuth client and allowed origin. [Apple web sign-in](https://developer.apple.com/sign-in-with-apple/) requires Apple developer provisioning, domain configuration and an associated app. Neither is enabled. Use server-side validation and separate identities if authorized later. No paid AI is needed for local OCR.
- No Firebase CLI, Firebase MCP or Context7 connector was available in this runtime. The preview uses independent SQLite to avoid any Firebase access. A Firebase emulator would test a different persistence adapter. Only add it if a Firebase migration is authorized. No privileged credentials belong in client files.

## Next acceptance steps

1. Run the packaged build behind an isolated HTTPS origin with persistent storage and a private access gate. Use new test accounts. Check iPhone Safari and installed PWA camera permission, focus, rotation, barcode reliability, photos, install, offline reopening and haptics on supported devices.
2. Verify real provider access and licensing before depending on catalog photos or pricing. Test Safari and Android, screen readers and actual two-device synchronization. Large photo collections need incremental media storage before lifting document limits.
3. For any public release add verified enrollment, secure recovery delivery, abuse controls, encrypted backups, audit logging and review of shared content. Conduct a separate security review and a restore rehearsal. The tests are regression checks, not a security certification.
4. Keep main and production unchanged. Any public rollout, Firebase migration, hosting change or paid service requires explicit authorization and a rollback plan.


## Latest local QA

A clean npm ci, build, npm audit and TEST_OCR=1 npm test passed under Node 24 on Linux Chromium. npm audit reported zero known vulnerabilities. Playwright checked mobile and desktop collection flows, creation and editing, favorite, search, finish and restock, totals, catalog import, uploaded synthetic EAN-13, guest QR creation, Excel and JSON round trips and offline reload. Tesseract recognized a synthetic English label. API checks covered account separation, manager invitation reuse, guest field selection, revocation, stale writes, deletion, invalid quantities, legacy JSON and password reset. Three targeted axe scans reported no violations under the selected WCAG tags. Layout assertions and screenshot review included compact mobile, mobile, tablet and desktop. Pixel-perfect snapshot comparison, real camera hardware, live catalog access, hosted Actions and production services were not tested.
