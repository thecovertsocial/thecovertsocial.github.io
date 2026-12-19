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
