# Bottle photos in the development build

Use Camera one view at a time, or select up to three images of the same
bottle together from Photo library. The first image is the main photo.
Tap a thumbnail to rotate it, remove it or make it the cover. Use Photo
label to swap the front, back and close-up tags without reselecting images.
Reopen a bottle and choose Edit to change the gallery.

In the private lab, one Send action shares the displayed image with
Cloudflare. Multiple views form one 650 px square image, which can make
small print less legible. Local OCR reads the individual stored views and
the private server receives that text with the image. Use Focus on part
of the label for a detailed reading. Offline and manual entry still work.
Check the values marked verify against the bottle. A proposed category
is not independent confirmation of identity. Existing values take priority.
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

JSON preserves IDs and history and replaces the collection on restore.
Excel appends new records. Keep both sheets and the photo key and part
columns intact. Use JSON above 31 MB in the lab. Large JSON imports use
the one-record-per-line array layout exported by this version.

New captures are re-encoded as JPEG, up to 1440 pixels on the long edge,
with a limit of 245,000 encoded characters per photo. The encoder steps
down to 900 pixels for dense images and rejects oversize captures.
Stored copies are optimized, not original files. Retain originals separately.
A record must fit 850,000 bytes. The synced client still caps a collection at
31 MB. The private device preview caps data at 200 MB, about 270
three-photo bottles at maximum image size before notes and history.
This is an app limit. Available browser storage, RAM and backup capacity
can be smaller. The lab writes only changed records in a transaction,
but loads the collection into memory. Firebase sync allows up to 400
changes and 8 MB per batch.
Large restores may exceed one batch. No automatic photo deletion.

[Firestore free quotas](https://firebase.google.com/docs/firestore/quotas)
include 1 GiB stored, 50,000 reads and 20,000 writes per day and 10 GiB
outbound per month for the free database. The document limit is 1 MiB.
These are published limits, not measured remaining capacity.
[Cloud Storage for Firebase](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
requires Blaze. No bucket, plan change or live rules deployment is included.

## Checks

Run node ops/gallery-test.js against the lab build on port 3002 for a
generated three-view label and simulated provider. Run node sync-test.js
against the local development server for offline and cross-browser sync.
Run node ops/device-test.js for opt-in storage, gallery selection, large
backups and conflicting writes. See [preview 11 tests](PREVIEW-11.md)
for real photo results, platform coverage and limitations. Run the staging
rules suite on the demo emulator before considering a Firebase rollout.
