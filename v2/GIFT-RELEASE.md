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
