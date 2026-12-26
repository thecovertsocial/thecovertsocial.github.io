# Covert Social 2.0 · GitHub Pages release record

## Scope and evidence · 26 December 2026

Avery reported a physical iPhone pass and accepted the design and functionality. The approved interface was tested on staging. The additional device recovery and Pages changes were exercised in isolated browser tests. No live cutover has been authorized.

| Item | Verified result |
| --- | --- |
| Current site | GitHub reports HTTPS enabled, legacy Pages from `main` at `/`, last successful build [`70461f1`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/70461f14733d2a8ce36673f655b453616a12a367). A direct Cloud HTTP request to the production site was denied by the network proxy. |
| Website recovery | [`v1.3-recovery`](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/v1.3-recovery) points to that exact commit. [Download Version 1.3](https://github.com/thecovertsocial/thecovertsocial.github.io/archive/refs/tags/v1.3-recovery.zip). The 12 files, independent Git bundle restore and local reverse commit matched tree `4bd7f4c60017e0eee9cfe8bfe28f98b934b7bc30`. |
| Release source | [`92ab6e8`](https://github.com/thecovertsocial/thecovertsocial.github.io/commit/92ab6e871988bab10b4cd437ffb4fddedb26dedc) on `covert-social-gift-release`. [Actions run 51961383733](https://github.com/thecovertsocial/thecovertsocial.github.io/actions/runs/51961383733) passed the browser and Firebase jobs including the dependency audit, negative permission tests, official emulators, V1 interop and Pages rehearsal. |
| Static candidate | [`7d34feb`](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/7d34feb99687721fcb4a5b82514017ef6712b63e) on `covert-social-pages-rc`. Its sole parent is the live commit. The 29 generated files byte-match the repeatable Pages build. The original module files remain for cached 1.3 pages. The tree is `6b8b1f14d39d69248715850da12459812c3fad8d`. Only this static artifact is eligible for final approval. |
| Rollback | A separate local worktree reverted the candidate and produced the exact 1.3 tree. Chromium installed the original service worker, rejected an incomplete 2.0 download, activated a complete update after closing the tab and recovered the 1.3 offline shell after rollback. |

## Why this cutover preserves data

The change replaces website files only. Keep the existing Firebase web app, UIDs, database, document IDs, custom fields, guest URLs, membership pointers and server-side revocations. The build extracts only the three public client identifiers already in the pinned 1.3 application. It refuses changed source and staging overrides. It requires the exact HTTPS host and supported paths in a top-level window. Configuration tests intercepted all requests and verified rejection on other hosts, paths and plain HTTP. GitHub Pages does not provide the custom Firebase Hosting response headers. The site uses a content security policy in HTML, no-referrer metadata and runtime frame rejection. No admin credentials, staging users, demo inventory, background jobs or paid services enter this release.

Loading a synchronized vault performs no migration writes. The synthetic same-origin test preserved the signed-in session, unchanged document update time, guest token and extension data. A favorite saved in 2.0 appeared in 1.3 after rollback. A 1.3 quantity change returned to 2.0. The original client in these tests uses the installed Firebase SDK with emulator wiring. This does not certify the original CDN binary, live account contents or current deployed production permissions.

Version 1.3 uses a separate local inventory. Preserve that database and its synchronization baseline. A pending local change can be downloaded as a private JSON snapshot without overwriting the cloud. A linked copy requires matching, server-verified access. A never-linked collection is recoverable from the signed-out screen on that device. An unrecognized owner, changed shared scope or orphaned sync metadata prevents cross-account recovery. Compare deletions and edits manually before applying any change. Restoring JSON replaces a collection. Keep every original copy until the differences are resolved.

The tag and bundle protect the website. They contain no Auth users or Firestore inventory. No live account export, production data inspection, database backup, settings change, or rules publication was performed. No database rollback is part of a website rollback. Keep any separate recovery material encrypted outside Git. See [MIGRATION.md](MIGRATION.md) before any operation that changes data or permissions.

## Final checks and decision

1. Finish read-only verification of the pinned web registration, billing, default database, password provider and exact active Firestore rules. The coordinator's previous inspection and emulator policies are evidence of compatibility, not a byte-for-byte comparison with active rules. Never deploy a fixture, the staging policy or an emulator build to production.
2. Before switching, clear pending edits on active devices or defer the affected rollout. Preserve private backups. New and old app tabs should finish sync and close before switching. Never clear browser storage as an upgrade step.
3. Recheck Pages source, latest build, the recovery tag, both branch heads, candidate tree and exact parent. Stop on drift or a failed security check. Get explicit final approval for the exact site commit. The deployment would be a normal fast-forward from `70461f1` to `7d34feb`, with no force push, merge of the development branch, project change or Firebase deploy.
4. Watch GitHub's Pages build for the approved SHA. Verify HTTPS, root, guest route, manifest, service worker, modules, catalog and install icons against the candidate. Confirm sign-in renders without console errors. Use only authorized test identities for any further account checks. Do not register synthetic accounts on production by default. Recheck devices with old tabs closed and do not infer that one loaded browser proves every cache has updated.

## Stop and recover

Stop for an unexpected user or permission, inaccessible inventory, a changed count, unexplained writes, returning deletions, missing guest access, service-worker failure, quota concern or a failed deployment. Preserve pending edits and capture only redacted diagnostics. If an approved rollback is required, first verify that the current tip is exactly the candidate. On a clean checkout of that tip, revert only `7d34feb99687721fcb4a5b82514017ef6712b63e` with a new commit. Confirm the resulting tree matches `v1.3-recovery^{tree}` before a normal push. If anything intervened, stop for a new comparison. Never reset history, reimport older customer data, restore revoked sharing or erase local storage. Verify the new Pages build, reopen online to complete the worker update and check the 1.3 interface, session, sync, guest route and offline shell. A device with unflushed 2.0 edits needs reconciliation on 2.0 before falling back.

## Reproduction

On the development branch use Node 24 and the lockfile. Run `npm ci`, `npm run test:pages`, and `sh gift-check.sh` from `v2`. The latter also needs Chromium, Python 3, Java 21 and the official emulator downloads. The development environment's proxy denied the Firestore emulator download, so GitHub Actions ran the official emulator tests. Local integration used the Auth emulator and Hidane. The separate staging evidence is in [GIFT-RELEASE.md](GIFT-RELEASE.md). The build commands never publish.
