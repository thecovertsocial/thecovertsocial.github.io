# Bottle photos in the development build

Use Camera or Photo library for the front, back and a close-up. Choose the
role before each selection. Tap a thumbnail to rotate it, remove it or make
it the main photo. Reopen a bottle and choose Edit to change the gallery.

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

The private lab uses tab memory. Export before reloading. JSON preserves
IDs and history and replaces the collection on restore. Excel appends new
records. Keep both sheets and the photo key and part columns intact.

New captures are re-encoded as JPEG, up to 1440 pixels on the long edge,
with a limit of 245,000 encoded characters per photo. The encoder steps
down to 900 pixels for dense images and rejects oversize captures.
Stored copies are optimized, not original files. Retain originals separately.
A record must fit 850,000 bytes. The collection and import limits are
31 MB. At maximum photo size about 40 three-photo records fit, depending
on other data. Firebase sync allows up to 400 changes and 8 MB per batch.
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
The version 10 package also passed both file inputs through offline save
in WebKitGTK at 390 by 844 using the Open Food Facts Campari photo
8000040000802 in docs/independent-review.json. This is desktop simulation.
The hosted URL and Firestore emulator download were blocked by network
policy. Run the staging rules suite on the demo emulator before considering
a Firebase rollout. No physical iPhone or fresh hosted AI result was tested.
