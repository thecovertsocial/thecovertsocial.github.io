# Firebase compatibility and architecture decision

**Recommendation** — keep SQLite for the isolated phone preview. Prefer the existing static hosting and Firebase Auth plus Firestore model for the eventual app, subject to authorization tests, free quota checks and explicit approval. No live project is configured. Neither runtime requires a new paid service for local testing.

| Concern | SQLite preview | Static Firebase development build |
|---|---|---|
| Hosting | A running Node 24 process, writable private disk, backup and HTTPS access are required. Static hosting alone cannot provide this. | Compiled static files. Auth and Firestore are separate services emulated on loopback. No Node API needed at runtime. |
| Identity | Independent password and session store. Self-service recovery requires a saved code. Operating email verification and account migration would create new work. | Firebase UID, persisted browser auth and Firebase password reset links. No export of V1 passwords or hashes required for a future same-project client. |
| Sync | One revision-checked document per owner. Maximum 20,000 records, 31 MB including photos. Polling skips data when unchanged. | V1-compatible per-bottle documents and transaction checks on changed records. Conservative limits of 850,000 bytes per changed record, 400 changes and 8 MB per transaction. |
| Sharing | Multiple live links and managed memberships. Owner-only grants. | V1 paths with a single current snapshot, a single outstanding invite and a shared pointer. Owners may switch between personal and managed vaults. Publishing again rotates the guest link. |
| Cost control | No costs for local testing. Always-on infrastructure and authentication operations would be new responsibilities. | No spend for emulation. V1 compatibility reduces ongoing maintenance. Do not assume production quota suffices. Full collection polling in this demo needs incremental listeners or revision checks and a read/write budget before adoption. |

## Isolation and data contract

The target is a Standard-edition Firestore emulator in native mode. No production database enumeration, login, secret access, project selection, deploy or migration was performed. The separate build accepts only localhost or 127.0.0.1. It hardcodes the non-live project `demo-covert-social`, connects both SDKs to loopback and has no live fallback. Browser tests flag unexpected outgoing HTTP requests. Never publish the demo build as a working hosted backend.

- `users/{uid}/bottles/{id}` stores the V1 `{record}` wrapper. Deletion writes `{record:{id,deleted:true}}`. Writes reread touched documents inside the transaction, reject changed baselines, and skip unchanged records. A reviewed recovery of an edited, remotely deleted bottle creates a new ID. A stale bulk restore cannot overwrite tombstones.
- Invitations, membership and the shared pointer use `invites/{code}`, `users/{owner}/members/{uid}` and `users/{uid}/shared/current`. The local build also tracks the active invitation at `users/{uid}/sharing/invite`. Guest snapshots use `users/{owner}/guest/current` and `guestViews/{token}`. Expiry metadata and actor restrictions require review against any future live rules. The guest client receives a projected snapshot, not a query over private records.
- `firestore.rules` is an **unverified prototype**. Authenticated owners and managers can access inventories. Guests may get a single unexpired snapshot by opaque link. They cannot list guest views. Rules cannot independently classify arbitrary text that a user places in a public field. The prototype restricts bottle keys and does not guarantee support for every historical extension. A full rules audit, validation of nested fields and migration rehearsal are required before any adoption.

## Test recipes

Install the lockfile, then run `npm run build:firebase`. Serve `firebase-dist` at loopback port 4193, for example with `python3 -m http.server 4193 --bind 127.0.0.1 --directory firebase-dist`. Never serve the repository root as the V2 client.

Preferred verification uses Java 21, the compatible Firebase CLI and a permitted official emulator download. Run from `v2/`.

```sh
npm run test:rules
npx -y firebase-tools@15.14.0 emulators:exec --project demo-covert-social --only auth,firestore "node firebase-test.js"
```

In this environment the network proxy denied the official download at `storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.20.4.jar` with HTTP 403 Domain forbidden. Java 21 is installed. CLI 16 requires Java 25 for Firestore, so the rules command uses CLI 15.14.0. The CLI 16 Auth emulator worked without Java. Google's ESLint parser accepted the prototype syntax. **Official emulator tests passed on the GitHub-hosted runner.** [Run 50555735864](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/50555735864/job/155994619034) passed both the security rules suite and the full static browser integration with Google Auth and Firestore emulators. This is evidence for the tested paths only. The bundled rules test targets a separate local port 8298 and checks grants, denials, invite replay, revocation, tombstones and guest privacy. The public-branch workflow includes that check.

For the actual fallback test here, use separate local terminals for these commands with the static server running.

```sh
npx -y firebase-tools@16.0.1 emulators:start --project demo-covert-social --only auth
node_modules/.bin/hidane --host 127.0.0.1 --port 8198
npm run test:firebase
```

