# V1 to V2 regression and acceptance report

**Decision** — suitable for private testing with synthetic data. Production readiness is unconfirmed. The original application, main branch, Firebase project and customer data were not modified. V1 was compared by inspecting the original code and data contract. We did not run live V1 account operations.

## Original functionality comparison

| Workflow | Baseline and V2 outcome |
|---|---|
| Inventory and organization | V1 bottle IDs, brand, product name, category, quantity, status, purchase, personal notes, favorites, wishlist, history and restock are carried forward. V2 adds filters, ratings, tasting tools, custom status and freeform fields. Inventory writes validate required fields, finite amounts, photos, quantities, unique IDs and history. |
| Offline edits | V1 used IndexedDB plus a sync baseline. Initial V2 was read-only. Trusted owner devices now retain a snapshot, pending edits and their last synced base in account-specific IndexedDB. Edits, additions and deletions survive offline reload. Offline manager edits are intentionally restricted to protect revoked collections. No anonymous inventory mode. |
| Synchronization | The initial preview had revision checks but could throw away stale edits. V2 now reconciles by bottle ID on reconnect. Nonoverlapping bottle changes merge. Changes to the same record require an explicit choice. The dialog shows differing fields and deletions. No silent last-write-wins resolution. A second write racing a review requires a fresh sync. |
| Deletion | SQLite uses the complete versioned snapshot and last acknowledged base. Missing IDs represent deletions relative to that base. Firestore uses V1 tombstones. Newer deletions beat unchanged stale copies. When an edited local record conflicts with a cloud deletion, explicit local recovery assigns a fresh ID. |
| Authentication | V1 had Firebase email/password with reset mail. The Firebase demo captures a reset link and verifies reuse fails. The SQLite preview can recover without an operator via a user-generated one-time code if provisioned in advance. It has no outbound email. Neither is a test of real email deliverability. |
| Account isolation | Server sessions scope private access, shared resources require membership and stale actor requests are refused. Default browser storage is not an inventory mirror. Offline opt-in stores an unencrypted local copy. Signing out clears that copy. Remote revocation cannot erase past downloads. |
| Sharing and guest privacy | V1 shared owners and managers used one-use codes. V2 keeps scoped access, QR generation and revocation. Guest reads exclude wishlist, hidden history and personal fields by default. Personal notes, prices, quantities, photos and finished records require opt-in. Custom status text is withheld. Owner-only publication is stricter than V1 manager publishing. Anyone with a valid guest link and access to that host can read its allowed fields. |
| Backup and restore | Legacy JSON arrays and unknown fields were exercised with synthetic data, including an embedded GIF field. Inventory JSON retains photos and valuation history. Excel export and import were round-tripped. Import appends matching sheets, checks populated rows and maps the original headings. Excel omits history, photos and IDs. A backup above the 31 MB preview limit or nonstandard historical values may need review. V1 browser storage, existing shares and production identity data were not migrated. |
| Integration | The preferred long-term path is a static client with validated Firebase permissions. The Node preview and local Firebase experiment remain separate. No deployment configuration changed. |

## Verification record

Clean npm installation and client builds passed with Node 24.22.3. The lockfile audit returned zero known vulnerabilities at the time of testing. Tests ran headless Chromium on Linux with independent temporary storage. Automated checks are not a security certification.

| Check | Local result |
|---|---|
| Playwright baseline | Passed signup, password-protected access, mobile and desktop browsing, inventory editing, favorite, search, finish, restock, value totals, barcode image, QR generation, JSON and Excel, service worker reload. |
| API and data model | Passed unauthorized reads and writes, manager grants, consumed invitations, revocation, guest allowlists, revision conflicts, validation, legacy JSON and operator recovery. |
| Synchronization regression | Passed two browser contexts, durable offline edits, automatic merge of independent additions and favorites, review of deletion versus edit, offline deletion propagation and self-service recovery with invalidation of prior sessions and codes. |
| Authentication boundary | Six repeated letters and a six-digit recovery password succeeded. Five characters, a numeric JSON password, 257 characters, reset replay and excessive login attempts were rejected. Tested six-character signup and reset with the Auth emulator. |
| Scanning | Passed generated EAN-13 photo, simulated video camera, review before saving and next scan. English label recognition worked offline. Mocked Open Food Facts response parsing and cache passed. All 40 rendered UPCs decoded with 36 corroborated local matches. [Results and rights](COVERAGE.md) separate file availability from live API coverage. |
| Accessibility and layouts | Six targeted axe scans had zero violations for the selected WCAG 2 A/AA and 2.1 AA tags. Checked 320, 390, 768, 1280 and 1370 pixel widths. Inspected mobile, tablet and desktop captures. Assertions check bounding boxes, clipping and layout, not pixel-perfect image equality. |
| Firebase | Passed official local Auth, Firestore Standard protocol substitute, V1 paths, two clients, snapshot sharing, deletion markers and recovery-link replay denial. Prototype rules parsed. The local network proxy blocked the official download. GitHub Actions separately passed Google emulator rules enforcement and the static app integration on its hosted runner. |
| Continuous integration | Branch workflow configured for public GitHub-hosted runners only. Local success does not establish a hosted Actions result. |
| Expenses | $0 in purchases and service fees initiated by this work. No subscription or billing configuration was created. |

## Physical iPhone checklist

1. Open the authenticated HTTPS portal in Safari. Sign in to the environment owner's account first. Use a fresh synthetic test account and private browser profile. Check initial load, password manager, recovery-code storage, large text, VoiceOver, landscape and bottom safe areas.
2. Try camera permission allow, deny and retry. Check actual UPC-A and EAN-13 focus and glare, photo library and HEIC conversion, low light, angled labels, unknown codes and repeated scans. Confirm the camera indicator turns off when closing and backgrounding.
3. Try Add to Home Screen. Check that portal authentication and service worker registration work inside the installed app, then reopen offline after enabling trusted-device access. Add, edit and delete samples in airplane mode, reconnect and inspect a second device.
4. Try conflicting edits, invitation QR scanning, guest field privacy, revocation and sign-out across two physical devices. Use the same authorized portal identity for host access, with distinct synthetic app accounts. Verify that closed sessions do not expose the previous owner's vault.
5. Export sample JSON and Excel to Files. Restore on a separate test account, compare quantities, status, images, valuation history and totals. Never use a customer backup for this preview.

Do not approve a production rollout until the remaining browser, real-device, database permission, backup, hosting and provider checks have been reviewed.
