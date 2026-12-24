# Gift release candidate — collector-first

Source milestone: `7545761`. The modern preview design is accepted. This branch keeps its styling and prioritizes collection utility. Tasting suggestions are not featured in the main UI; tasting fields and existing backend behavior remain compatible. No changes to the live site, Firebase, production user data, billing, or permanent background hosting are included.

## Next release tasks (not completed)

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

**Status** — Core gift candidate implemented in isolation from branch tip `55d545f`. This section supersedes the original task list above. No production access, application changes at the repository root, deployment, project creation, customer data, paid service or new credentials were required. Use the gift build below. The older Node preview and Firebase research demo have separate data and permission models.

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

### Release gates

1. The isolated emulator is sufficient for current development. For hosted staging only, an authorized separate Spark project with a staging-only Auth configuration, independently reviewed rules, and a matching Hosting site is still required. `npm run build:staging` requires GIFT_WEB_CONFIG pointing outside Git to JSON with only the Firebase public web client fields projectId, appId and apiKey. The build accepts only `covert-dev-*` IDs and checks the matching HTTPS hosting origin. It writes ignored `gift-staging/`. No service account, admin credential, production fallback, or hosting change is included.
2. Preserve the existing live hostname, app scope, guest route, Firebase project and UIDs at any later authorized production switch. Review the exact deployed rules against the contract fixture, unknown legacy fields, active links, revoked memberships, locally unsynced V1 bottles and Spark headroom. Never publish the emulator fixture over live rules. Do not point the current development builds at production.
3. The owner already confirmed the camera on iPhone. Still verify a real installed staging PWA in Safari, reset email delivery, reinstall/update, camera and OCR after install, two physical devices, offline reconnect, guest QR and revoked access. Preserve private recovery copies, rehearse rollback per [MIGRATION.md](MIGRATION.md), then obtain separate approval for the exact production change. ML hosting and secondary-market data are optional and do not gate core release.