Only synthetic data is safe here. Hidane 0.7.0 is a third-party protocol substitute without Google Security Rules enforcement. The browser suite passed account creation and persistence, the V1 data path, shared access and revocation in the client, guest publication, deletion tombstones, a captured reset link, one-time use and new-password login. No real email went out. Auth emulator output can contain test reset links. Keep its logs private.

Minimum permission to rerun Google's enforcement test locally is outbound HTTPS to `storage.googleapis.com` for the stated artifact. Do not grant access to production Firebase. A Firebase MCP server is unnecessary for these tests. The embedded SDKs, pinned CLI, Playwright and rule parser provided local coverage without giving a connector account access.

## Milestone 2 worker runbook

The research service is an independent Node 24 process. It requires no open browser, preview host, public port, Admin SDK, Cloud Functions or paid scheduler. It is packaged for a dedicated owner on an existing always-on Linux machine. No such host was enrolled or started in production. System-level verification of the sample unit needs a systemd machine with permissions to create its runtime directory. That step was blocked locally. The Node entry point was exercised as a separate process twice with an empty browser session.

The web client in this repository is deliberately emulator-only. To check the integration, start a fresh loopback static server as above, then run the following from v2.

```sh
npx -y firebase-tools@15.14.0 emulators:exec --project demo-covert-social --only auth,firestore "node firebase-test.js && node firebase-worker-test.js"
npm run test:rules
```

The browser test provisions temporary synthetic principals and a short grant using an emulator-only seed. It verifies a closed browser, name-only lookup, restart without duplicate results, owner sync and an ambiguous match. Local protocol checks used Firebase Auth plus Hidane. Hidane does not enforce rules. The GitHub Actions Firebase job uses the official emulators and a separate rules suite, including expiration, replay, role separation and revocation.

### Dedicated development service

1. Use only an approved isolated Spark project whose ID starts with `covert-dev-`, an existing no-cost host and a test owner. Keep production credentials out of this environment. Review the prototype rules and indexes independently and test them against the exact development schema. No authorized development project is assumed. The development guard rejects other project IDs. No live browser adapter ships.
2. Create an unprivileged Firebase Auth email/password identity solely for research. Never share its password with the user interface. Grant this UID no collection membership or project IAM role. Provision a single private `researchGrants/{workerUID}` document with owner UID string in `owner` and a short Unix millisecond deadline in `expires`. Use an authorized operator out of band. Do not automate indefinite renewal. Client rules deny grant writes. Revoke by deleting this grant and disabling the worker identity. Test both expiry and revocation.
3. Install the reviewed v2 code read-only under `/opt/covert/v2` and run `npm ci --omit=dev --ignore-scripts` in the installation staging area. Verify Node 24 at `/usr/bin/node`. Protect `/etc/covert/research.env` and `/etc/covert/worker-password` as root-owned mode 0600. The environment file must contain RESEARCH_TARGET=development, RESEARCH_PROJECT, RESEARCH_API_KEY (Firebase client key), RESEARCH_OWNER, RESEARCH_WORKER_UID and RESEARCH_EMAIL. The password file contains the dedicated worker password only. Do not paste values into commands, Git, logs or chat. The systemd service uses LoadCredential to set RESEARCH_PASSWORD_FILE. No other credentials are needed.
4. Validate `ops/covert-research.service` with `systemd-analyze verify` on the destination host. Confirm its working directory, runtime path, dynamic read-only user, private credentials and restart limits. Run the worker once with `node intelligence/firestore-worker.js --once` under the same restricted configuration before enabling continuous operation. Check synthetic results, conflicts, denied vault access, service restart and quota use. Stop the service and remove its grant on any access discrepancy. This runbook is not an instruction to deploy over V1.

Each ordinary owner write with up to 40 changes updates corresponding requests atomically. Requests at `users/{owner}/research/{id}` contain the bottle name, barcode, blocked field keys, random token and job state. Never place private notes in a product name. Cached public catalogs are queried locally. The worker cannot read or modify the owner's bottle documents. Its response is still trusted for the correctness of proposed facts. Only the owner's client validates and merges results in a transaction. It rechecks identity, token, conflicts and cleared fields. Up to four automatic fills per sync. Managers, guests and large imports do not schedule jobs. Owners can request individual checks. Owner deletions in small writes remove the request. Opening the research list prunes up to ten stale sidecars after other deletions or renames, with transaction checks. Old results cannot restore a tombstone.

Poll every 120 seconds, up to ten queued requests at a time. At most 720 base polling queries daily per uninterrupted process. Rules lookups, document reads, transactions, retries, owner sync and restarts add usage. Keep the project on the hard free tier. Use one process per owner and monitor usage before adding owners. Per-request processing errors back off and stop after three attempts. Service errors back off and fail on permission denial or repeated failures. Matching is local and has no network side effects. Duplicate workers can recompute a request, but only the first matching token and attempt can commit.
