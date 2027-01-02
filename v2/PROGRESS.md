# Covert Social development handoff

## 2.1 · Private preview 12

[Evidence, costs and reproduction](PREVIEW-12.md) · [Device storage](PHOTO-GALLERY.md)

Started clean on the verified GitHub development branch at fe97a74. Keep the direct multi-image Gemma path and treat uncatalogued details as suggestions. Do not tune on the [31-code panel](docs/panel-12.jsonl). The incorrect mezcal qualifier and the incorrect offline maple-cream match are documented separately. Before release, check the real iPhone and hosted asset path, assess label fields against independently annotated photos and test automatic multi-device photo sync outside production. The private preview uses opt-in device storage and manual transfer. No production migration.

## Earlier 2.1 · Private preview 11

[Build, benchmark and limitations](PREVIEW-11.md) · [Gallery and device backup](PHOTO-GALLERY.md)

The checkout resumed cleanly at 24eea01. Use the GitHub development client and recognition engine. Two legacy Base44 main branches have no demonstrated advantage. The strategy prototype contributed search and label parsing. The private preview supports three photos per selection, editable evidence, local barcode checks and opt-in device storage. Review the new measurements before tuning again. Hold back a fresh set of full-resolution, mixed-spirit front and back labels for the next comparison. Verify the real host's OCR asset path and iPhone camera latency before release. No production changes.

## Earlier 2.1 · Mobile collection and scan flow

The private lab now uses the development collection, detail, editor and display controls. Brand search combines the pinned local index, imported references and the current collection. An unlisted bottle can be entered by hand. Offline recognition and optional Gemma review are separate actions. A transcription without catalog verification needs explicit confirmation, and only copies the name and brand. Replay samples are distinct from live scans. The temporary live credential expires independently of this branch. No production release or migration is included.

Run `npm run build:lab`, start `node serve-lab.js 3000` and run `node premium-test.js 3000` from v2. The test uses synthetic data and four Chromium mobile viewports. Check Safari camera capture, VoiceOver, device text scaling, offline installation and mixed-spirit photos on hardware before release. Existing price references are dated and incomplete. Keep editable color palettes, custom section names and advanced layout personalization on the future wishlist.

## 2.1 · Live public crop diagnostics

The Cloudflare connector reached Workers AI without new token bindings. [Four live calls](GEMMA-TRIAL.md) used 30.03 Neurons. Both test requests and both public crops returned a consistent unverified model suffix. Adding the explicit body model did not resolve it. No output passed strict model identity. The diagnostic field comparison found four of five hits for each reader, with different errors. Keep the offline scanner and manual confirmation.

## 2.1 · Alternative suggestions and synthetic controls

[Replayed 31 licensed photos](REAL-PHOTOS.md) before and after changing expression ranking. For 22 assigned photos, both revised passes have eight exact first choices and zero wrong first choices. Incorrect lower-ranked suggestions fell from 12 to zero. [Gemma test modes](GEMMA-TRIAL.md) now use a case count and a separate Workers Free quota check. Four offline synthetic controls passed. The historical model ID remains unverified.

## 2.1 · Offline proof and age review

Photo host access restored. [31-photo replay](REAL-PHOTOS.md) found seven exact and zero incorrect first-choice expressions on 22 assigned images, with 12 incorrect lower-ranked alternatives. Uncertain proof readings require explicit correction and confirmation. [Gemma diagnostics](GEMMA-TRIAL.md) now distinguish malformed and misplaced response IDs. No hosted inference. The original model mismatch remains unresolved.

## 2.1 · Offline validation after f92efdf

The build, recognition tests and research fixtures passed. Chromium read all six synthetic fields. The offline benchmark now replays a simulated Gemma response against that OCR and reports the first local rejection reason without disclosing provider text. All six fields passed review with a combined name. [Trial notes](GEMMA-TRIAL.md) explain the unresolved live ID mismatch. No new hosted attempts. The cloud network policy blocked images.openfoodfacts.org, so neither pinned bottle photo was rerun. Use the two original manifest JPEGs locally when available.

## 2.1 · 27 December 2026 · Synthetic study closed

