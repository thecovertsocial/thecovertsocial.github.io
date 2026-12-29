# Covert Social — independent audit

Prepared as an outside senior engineer / product review of the shipped
application in this repository, with an isolated prototype of the improvements
in `next/`.

**Scope and safety.** Nothing in the shipped app was modified, no production
service was touched, no customer data was read, nothing was purchased, and
nothing was merged. Everything below was established by reading the files in
this repository, measuring the running app in a local sandbox, and running the
prototype's tests locally.

---

## 1. What the repository actually contains

| Observation | Evidence |
| --- | --- |
| The application is a **pre-built bundle**, not source | `app.js` is 76 KB of minified esbuild output (87 physical lines); `module-*.js` are vendor chunks. No `.jsx`/`.ts`/`.vue` sources exist. |
| No build system | No `package.json`, lockfile, bundler config, or CI workflow at the root. |
| No tests | None in the repository. |
| History is uploads, not development | 15 commits, all "Add files via upload" except the initial commit and a rename; the newest is "Covert Social 2.0 Pages release candidate from 92ab6e8". |
| No development branches | `main` and `app-strategy-overhaul` point at the **same commit** (`7d34feb`); there is nothing to compare or review. |
| Two parallel generations coexist | `firebase-sync.mjs`, `guest-*.mjs`, `sync-core.mjs` (readable, v1.3-era) are dead code — nothing imports them; the bundle has its own implementation. |

**Consequence.** Any change to the real app means hand-editing minified output,
and there is no way to review, test, or bisect it. Recovering a source tree is
the single highest-leverage engineering task, and it should come before any
feature work. Everything else in this document is about what to build once that
exists.

---

## 2. Architecture and reliability

- **Rendering.** `q()` rebuilds the entire screen with `Y.innerHTML = …` on every
  state change. The code carries workarounds for the consequences: focus is
  guarded with `document.activeElement?.matches("input,select,textarea")`, and
  sync is skipped while a field is focused. Scroll position and input state are
  lost on unrelated updates.
- **Escaping.** Every interpolation goes through a hand-written `y()` escaper.
  One missed call is an XSS; a DOM builder makes that class of bug impossible
  (the prototype uses `textContent` only).
- **No local-first path.** The data layer is Firestore, loaded eagerly as a
  181 KB module before anything renders. With no signed-in account the app stops
  at **"Vault unavailable — Open https://thecovertsocial.github.io/ in a browser
  window and try again."** Observed directly in the sandbox. A collector cannot
  add a first bottle without an account and a working network, even though the
  app advertises offline editing.
- **Measured first load** (sandbox, cold): 287 KB total, first contentful paint
  304 ms, of which 181 KB is the cloud-sync module loaded before any user
  action.
- **Security posture is genuinely good**: strict CSP with no inline script, no
  `frame-src`, `base-uri 'none'`, a scoped cache-first service worker that
  refuses `Authorization` requests, and share links built from an explicit field
  allow-list. This is better than most consumer apps of this size and should be
  preserved.

---

## 3. Bottle recognition — the core weakness

The pipeline is `Tesseract worker → 600 characters of text → four regexes →
catalogue match`. Concretely:

| Problem | Where |
| --- | --- |
| One frame, one pass. No burst capture, no best-of-N, no deskew/crop, no confidence gate before matching. | `Sa()` — single `recognize(e)` on one image. |
| 30-second hard timeout, worker terminated after every scan | `Sa()`; `await t?.terminate()` |
| Language data is **not cached** (`cacheMethod:"none"`), so a cold scan pulls `eng.traineddata.gz` (2.9 MB) plus the 3.9 MB core again | `createWorker("eng", 1, {… cacheMethod:"none"})` |
| Only four fields are extracted: age, ABV, proof, size | `va()` — four regexes, nothing else |
| No edition/batch/barrel metadata: single barrel, small batch, barrel proof, store pick, rick/floor/warehouse, DSP number | absent |
| No OCR-confusion handling: `PRO0F`, `ANT1QUE`, `WEL1ER` simply fail to match | absent |
| Candidate ranking ignores numeric agreement — a 90-proof entry can outrank a 114-proof one with the same brand | absent |

The catalogue itself is better than the recognition code uses: `catalog.bin` is
gzip of **12,473** spirits rows (brand, distillery, category, style, ABV, proof,
mashBill, edition, age) sourced from the Remade Agency's CC BY 4.0 inventory.
Most of the structured signal needed for accurate identification is already
there — the matcher just does not exploit it.

---

## 4. Valuations — the largest product gap

- The catalogue contains **no prices**. Confirmed by inspecting every field of
  all 12,473 rows.
- The app therefore depends on **Open Prices** (retail observations) and a single
  hand-typed "Estimated value". For allocated American whiskey — the reason
  someone collects seriously — Open Prices has almost no coverage, and the app
  labels whatever it finds "Low confidence" without explaining why.
