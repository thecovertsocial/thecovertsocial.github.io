# Bottle photos in the development build

Use Camera one view at a time, or select up to three images of the same
bottle together from Photo library. The first image is the main photo.
Tap a thumbnail to rotate it, remove it or make it the cover. Use Photo
label to swap the front, back and close-up tags without reselecting images.
Reopen a bottle and choose Edit to change the gallery.

In preview 12, Send shares the visible views as up to three separate
images in one Cloudflare request. Each has an 850 pixel maximum edge and
may be smaller to fit the upload limit. Local OCR runs alongside this.
Only device text already available at submission goes to the private
server. No OCR text goes to Workers AI. Use Focus on part of the label
for a single crop. Offline and manual entry still work. Check suggested
fields against the label before saving. Existing values take priority.
For an older Elmer T. Lee entry marked Whiskey, use the Bourbon correction
in Edit and save. No migration rewrites existing records.

## Data and capacity

The first image stays in photo, with optional photoRole and photoCredit.
Up to two more images travel in extraPhotos on the same record. A guest
projection can include only the main image with photo sharing enabled.
Use the new client on both devices. Resolve simultaneous edits as a
whole record. Back up before changing clients or restoring a collection.

The private preview starts in temporary mode. Reloading clears temporary
records. Settings → Keep on this device opts into a local IndexedDB copy.
The browser profile can read it. Removing the copy leaves the current tab
open. Browser eviction or clearing site data can erase the local copy.
Keep a separate private backup. A stale tab must back up and reload before
editing if another tab has saved changes. There is no cloud sync in this lab.

JSON preserves IDs and history. Restore replaces the entire collection.
Add new bottles transfers only missing IDs. It skips existing IDs, including
their edits, and never applies deletions. If an old backup contains a deleted
ID, that record can be added back. Review the count before confirming.
Excel appends new records. Keep both sheets and the photo key and part
columns intact. Use JSON above 31 MB in the lab. Large JSON imports use
the one-record-per-line array layout exported by this version.

New captures are re-encoded as JPEG, up to 1440 pixels on the long edge,
with a limit of 245,000 encoded characters per photo. The encoder steps
down to 900 pixels for dense images and rejects oversize captures.
Stored copies are optimized, not original files. Retain originals separately.
A record must fit 850,000 bytes. The synced client still caps a collection at
31 MB. The device preview has application ceilings of 1,900 MB and
20,000 records. Browser quotas and memory can be much lower. Settings
shows available space where the browser reports it. The [preview 12
test](PREVIEW-12.md) round-tripped 345 MB on desktop Chromium.
No mobile limit has been established.

The separate Firebase sync client limits each batch to 400 changes and
8 MB. Large restores can exceed a single batch. Firestore has a 1 MiB
document ceiling. Check [published quotas and storage constraints](PREVIEW-12.md#storage-and-pricing)
before a migration. No automatic photo deletion.

## Checks

Run `node ops/gallery-test.js` against the lab on port 3002 for a generated
three-view label and simulated provider. Run `node sync-test.js` for the
offline queue and cross-browser sync. Use `node ops/device-test.js` for
gallery selection, legacy records, large backups and conflicting writes.

Run `sh gift-check.sh` with the official emulators for the compatibility,
gallery and reviewed staging rules. The older staging contract permits
one photo. The gallery candidate in `gift-gallery.rules` is emulator-only.
It tests full-gallery reads and edits by an authorized manager, access
denial after revocation and denial for guests and strangers. No Firebase
rollout is part of this build.