All three attempts used on generated pixels only. [Trial record](GEMMA-TRIAL.md) supersedes older quota notes. One same-day Free baseline replaces repeated five-minute checks. The second attempt read 6/6 raw fields in 2.375 s but local review withheld them. The third response failed the exact model ID check. Offline tests cover strict combined-name evidence, model diagnostics, UTC boundaries and the request cap. Production recognition remains unchanged. Future work should confirm the response model identifier using provider documentation and validate corroboration before any photograph study.

## 2.1 · 27 December 2026 · Cloudflare connectivity restored

Code `55c7b67` and `435628e`. [Updated study instructions](GEMMA-TRIAL.md) supersede earlier connectivity notes. Live read-only GETs confirmed the managed credential and exact model listing. Account analytics denied the daily total. Obtain a fresh dashboard reading before any synthetic inference. No hosted test yet. Keep the live site and customer photos out of this experiment.

Offline recognition handles multiline batch numbers, release years, age and proof. In a 375 × 812 Chromium test a generated label returned C923, 2023, 12 years, 112 proof and 56% ABV after manual confirmation. Valuation stayed empty. Correcting O/0 in the proof unit requires a matching printed ABV. Conflicting strength readings are withheld. Recheck on a physical iPhone. [CI for the scanner change](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52141125665).

## 2.1 · 27 December 2026 · Gemma trial and bourbon labels

Code `14b942a` and `d0a2f29`. Read [operator instructions, eligibility and results](GEMMA-TRIAL.md). The owner verified Workers Free, no payment method and model availability. No live inference or quota confirmation. The study now has a fixed server-side REST transport and interactive operator checks. No credentials in the client. Current obstacles are the blocked api.cloudflare.com host, unavailable authenticated transport, current UTC Neuron reading and per-crop clearance. No authorization retries. No changes to production.

[All three CI jobs passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52115453538). Local full suite, Pages rollback, simulated staging and preview lab passed. Three mocked CLI exchanges passed with fake credentials and intercepted fetch. A 48-photo replay preserved 11/31 first expressions after fixing duplicate OCR of Maker's Mark. Knob Creek Single Barrel Reserve now leads as a family only when age is unreadable. Tested batch, age, proof and release confirmation offline. Preview revision `0989841f3e6e5f8cfc2a` matched the non-loopback server. External HTTPS proxy denied CONNECT. Physical iPhone check remains open.

## 2.1 · 27 December 2026 · iPhone trial and Workers AI safeguards

Code `9d1cd78`, lab revision `143a40f4c8842bf1588e`. [All three CI jobs passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52079577717). Local test:all, lab, Pages upgrade/rollback and simulated staging passed. Lab restarted after workspace idle and served byte-identical HTML on the non-loopback interface. External HTTPS CONNECT from the workspace returned proxy 403. The owner-only portal and physical iPhone behavior need testing from the owner's device. No deployment.

### iPhone checklist

Use the private Cloud preview in Safari with the owner account. Reload once online. Sample inventory resets on reload. Try Add bottle with the camera and photo library. Compare an upright label, a rotated photo, glare and two related releases. Confirm the first suggestion before saving. Correct text or enter manually when unclear. Try scanning again offline after one successful online read. Check that the original photo stays intact. For a reproducible retail check enter 1792 Small Batch, 93.7 proof and 750 mL. Check the dated NC and VA cards and confirm the personal value is unchanged. Sample Reserve prices are fictional.

Reviewed producer links in the pinned catalog now distinguish DoubleWood 12 and Caribbean Cask 14 using the printed brand, expression and age. On the six [previously seen photos](VISION-ELIGIBILITY.md), DoubleWood moved from third to first, improving first-expression results from 1/4 to 2/4 assigned. Top three remained 2/4 and brands 4/6. This is a development replay. The actual mobile-sized Chromium photo input also showed DoubleWood first, left the name blank and applied it on tap. Do not substitute the direct JPEG benchmark for iPhone accuracy.

### Hosted study remains closed

No authorization retries, account changes, credentials, inference or image uploads. [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) lists 10,000 Neurons daily on Free. Gemma 4 26B A4B supports images and was absent from the paid-method list. Public limits do not prove account status. Confirm Workers Free, no paid route, model eligibility and today's Neurons used/limit with UTC timestamp via the coordinator. Use redacted values only. No subscriptions listing or admin grant needed.

