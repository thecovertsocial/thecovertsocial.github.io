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