- There is no range, no source provenance, no staleness, no confidence model,
  and no portfolio-level view beyond a sum. There is no insurance schedule, no
  cost basis, and no unrealised gain.
- For a collection worth five figures, that is the difference between a
  notebook and an asset register.

---

## 5. UX, and the iPhone question

The layout is a desktop web page (`main { max-width: 1280px }`, top navigation,
`h1` at up to 58 px). On a phone it works, but it does not feel like an iPhone
app: no bottom tab bar, no safe-area handling, no sheets, no momentum-carrying
transitions, and destructive actions use `window.confirm`.

Smaller but real:

- Search is a plain substring match — "weller ful proof" finds nothing.
- Adding a bottle is a ~20-field form, one bottle per save. Buying a lot means
  repeating it.
- Duplicate detection exists only as a save-time prompt; there is no way to
  consolidate.
- The empty/error states are text-only; nothing teaches a first-time user what
  to do.

---

## 6. Operating cost

Infrastructure is already cheap (static hosting + Firestore). The avoidable
costs are **client-side**: a 181 KB cloud module on every cold boot for users who
may only browse, and ~6.9 MB of OCR payload per uncached scan. Both are
bandwidth, not servers — but on cellular they are the difference between a scan
that feels instant and one that does not.

---

## 7. What the prototype in `next/` proves

Built as isolated ES modules with no dependencies and no build step, sharing the
app's own `catalog.bin`:

| Area | Result |
| --- | --- |
| Recognition | Label text → structured fields → ranked catalogue candidates with a 0–1 score, confidence band, per-field proposals and an explicit "not found on the label" list. Index build **~240 ms** for 12,473 rows; query **~15 ms**. |
| OCR tolerance | Confusable characters are collapsed to one class (`O/0`, `I/1/L`, `S/5`, `B/8`, `Z/2`), so `PRO0F`, `ANT1QUE` and `WEL1ER` match `PROOF`, `ANTIQUE`, `WELLER`. |
| Accuracy | Tests assert the top hit for Weller Full Proof (proof 114), Lagavulin 16 (age 16), Blanton's (proof 93), Eagle Rare 17 (family found even though that age is not in the catalogue), and a store pick read with OCR noise. Nonsense text never returns a *strong* match. |
| Valuation | Comps (recency-weighted median) → curated tier → cost basis → "not valued", each with a range, a confidence band, a source and a reason list. Nothing is invented: with no evidence the bottle reports no value. |
| Portfolio | Value range, cost basis, unrealised gain, confidence mix, concentration by distillery, stale valuations, unpriced bottles, duplicate groups, CSV insurance schedule. |
| Intake | Paste a receipt → parsed drafts (name, size, price, quantity, proof, flags) → one save for the lot. Typo-tolerant collection search. |
| Local-first | Opens instantly with demo data; no account, no network, no cloud module. |
| Tests | `cd next && node --test tests/*.test.mjs` → **30 passing**, run against the real catalogue. |

---

## 8. Recommended roadmap

**Now — foundations (weeks, not months)**

1. Recover a real source tree for the app and put it under review (tests + CI).
2. Make the client local-first: IndexedDB as the source of truth, cloud sync as
   a background reconciler. A collector must be able to add a bottle on a plane.
3. Keep the current CSP discipline; move rendering to DOM nodes, not HTML
   strings.

**Next — recognition and valuation (the product's differentiators)**

4. Ship the recognition engine in `next/engine/` behind the existing Add-bottle
   flow; keep the four-regex parser as a fallback.
5. Burst capture (3–5 frames), pick the highest-confidence text, cache the
   language data, keep one worker warm for the session.
6. Valuation as a first-class object: range + confidence + provenance + date,
   with comps the collector can add in two taps. Replace the illustrative tier
   table with a licensed feed or a curated community dataset.
7. Insurance schedule export (already prototyped) and a "what changed" digest.

**Later — the features a serious collector would pay for**

8. **Drink-window and open-bottle tracking**: when to open, how long an open
   bottle stays at its best.
9. **Allocation and wishlist intelligence**: what a bottle is realistically
   obtainable at, and which releases are coming.
10. **Shared vaults done properly**: the manager-invite model exists; add
    per-bottle audit history so a shared collection is trustworthy.
11. **Blind-tasting and tasting-note capture** as structured data (the app has a
    blind mode already; it is a dead end without notes).
12. **A real market data source** — the single largest dependency for
    trustworthy valuations.

---

## 9. Things I could not verify

- Firestore security rules and the sync protocol's server side (not in the
  repository) — so the sharing/permission claims were read, not tested.
- The shipped app's behaviour with a real signed-in account: the sandbox has no
  credentials and I did not create any.
- Real market prices: no licensed feed was used, and the prototype's tier table
  is explicitly illustrative.
- Camera OCR capture in the prototype: the OCR runtime lives inside the minified
  `app.js` bundle, so the prototype ships a recognition engine over label text
  and a documented adapter seam rather than a half-working camera path.