The server-only [study](ops/cloudflare-vision.js) has no default transport. Its injected readQuota must supply trusted account and model evidence for each attempt, with checkedAt in UTC epoch milliseconds from the current UTC day, at most five minutes old and newer than the last result. Keep at least 100 Neurons available as an operational buffer. This is not a cost guarantee. Workers Free with no paid fallback is essential. Recheck immediately before each call. Only after verification use a scoped Gemma invocation tool or the [documented REST permissions](HOSTED-VISION.md) and api.cloudflare.com HTTPS access. That host is blocked here. Start with a synthetic crop, then at most two explicitly authorized label-only crops in the same study. No customer content. Stop on any error. Tests used fixtures only. Gemini stays disabled.

### Pricing

From v2 on Node 24 run `node --use-env-proxy ops/firecrawl-audit.js --live` for an on-demand, read-only check of the licensed public JSON and CSV. Both direct and previously captured Firecrawl Local inputs passed. Changed hashes stop the check for review. The check does not update the bundled feed, write to collections or schedule a worker. 256 records agreed, 354 retained observations across 212 listings, newest retrieval 22 November 2026. Zero secondary rows. All six additional Open Prices barcode queries returned empty USD results. Keep historical retail and MSRP separate from market estimates. No verified automated resale source.

## 2.1 · 27 December 2026 · Gemini terms and local recognition

[Decision, real photos and access details](VISION-ELIGIBILITY.md). Keep Gemini Developer API disabled for personal consumer use. No new permissions requested. Code `9208aac` handles upside-down photos and joined expression words. The 48-photo replay improved first-choice expression hits from 10 to 11 of 31 assigned. On six fresh photos four brands and one of four assigned expressions were correct first. No auto-fills. Next focus on sibling expressions and confirmed aliases. Local build, test:all, scanner lab, Pages and simulated staging passed. [All three CI checks passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52078590553). No hosted inference or production changes. Physical iPhone retest remains open.

## 2.1 · 27 December 2026 · vision benchmark and scheduling

