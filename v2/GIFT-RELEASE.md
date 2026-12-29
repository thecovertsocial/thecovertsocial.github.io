# Covert Social 2.0 release

## Production live · 26 December 2026

[Open Covert Social](https://thecovertsocial.github.io/). The owner approved the exact static commit `7d34feb`. A direct fast-forward from `70461f1` published it on `main`. [GitHub Pages deployment](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51996701883) and [live verification](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51997028080) passed. The public HTTPS root and 34 runtime files match the approved release. Desktop and mobile Chrome verified signed-out startup, service worker activation, offline lock, reconnection and guest access denial without a token.

See the [release record and rollback instructions](PAGES-RELEASE.md) and [Version 1.3 website recovery copy](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/v1.3-recovery). No Firebase, billing or customer data changes were made. Production checks used no customer accounts or guest tokens. The staging and preflight notes below are historical.

## Firebase review complete · 26 December 2026

Avery confirmed the physical iPhone pass and approved the interface and functionality. [Release and rollback record](PAGES-RELEASE.md) supersedes the remaining staging checklist below. [Both CI jobs passed](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51961383733) on `92ab6e8`. The [static candidate](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/covert-social-pages-rc) is `7d34feb`, based directly on the live 1.3 commit. The [recovery tag](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/v1.3-recovery) and reverse commit were verified. The production registration, sign-in provider, authorized domain, billing status and active policy were checked read-only. The temporary session was closed. The release record describes the remaining client responsibilities for sharing and deleted records. [The extended security and compatibility checks passed both jobs](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51994597803) on `5e633e9`. The static candidate was unchanged by those tests.

## Hosted staging is live · 25 December 2026

**[Open Covert Social staging](https://covert-dev-gift.web.app/)** in Safari. The website is publicly reachable and uses a separate account system. Use a new test account, a unique test password and synthetic inventory only. Keep real account credentials, backups, photos and customer information out of staging. Do not send anyone an invitation or guest link containing real information.

The [release runner](ops/gift-spark.js) published only the reviewed Firestore policy and static Hosting files to `covert-dev-gift` from `1650756` (application code at `bec0188`). It checked project identity, Spark billing disabled with no linked account, registered app, password sign-in, default Hosting site and the Standard database in us-east4. The original deny-all policy was replaced on staging only. The retrieved active rules matched [the reviewed file](gift-staging.rules) before and after Hosting publication. The [rules review](ops/gift-rules-audit.json) and [official emulator run](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51803559867) cover staging. Independent human sign-off and a production rules decision remain separate.

The HTTPS root returned 200. All 29 hosted files matched the local build byte for byte. The site sent the configured frame, referrer, MIME, camera and cache headers. Chromium checks at 375 × 812, 820 × 1180 and 1440 × 900 showed the sign-in screen without horizontal overflow. All three activated the service worker, cached 29 public requests, showed a locked screen offline without a session and returned to sign-in on retry.

The first hosted two-account run passed registration, Redbreast 12 completion, save and reload, a trusted offline edit, reconnect, JSON backup, guest privacy, manager join and quantity sync, both revocations, deletion and account cleanup. Each successful run intentionally leaves synthetic Firestore records including a tombstone, a consumed invitation and a locked membership pointer. No bulk operations or production reads were used.

### Hosted test evidence

**[GitHub Actions run 51806510293](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51806510293) passed both jobs on [`cb42cdc`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/cb42cdc52914fb273fc482838fb2c7f274c2db16).** This included the dependency audit gate, browser regressions, authorization tests on the official Firebase emulators, V1 and gift client interoperability, and the expanded two-account workflow. Local staging configuration rejection and policy identity tests also passed.

The expanded [browser test at `cb42cdc`](https://github.com/thecovertsocial/thecovertsocial.github.io/blob/cb42cdc52914fb273fc482838fb2c7f274c2db16/v2/gift-browser-check.js) passed first on loopback with the Auth emulator and Hidane, then on the unchanged HTTPS site with real staging Auth and Firestore. The second hosted run repeated the identity, billing, policy and HTTPS checks in test mode without redeploying. All four disposable Auth accounts across the two hosted runs were removed. The temporary CLI session was closed and its local storage removed. No persistent admin credentials were created.

| Area | What passed on the staging website |
| --- | --- |
| Collection | A 375 px owner registered, matched Redbreast 12 to Midleton Distillery and 80 proof, saved a private note and reloaded. An unrelated 1280 px account started empty. |
| Offline | After a trusted-device restart offline, a generated UPC-A image matched Eagle Rare 10 Year, 750 mL. An offline favorite synced on reconnect and survived reload. Signing out locked the offline vault. |
| Sharing | The new guest link opened without signing in. The underlying public Firestore snapshot omitted the note, price, valuation, photo, quantity, location and custom fields. An invited manager changed quantity and the owner saw it. Revoking the manager and guest blocked open views. A guest reload and a new anonymous document request also lost access. |
| Recovery | The downloaded Excel worksheet contained the expected name and note. Restoring the original JSON reversed the quantity change. A fresh export after reload matched the complete original record. After deletion the same restore was rejected and the inventory stayed empty. |
| Web app | A disposable regular Chromium profile reported no manifest or installability errors. At 375 px, automated axe scans of sign-in, registration and reset found no violations in the tested WCAG rule sets. These checks cannot certify Safari, actual installation, assistive technology or email delivery. |

### Original staging checklist

1. On iPhone, open the [staging URL](https://covert-dev-gift.web.app/) in Safari, use **Share → Add to Home Screen** and enable **Open as Web App** if offered. Check standalone relaunch, autofill, keyboard, camera permission, a physical barcode, label rotation, offline OCR, sleep, reconnect, update and reinstall. Use a dedicated test mailbox for the actual recovery email. No live email was requested by automation.
2. On two physical devices, verify sync, simultaneous edits, invitation and guest QR scanning, open-view revocation and a backup. The earlier iPhone camera result was on a prior build.
3. Keep this rehearsal limited to synthetic data. Open registration consumes free quota. Owners and managers are trusted publishers. A projected guest snapshot does not constrain an authorized publisher who deliberately chooses other fields. Review the [policy limitations](ops/gift-rules-audit.json), production compatibility, Spark headroom, private backup and rollback procedure in [MIGRATION.md](MIGRATION.md) before seeking separate production authorization. The staging exercise did not authorize a production release.

### Earlier checkpoints

The following dated entries record progress. Pending network, CLI and staging deployment items in those entries are resolved. Do not repeat deployment for physical testing.

## Staging network restored · 25 December 2026

The active Cloud network now includes the requested Firebase hosts. The management API responded with HTTP 401 to an unauthenticated request. Both the shell and Chromium reached the correct HTTPS Hosting origin with HTTP 404 before publication. The CLI could contact its interactive sign-in service after using the Cloud trust certificate. The release runner checks browser HTTPS access before writes. On proxied Linux, it uses certutil to initialize a disposable browser trust store from the configured Node CA. No system trust or browser security settings are changed.

[Actions run 51803559867](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51803559867) passed both jobs on [`bec0188`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/bec018867ec347a6c59508451ebed368f9417d75), including the staging-policy emulator run and two-account browser workflow. All 14 network destinations returned HTTPS responses. The Firebase CLI now reaches the login prompt in the Cloud desktop. Authentication is user-mediated. No session information belongs in this document.

**Still pending at this checkpoint** — A user-mediated Firebase CLI login, live verification of the project and Spark status, publishing the pinned staging policy and site, and the hosted synthetic browser run. The earlier network-denied result below is historical. No production access or paid feature is involved.

## Hosted staging update · 25 December 2026

**Deployment blocked before any remote writes.** [Actions run 51650019063](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51650019063) passed the browser and official Firebase jobs on `e747223`. Both the original V1 client and the gift client ran against the separate [staging rules](gift-staging.rules). The [security checklist assessment](ops/gift-rules-audit.json) documents remaining limitations. This is an engineering review against the coordinator's independent contract description and Google emulator checks. No second human sign-off is claimed.

The fresh Cloud instance still enforces the old allowlist. The management API and staging site both failed at the outbound proxy with HTTP 403 even after a sandbox retry. The CLI reported no login. The restricted draft (revision 4) preserves existing domains and requests only the project site, login, verification, deployment, Auth and Firestore endpoints. Apply it to this chat before attempting OAuth. Never send a login code, key, credential file or token through chat or GitHub.

The [gated release runner](ops/gift-spark.js) checks the exact project, free billing state, web registration, email/password configuration, default site, Standard database in us-east4 and active rules. It permits only the console's deny-all policy or the pinned reviewed version. Each deployment repeats the gates. The runner isolates CLI configuration and generated assets, deploys only Firestore rules followed by Hosting, then runs the [two-account browser scenario](gift-browser-check.js). GitHub never deploys or receives Firebase credentials.

**Verification to date** — Local negative gate tests passed. The new two-account scenario passed on loopback with the Auth emulator and Hidane. It exercised signup, local matching, trusted offline edits, reconnect, JSON export, guest privacy, desktop manager sync, revocations, tombstone deletion and self-deletion of disposable Auth accounts. A staging run intentionally retains synthetic Firestore tombstones, a consumed invitation and a locked membership pointer. No bulk cleanup or database export is used. A failed run can leave extra synthetic records. No live check, live email reset, hosted URL or physical iPhone pass is claimed.

### Latest verification and next action

[Actions run 51796715975](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51796715975) passed both jobs on [`63cc548`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/63cc548a4df00acb4e30c2d4e78f8b238f35a456). Google’s official emulators enforced the staging policy during the two-account scenario, including Auth account cleanup. The branch also passed the V1 interoperability checks, negative authorization cases, configuration rejection tests, compiled HTTPS simulation and existing regression suite. A separate local simulation of the CLI verified the order of the two release commands and stopped before each simulated write when billing changed. Live Google API responses, OAuth, hosted writes and device tests remain outstanding.

**Environment owner** — In Cloud settings, apply the restricted network draft to this chat, then save and publish it. The setup tool cannot publish it. Keep the existing allowed destinations. The 14 additions in the draft serve the following purposes.

| Use | Exact hosts |
| --- | --- |
| User-mediated CLI sign-in and refresh | `accounts.google.com`, `auth.firebase.tools`, `www.googleapis.com` |
| Project, web app, permissions, API state and billing checks | `firebase.googleapis.com`, `cloudresourcemanager.googleapis.com`, `serviceusage.googleapis.com`, `cloudbilling.googleapis.com` |
| Rules, Hosting release and asset upload | `firebaserules.googleapis.com`, `firebasehosting.googleapis.com`, `upload-firebasehosting.googleapis.com` |
| Auth, Firestore and HTTPS browser run | `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, `firestore.googleapis.com`, `covert-dev-gift.web.app` |

**Release operator** — After network access is verified, use an interactive terminal for the Firebase login. From the tested `v2/` checkout with Node 24, lockfile dependencies and Chromium, the command below starts a temporary CLI session. The operator must have permission to inspect billing status and staging metadata, and release the reviewed rules and Hosting assets. The `release` argument authorizes staging writes and synthetic testing. Use `check` for a read-only preflight or `test` to repeat synthetic writes on an already released site. Run only on an authorized staging machine. Keep the login private. The script uses temporary CLI storage, requests logout on exit and removes that temporary session. No CI login or service-account key.

```sh
npm exec --yes --package=firebase-tools@15.14.0 -- sh ops/gift-session.sh release
```

The runner checks `covert-dev-gift` before either deployment, never accepts another project, and refuses unfamiliar active rules. Any policy mismatch, unexpected site, linked billing or unverifiable state stops the release. If rules succeed and Hosting fails, verify the observed policy before retrying. Never substitute a production project or overwrite intervening changes. The site hostname in the allowlist is an intended destination, not evidence of a deployed site.

**Physical iPhone acceptance after HTTPS passes** — Use fresh test accounts. Test Safari sign-in, password autofill and actual recovery mail with an authorized test mailbox. Install via Add to Home Screen and relaunch standalone. Check keyboard, safe areas, camera permissions, a real UPC and label photo, rotation, offline OCR, sleep and reconnect. Edit on a second device, confirm sync and a conflicting edit, validate the backup, scan both kinds of QR code, and verify open-screen revocation. Test an interrupted update, completed update, reinstall and sign-out. The earlier camera smoke test covers only the prior build.

## Hosted staging work · 24 December 2026

The coordinator's [Spark setup](#coordinator-staging-setup--24-december-2026) supersedes the project request below. Work is confined to `covert-dev-gift`. **No deployment yet.** The CLI reported no authenticated session. The Cloud proxy returned HTTP 403 before reaching the Firebase management API and staging origin. A restricted network draft is saved for the environment owner. No keys or login codes are required in GitHub or chat.

A new [staging policy](gift-staging.rules) and rules-only [deployment configuration](gift-staging.json) are ready for emulator review. The CI workflow exercises both the original compatibility fixture and the new policy in the isolated emulator, including old and new client interoperability. Do not deploy the fixture. Await test results, authenticated target verification and a fresh no-billing check before each deploy.

## Previous decision · 24 December 2026

**Ready for an isolated hosted rehearsal. Production release remains on hold.** The tested application commit is [`b9f371f`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/b9f371f5368e7fe9591080e1c9c1117eb109c571). [GitHub Actions run 51639000411](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51639000411) passed both the browser and Firebase jobs. This branch contains the static build and staging configuration template. No staging site or permanent live URL was provisioned.

**Next decision for the coordinator** — Authorize an existing separate, zero-billing Spark project for hosted testing or arrange one through the owner. Use only synthetic accounts. The remaining checks are listed under [Release gates](#release-gates). No paid AI, auction feed, permanent server or live account access is needed for these checks. Leave the existing website, Firebase rules, production users and main branch untouched.

## Original coordinator brief

1. Keep the current production client and its URL in service until the replacement is tested. The accepted Node preview and Firebase loopback build are not deployable production clients.
2. Prepare a static staging build using **a separate, authorized Firebase Spark project**. Preserve the V1 bottle document wrapper and UID, never rewrite existing records merely by loading, keep tombstones and unknown custom fields. Avoid database credentials in Git, browser bundles, logs or chat.
3. Compare actual deployed V1 rules to the staging adapter. The original guest publication uses a stable token and has no mandatory expires field; the V2 demo rotates links and adds expiration. V1 invites last seven days and may coexist; its join flow requires an empty, unlinked personal collection. Preserve existing links, revocations and permission boundaries. Do not replace production rules with the prototype. Verify old-client and new-client sync on synthetic records.
4. Offer the polished core app first, with collection, filters, camera/barcode, offline edits, backups, ownership, sharing and guest privacy. Keep unavailable background research/inference off and label pricing evidence accurately. Do not require an always-on service for core functions.
5. Validate the staging artifact on physical iPhone, recovery, camera, installed PWA, two-device sync, guest linkage, data counts, safe deletes and rollback. Before any production release, obtain explicit approval for the exact deployment and authenticated project; prepare and verify backups per MIGRATION.md. No billing.

## Progress updates

Commit test evidence and new blockers to this document or a linked report so the coordinator can retrieve it directly through GitHub. Avoid requiring the owner to transfer chat transcripts. The gift-release branch is the isolated integration target until release gates are met.

## Coordinator verification — 2026-12-23

- Owner accepted the visual design and reported that the camera works on his iPhone. This is a manual camera smoke test, not full real-device scanner or installed-PWA acceptance.
- The gift-release build at `dc197085da5706a58d54bfd496001ac32048da32` passed both browser and official emulator jobs ([Actions run 51495116302](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51495116302)).
- The existing Firebase project was inspected read-only in its authenticated console. Spark ($0/month) is active. No production data, deployed rules, settings or billing were changed.
- The deployed permission model supports the established V1 document envelope and tombstones; guest publications have only owner, rows and updated fields and use the legacy token; owners and invited managers can manage showcases. Membership creation and invite consumption require the existing atomic join transaction; invitations can coexist and last seven days. The proposed demo-only invitation pointer and research sidecar paths are not authorized by the current rules. The live rules cannot be replaced with the prototype. Keep default behavior compatible with V1 and gate all experimental research/inference off until separate authorization and hosting exist.
- Priority: a polished collector-first static staging client, on a separate Spark project or in the emulator with synthetic data. Prove old and new client interoperability with a fixture reproducing the legacy permission model. No automatic production migration, no paid APIs, no credential creation or real database writes. Report next steps and precise remaining blockers here instead of requiring chat transcript transfers.

## Engineering handoff · 24 December 2026

**Status** — Core gift candidate implemented in isolation from branch tip `55d545f`. The implementation and test results below update the original task list above. No production access, application changes at the repository root, deployment, project creation, customer data, paid service or new credentials were required. Use the gift build below. The older Node preview and Firebase research demo have separate data and permission models.

### What changed

- A static, installable client uses Firebase Auth and Firestore with the existing UID, the V1 `users/{owner}/bottles/{id}` document shape, unchanged extension fields, transaction preconditions and irreversible tombstones. Opening a vault issues no record writes. A pre-existing shared pointer resolves to its owner only with matching manager membership and code. Revocation locks access. No new collection paths, research service, cloud assistant or secondary pricing service are needed.
- Guest links retain the V1 `guest.html#token` form, original token and `{owner,rows,updated}` snapshot. Owners and managers can republish, view the QR or revoke. Guest rendering uses an explicit field list. An opt-in owner device copy supports offline edits and three-way reconciliation. Guest payloads and manager inventories stay outside the offline store.
- Single-use invitations coexist for seven days. The app checks an empty personal collection and no existing link before the V1 three-document transaction. No invitation pointer or invitation-list query is needed. As in V1, the empty-collection check is a client precondition. Firestore rules cannot count arbitrary sibling documents transactionally. A simultaneous edit from another device must be avoided during a join.
- A local Web Worker checks a pinned catalog of 12,473 spirits, alongside 36 checked barcode references. Exact matches can fill empty fields in the editor before Save. Ambiguous labels require a selection. A brand is required for V1 compatibility. No mass enrichment on load. Data sources, study limits and photo terms are in [MILESTONE2.md](MILESTONE2.md). Optional live barcode checks use the existing public adapters.
- Real-time listeners replace full collection polling. The app has relative asset URLs, versioned caches scoped to the install path, Apple touch icons, standalone launch metadata, and a static guest entry point. Service worker updates wait for open clients to close. The worker caches public files only. Existing V1 IndexedDB and the V1 application are left alone.

### Reproduce without a live project

Use Node 24, Java 21, Python 3, Chromium and the v2 lockfile. From `v2/`, run `npm ci`, `npm run build`, `npm run test:all`, then `sh gift-check.sh`. Set CHROMIUM to the installed browser path if necessary. The last command builds `gift-dist/`, serves only that directory at a subpath, and runs the contract and interoperability tests on loopback. It selects `demo-covert-gift`, ports 9298/8398 and the independent [compatibility fixture](gift-compat.rules). The original V1 HTML and sync logic are served from an ephemeral test server. Only the SDK loader, emulator configuration and service-worker warm-up are adapted in memory. Both clients use the installed Firebase SDK. This does not establish behavior of the historic CDN binary or the exact deployed rules.

### Local test record

- Passed the existing 21 regression groups, including inventory, sharing, offline merge, recovery, JSON/Excel, barcode decoding, simulated camera, accessibility and the collector-first gallery. The dependency audit reported no vulnerabilities.
- Passed the additional gift integration with the official Auth emulator and Hidane as the Firestore protocol stand-in. The V1-created account, nested custom field and existing guest token survived use in V2. Initial V2 login and reload left the original document and update time unchanged. V1 received a V2 favorite. Its quantity change from two to four arrived through V2 live sync. A first test raced V1's IndexedDB commit. The test now waits for the actual persisted baseline and verifies the cloud value.
- Also passed device-side Redbreast 12 completion, ambiguous Four Roses, preserving a manual correction, barcode matching, guest projection, manager publication, two valid invitations, manager and guest revocation, offline restart and queued save, JSON backup, stale restore refusal, email reset and replay denial. Synthetic browser traffic was confined to loopback. Hidane cannot enforce rules. Google emulator verification is recorded separately in Actions.

### Final verification · 24 December 2026

| Check | Result and limitations |
| --- | --- |
| [First implementation](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51637520953) and [hardened candidate](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51639000411) | Both jobs passed on each code commit. GitHub ran Google’s Auth and Firestore emulators, including the [gift permission tests](gift-rules-test.js) and [V1/V2 browser scenario](gift-test.js). These exercise a synthetic contract fixture inferred from the existing clients and coordinator review. They do not certify the exact deployed rules. |
| Core regression | 21 groups passed locally. The audit returned zero known vulnerabilities. Mobile, tablet, desktop, accessibility, export, recovery, simulated camera and the 19-screen gallery were included. The gift client also decoded an Eagle Rare UPC image from an offline restart. |
| Sharing | An already-open guest view received a republished list, hid it offline, recovered on reconnect and cleared on revocation. A new manager appeared for the owner without manual refresh. Manager revocation locked the open manager session. The classic client and gift client exchanged edits while preserving the nested test field. |
| Identification | Exact Redbreast 12 completion, ambiguous Four Roses, manual corrections, cancellation of conflicting suggestions, Buffalo Trace barcode and offline scanning passed. Results are label suggestions for review. The catalog does not provide universal identification, current valuations or guaranteed photographs. |
| Staging bootstrap | A test reproduced a rejected configuration caused by serializing a derived Auth domain. The build now writes exactly the three public client fields and derives the domain in the browser. `npm run test:staging` intercepts all requests locally. Both supported HTTPS origins reached sign-in. An unexpected hostname, HTTP, a different project, invalid types, extra keys and malformed input were rejected. The test also checks error redaction. No hosted login or live email delivery is claimed. |
| Static hosting | With placeholder identifiers, the local Firebase Hosting emulator served all 30 tested paths byte-for-byte. MIME types, referrer policy, frame protection, camera permissions and cache headers were checked. Source files, the rules fixture, .env and package metadata returned 404. [gift-hosting.json](gift-hosting.json) has only a Hosting section and publishes only the generated staging directory when explicitly used. No deployment was run. |
| Performance and network | Deferring scanner and QR code libraries reduced the main, uncompressed JS file from about 571 KiB to 74 KiB. Firebase is a separate chunk. The full offline installation remains about 8.8 MiB including OCR. On disconnect, Firestore WebChannel attempted a connectivity GIF. The browser now blocks it by content security policy. The local browser test rejects any external traffic and distinguishes that browser-blocked image attempt. |
| Offline upgrade rehearsal | Passed on mobile-sized Chromium in a separate two-build test. An interrupted install left the old shell active. Forcing HTTP 503 on catalog.bin reproduced the interruption. After reconnect and retry, all 28 emulator assets finished installing. The previous form stayed open until the tab closed. The next offline launch and reload used the new version, removed the obsolete scoped cache and kept an unrelated cache. This additional smoke test and the Hosting emulator smoke test above were local, outside Actions. |

### Hosted staging handoff

- In the separate reviewed Spark project, confirm email/password Auth, Firestore access controls and quota. The development ID must match the staging allowlist in [gift-config.js](gift-config.js). Public web identifiers select a project. They do not authorize access. Verify all three against that project's web app before use. Never substitute a service account. A Hosting URL is reachable by anyone who knows it unless separate access controls are in place.
- Run the commands under [Reproduce without a live project](#reproduce-without-a-live-project). Then supply the external client file described below to `npm run build:staging`. Check that the project and target match. Use only `gift-staging/` with the isolated Hosting configuration for an authorized rehearsal. Do not upload the repository, the emulator build, placeholder project values or a database backup.
- On iPhone, open the approved HTTPS address in Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**. Launch from the new icon, sign in with a synthetic account and leave it connected for initial caching. Enable the offline copy only on a private device. After testing an update, allow the download to finish, close all tabs and the installed app, then relaunch. Verify that an interrupted update keeps the previous version usable until a successful online retry.

### Release gates

1. The isolated emulator is sufficient for current development. For hosted staging only, an authorized separate Spark project with a staging-only Auth configuration, independently reviewed rules, and a matching Hosting site is still required. `npm run build:staging` requires GIFT_WEB_CONFIG pointing outside Git to JSON with only the Firebase public web client fields projectId, appId and apiKey. The build accepts only `covert-dev-*` IDs and checks the matching HTTPS hosting origin. It writes ignored `gift-staging/`. No service account, admin credential, production fallback, or hosting change is included.
2. Preserve the existing live hostname, app scope, guest route, Firebase project and UIDs at any later authorized production switch. Review the exact deployed rules against the contract fixture, unknown legacy fields, active links, revoked memberships, locally unsynced V1 bottles and Spark headroom. Never publish the emulator fixture over live rules. Do not point the current development builds at production.
3. The owner already confirmed the camera on iPhone. Still verify a real installed staging PWA in Safari, reset email delivery, reinstall/update, camera and OCR after install, two physical devices, offline reconnect, guest QR and revoked access. Preserve private recovery copies, rehearse rollback per [MIGRATION.md](MIGRATION.md), then obtain separate approval for the exact production change. ML hosting and secondary-market data are optional and do not gate core release.

## Coordinator staging setup · 24 December 2026

The owner authorized an isolated free project for Covert Social 2.0. The coordinator created **Covert Dev Gift** (`covert-dev-gift`) via Firebase Console. It is confirmed on Spark ($0/month), with Google Analytics and Gemini disabled. A staging-only web app is registered. Its default Hosting site is selected but has no deploys. Email/password Auth is enabled. A Standard-mode default Firestore database has been created in us-east4, matching V1's region, with deny-all initial rules and no records or paid backup schedule. The original project, accounts, rules and site were not changed.

Next implementation task: obtain Firebase CLI authorization through an appropriate user-mediated login if needed, scope all commands to `covert-dev-gift`, retrieve its public web config from the registered app (never store admin credentials in Git), and build the hosted candidate. First write and emulate independently reviewed **staging-only** rules matching the intended app contract; do not deploy the emulator fixture unchanged. Verify the staging project ID and no-billing plan on each deployment gate. Deploy only the reviewed staging rules and generated Hosting assets. Run synthetic end-to-end checks on the actual HTTPS URL; report exactly what remains for physical iPhone testing. No production access, no paid services, no persistent admin service-account keys, no data migration. Cloud Shell was unavailable in the coordinator's browser, so authenticated CLI deployment is still outstanding.