[Study results, access checks and next steps](HOSTED-VISION.md) for [Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1#issuecomment-8115027613). Code `a23702e` and CI diagnostics `30af9c3`. On ten alternate views, first-expression matches among seven labeled examples were 1 for app OCR, 3 for MobileNet and 4 for ResNet. Both retrieval models missed all four first-choice cross-code expression tests. Keep local confirmation. The Firebase and Workers AI studies used simulated responses only. No hosted benchmarks, uploads, deployments, new resources or access changes. Published documentation supports two no-billing candidates. Review the exact terms redirects and verify account eligibility before any staged inference.

[All three GitHub checks passed at 30af9c3](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52077733851) including mobile WebKit and the official isolated Firebase emulators. Local build, test:all, test:pages and test:staging passed. An [earlier Chromium run](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52077411213) failed with a TypeError in test.js. Four consecutive local repetitions passed. Added phase diagnostics in place of dumping page text. No assertions were relaxed. Root cause remains unconfirmed. Pages and main stayed on `7d34feb`.

## 2.1 · 27 December 2026 · Firebase AI Logic and Firecrawl Local

Tested code `c4049b4` on `covert-social-v2.1`. Read [integration checks](INTEGRATION-CHECKS.md) for the live zero-credit Firecrawl Local audit, the offline Firebase AI Logic experiment, exact printed label review, real-photo results and remaining access needs. [All three CI jobs passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52075805565). Local npm run test:all, test:pages and test:staging passed. No deployment. No external inference. Neither the synthetic SDK responses nor the 204/212 generated exact text matches are live Gemini or photo accuracy results. On the 15-photo replay the new strict shortcut triggered zero times. The next study needs verified free model terms and a separate approved staging setup before any image transmission.

## 2.1 · 27 December 2026 · scanner and market review

Earlier checkpoint `329acd4` in [draft #2](https://github.com/thecovertsocial/thecovertsocial.github.io/pull/2). See [real-photo measurements and study restrictions](REAL-PHOTOS.md) and [price sources, permission drafts and background processing](MARKET-SOURCES.md). The 15 new photos gave 9 brand hits and 3 of 11 assigned expression hits. Retain confirmation. A new optional local focus control preserves the original photo. Use fresh samples for future tuning and review on physical iPhone hardware before considering release.

[All three checks passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52074260279), including mobile WebKit and Chromium offline scanning, the Firebase Auth and Firestore emulators, isolated rules and V1 coexistence. Local npm run test:all, test:pages and test:staging passed. An earlier browser run failed with a TypeError without a usable location. It did not recur on the last two CI runs or local retest. Retain diagnostic monitoring. Pages and staging checks simulated their origins. No live changes.

For a fresh isolated preview use Node 24 in v2, `npm ci`, `npm run build:lab` and `node serve-lab.js` for loopback. For the private Cloud portal set CODEX_PREVIEW_HOST to the assigned preview hostname without scheme or slash before starting. Run `node lab-test.js` in another shell. Reload clears the synthetic collection. Close old tabs and reopen after upgrades. Never serve the source tree or publish the private portal address. No permanent process is provisioned. The signed-out price watcher runs only with the standalone development backend. Gemini and Tavily have offline contract tests only. No authorization for provisioning, model calls, paid services or production changes.

## Earlier 2.1 checkpoint · 27 December 2026

Use `covert-social-v2.1` and the [recognition record](RECOGNITION.md) for [Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1). The work starts from the reconciled gift source. Version 2.0 remains live at `7d34feb`. The Pages artifact is separate from the development source. Never merge the source tree directly into the Pages root. The release-year prompt, offline OCR review, compatible retail references and worker retries are in `399fd2d`. [Both GitHub checks passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/52067704477). The independent brand and age check found 57/120 hits versus 58 for 2.0. Real low-resolution image recognition, an independent expression-level review, a physical iPhone pass and a permanent scoped research host remain open. The following preview notes are historical.

## Covert Social 2.0 · private preview handoff

**24 December 2026 update.** [Milestone 2](MILESTONE2.md) supersedes earlier network, model and Firebase research status below. It includes the live provider audit, previously unseen sample, signed-out worker test and local Qwen3. See [release and rollback gates](MIGRATION.md). No live migration or production deployment.

The accepted baseline was `cd28d6a`. Continue in `v2/` on `covert-social-v2`. The legacy root application remains on its original code. This is a development build, with no live account migration, deployment or Firebase connection. Use synthetic data only. There is no subscription or paid integration in this build.

## Covert Intelligence · 2026-12-23

The [researcher and Concierge handoff](INTELLIGENCE.md) covers the new work based on `59f51ba`, the CC BY 4.0 catalog, coverage, tests and operating limits. The packaged SQLite preview accepts name-only bottles, retains durable owner-scoped research and field evidence, and offers a private local intent classifier. The separate Firebase demo still requires brand. No cloud model is active. The public lookup adapters have synthetic response tests. Use **Redbreast 12** to exercise unattended research and **Four Roses** to exercise review. Recheck live access before claiming external data coverage.

## Barcode and authentication update

The mobile preview uses a six-character minimum and 256-character maximum, with no composition rules. Both app builds share validation with the SQLite service. Password managers, throttling, persistent sessions and single-use recovery are retained. Choose a longer unique password when possible. No Firebase project policy was edited.

See [the 40-product study](COVERAGE.md) for coverage and limitations. The built-in list contains 36 manually checked 750 mL references. Optional Michigan price books stay on the device. Run the live audit only after the three provider domains are applied to the active runtime. Public lookup tests in CI use intercepted responses. The production site and Google project remain separate.

## Start the packaged preview

Extract the archive, enter `preview/` and run `node server.js` using Node 24. The default server listens on loopback port 4173. The archive includes the compiled client, fonts, scanner, English OCR worker and language data. Running it needs no package installation or external OCR service. Use an isolated browser profile and create a test account. In Settings, generate a recovery code and store it privately. Enable offline editing only on a trusted device.

For the owner's mobile preview use the isolated port 3000 service. In Codex use **Edit Environment → HTTP Previews → 3000 → Apply to this chat**. After that, recheck environment status and run `CODEX_PREVIEW_HOST=<exact portal hostname> node preview.js` from the built app directory. Set the hostname only, without protocol, path or slash. Bind externally only for that owner-authenticated HTTPS portal. Without that variable the script listens on loopback. No public tunnel, public site, Firebase Hosting change or GitHub Pages change is needed. The host must be active. This computer did not supply the automatic wake launcher, so restart the server if it sleeps. Other people cannot use the owner's private portal for sharing tests.

## Develop and verify

Run from `v2/` on Node 24. Generated outputs are ignored. The regular SQLite client and static emulator client use separate directories and origins.

```sh
npm ci --cache /workspace/scratch/npm-v2
npm run build
npm audit
npm run test:all
npm run package
npm start
```

On another system use the normal npm cache. Set CHROMIUM to your Chromium or Chrome executable if needed. TEST_OCR=1 optionally enables and checks the older server-side Tesseract path for a synthetic test image. The app uses on-device OCR by default. The full suite generates a monochrome synthetic camera stream from a PNG without system video tools. Screenshots and databases are generated in unique temporary test folders. Copy wanted artifacts to persistent storage. Service worker versions include the client and worker source hashes. Rebuild after changing code, close older tabs and reload.

- `npm test` runs the browser, API, synchronization, offline and recovery suites using ephemeral databases on loopback ports 4189, 4191 and 4195. This includes the full sample and provider contract checks.
- `npm run test:gallery` runs the camera, layout and accessibility checks and saves screenshots on port 4194. It never seeds a real database. All gallery names, artwork, amounts and ratings illustrate test fixtures.
- `npm run build:firebase` builds a separate, loopback-only static client. See [Firebase compatibility](FIREBASE.md) for setup, rules and testing.
- `npm run package` prints the SQLite runtime archive path. No personal inventory, session, reset code or private key belongs in this archive. The source archive contains the tests, workflow and build instructions.
- [Regression report](REGRESSION.md) records results, explicit limitations and the iPhone checklist. [Catalog and prices](CATALOG.md) records provider evidence and privacy decisions.

## Design and data

The private collection uses warm ivory, charcoal and amber, local Manrope and Fraunces fonts and a decorative generated lounge image. An illustrated bottle with an initial represents a missing photo. None of these illustrations identify a specific real product. Mobile navigation, search, filters, list/grid, wish list and the editor share the same inventory. Insights counts in-stock quantities. Estimated change includes only bottles with both amounts. Hidden card values are a display preference, not a permission setting.

The SQLite preview is self-contained. DB_FILE selects an absolute private path outside the web root. By default it uses .covert-preview.sqlite under /workspace/scratch or the home directory. The phone script uses .covert-phone-preview.sqlite instead. Each server handles accounts, session hashes, versioned inventory and grants in one SQLite file. The DB is not encrypted by the app. For complete server backup, stop the server, secure a copy of its database and test restoration elsewhere. JSON is the portable inventory backup. It does not contain accounts, permissions, browser preferences or user-imported reference catalogs.

- Passwords use salted scrypt. The preview uses 30-day HttpOnly SameSite Strict sessions, Secure on the HTTPS portal. Rate limits are in memory. It does not verify email ownership. An authenticated user must confirm their current password before creating a random one-time recovery code. It supersedes prior codes, expires in a year, and only a hash is stored. Reset invalidates previous sessions. An operator can still privately issue a 15-minute code after independent identity verification using `node server.js reset <email>` with the same DB_FILE. Never log or share a real code.
- Managers can read, edit, restore and export the entire shared inventory. The owner alone issues links and revokes access. Invitations last 24 hours and work once. Guest links last 30 days. A guest can read a strictly projected collection while the token is valid. Revocation blocks subsequent server reads. Already seen information and downloads cannot be remotely erased.
- Offline copies are unencrypted, opt-in and owner-only. Session expiry requires reauthentication to resume server writes. Use one account per private browser profile. Resolve pending changes before sign-out. Device loss, browser storage eviction and clearing site data can destroy unsynced work. Export a JSON backup before major changes. Do not enable this feature on a shared device.

## Release gate

Keep the SQLite preview private. Before considering a live rollout, require successful Google emulator authorization tests, verified recovery delivery, an isolated real-device evaluation, provider and image-rights checks, a restored backup rehearsal and approval for the exact production plan. Do not use the demonstration rules as a replacement for existing Firebase rules. No production deployment is authorized.
