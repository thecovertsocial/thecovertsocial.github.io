# Covert Social 2.1 · Private preview 11

The development checkout started clean at `24eea01`. The preview's asset revision is `d8a2e9c103aa98c8f838`. The private Sites deployment succeeded with source `7187235`, 38 files, the existing server environment revision and one owner. The network here refused the HTTPS tunnel before authentication. The live host, physical iPhone, native camera, Safari storage and actual hosted OCR path remain unverified.

## Try a bottle

Close older preview tabs after backing up any temporary records. Open the private preview and check for **2.1 preview 11**. This preview starts in tab memory. For persistence on a private phone, use **Settings → Keep on this device**. Back up separately and keep the originals. Anyone with access to the same browser profile can read the local copy.

1. Tap **Scan & add**. Take photos one at a time, or select a front, back and close-up together. Use one bottle at a time. Check the photo labels and choose a cover.
2. Check the image preview. **Send … to Cloudflare** is a single deliberate upload of that image to Workers AI via the private server. The server receives the local OCR too. The offline option and manual entry require no image upload. Local barcode checks use ZXing. Online barcode lookup is a separate action. The practice bottles replay previously recorded examples.
3. Check each proposed field against the bottle, particularly style, strength and release. Correct or reject it. Confirm and save, or use the scan-next action. The app never saves a suggestion on its own.

The scanner caches completed readings within an editor and combines whole lines from the views, giving space to measurements. It handles merged volume and strength, ABV-first labels and some French, Spanish and German age statements. Unambiguous local measurements and explicitly marked cask, barrel, batch and release details remain editable. One composite image still has a 650-pixel edge limit. Use a close-up for small print. Token verification is server-side. Expiry, refusal and quota errors preserve the offline path. No automatic paid route or token renewal was added.

## Source selection

GitHub remains authoritative. The two Base44 main branches matched in the nine key files checked. The project ending **f93b** offered no useful improvement. The **c74e** project's `app-strategy-overhaul` branch contains the useful prototype under `next/`. Adapted its trigram search and intake ideas. Kept the existing offline client, data model and price provenance. No project was generated, modified or connected to collection data. No builder prompts were used.

The [BarrelBook listing](https://apps.apple.com/us/app/barrelbook-whiskey-collection/id6751737898) informed the focus on quick intake, retrieval and purchase context. Search now tolerates accents, reversed terms and some misspellings, includes shelf information and renders 36 cards at a time. **You paid** shows up to three distinct dated matching purchases separately from external prices. Proof, size, release and identity must be compatible. No new secondary-market feed, invented retail prices or unsourced valuations. The practice entry still uses fictional examples.

## Real photo evidence

The [panel manifest](docs/label-panel.jsonl) pins 204 distinct public images across 148 product codes. Photos © [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Database attribution under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Individual image URLs and hashes are in the manifest. No image bytes, private data or provider responses are included. A [public product listing](https://github.com/chowe123/LCBO-Data/tree/15af8ca3db1b9731e7b147a488ed5d467f8b512d) was used for candidate discovery and cross-checking only. No prices or catalog were imported from that listing.

The sampling script rotated among categories and took available numbered 400-pixel images. It skipped codes from earlier photo manifests and the previous photo folder. Some products have multiple codes or sizes, and some shots show packaging, backs or caps only. Deduplicated one repeated file. Two groups with unrelated contents (0085000029626 and 0811538010122) were set aside and both produced no specific proposal. The remainder include whisky, vodka, rum, tequila, liqueurs, gin, brandy, soju, baijiu and grappa. Only 42 of the original groups had multiple distinct photos. The additional 16 were mostly whiskey. These samples do not measure population accuracy or every category.

Local Chromium ran the app's image compression, PaddleOCR/ONNX reader with Tesseract fallback and the pinned Global Spirits Inventory (Pace, E., CC BY 4.0). Only OCR text went into the ranked matcher. No product codes, filenames or expected names were supplied as hints. Scoring counts the first specific proposal against the reviewed producer and expression, including printed age where relevant. It does not validate price, strength, vintage or all fields. Ambiguous, family, brand-only, conflict and missing results count as uncertain. Lower-ranked suggestions are outside this score.

| Test | Exact | Incorrect | Uncertain |
| --- | ---: | ---: | ---: |
| Diagnostic 130, first available image | 19 | 1 | 110 |
| Same 130, all available views | 23 | 0 | 107 |
| Additional 16, first evaluation of GitHub changes | 4 | 1 | 11 |
| Same 16, Base44 prototype's strong top result | 1 | 8 | 7 |
| Same 16, rerun after grain safeguard | 4 | 0 | 12 |

The first 130 informed development. A second view corrected Arran 10 to Barrel Reserve but more views lost a correct Nikka Coffey Grain suggestion. On the separate 16, the four correct expressions were Knob Creek 12, Evan Williams Single Barrel Vintage, Glenfarclas 17 and Bulleit Bourbon. Woodford Reserve Malt was incorrectly proposed as Rye. Grain checks now reject that substitution, including when OCR joins MALTWHISKEY. The last row is a regression check. The prototype used the same OCR and catalog but its own strong threshold. Its errors included a different age, flavor or strength. Neither approach is reliable enough for unattended identification.

## Cloudflare and browser verification

Eleven real Gemma calls used the existing Cloudflare connection and licensed public inputs. Ten used a composite of two or three photos and one used a single image. The connector returned the model completions. The HTTP envelope and local validation were exercised separately. No live request used the hosted preview, Dave's collection or customer photos. The subset was diagnostic and overlaps the 130.

| Same 11 inputs | Exact catalog IDs | Incorrect IDs | Uncertain |
| --- | ---: | ---: | ---: |
| Original provider run with intermediate review | 1 | 1 | 9 |
| Recorded responses with revised review and full local assets | 3 | 0 | 8 |
| Recorded responses with embedded standard OCR only | 0 | 0 | 11 |

The initial wrong proposal substituted Jameson Gold Reserve for Select Reserve. The revised checks accept exact adjacent expression quotes and reject unsupported variants. With full assets, Talisker Skye, 1800 Coconut and 1800 Reposado were confirmed and saved in an isolated browser. The 1800 Coconut catalog category needs checking. Tanqueray Rangpur, Nikka Coffey Grain, el Jimador Silver, Jameson Select Reserve and El Dorado 21 remained tentative. Jinro, D'Ussé and Hendrick's lacked sufficient agreement. All eight stayed unsaved. Without the large model assets, six transcriptions were available and five cases abstained. None passed independent catalog review.

In both Chromium replays, the selected-image payload matched each recorded input byte for byte before submission. Tests used the packaged Worker locally with mocked identity, availability and recorded Cloudflare responses. The first rapid replay triggered the short cooldown. Spacing submissions by at least 3.1 seconds completed all 11. The host's actual access to neural assets is the first thing to check on hardware. Fallback recognition is materially weaker. Do not relax the independent checks to hide this difference.

## Checks and reproduction

* The standard npm suite passed, including two-browser sync, conflicts, backups, accessibility and provider fixtures. Reran recognition and study checks after the grain rule. Chromium simulated 320×640, 375×667, 390×844 and 430×932 layouts. Browser coverage also included gallery changes, consent, errors, expiry, scan next, manual fallback, offline cached assets and rejected requests.
* WebKitGTK at 390×844 on Linux used a real public Campari file in both file inputs through offline save. A first run under concurrent load missed the suggestion. Both inputs passed in isolation. This was desktop automation with a file chooser.
* The opt-in device test round-tripped 32,883,534 bytes of synthetic data in 52 three-image records. It checked truncation, stale-tab protection, reload, offline edits, removal and search. Device quotas, browser eviction, memory and backups remain constraints. No Firebase release or new cloud photo storage. See [gallery and capacity](PHOTO-GALLERY.md).
* From v2, run `npm run build:lab` and `node serve-lab.js 3002`. Place public files named as in the manifest in a temporary directory. Run `node ops/independent-ocr.js docs/label-panel.jsonl /path/to/photos > /tmp/public-ocr.jsonl`, then `node ops/score-panel.js /tmp/public-ocr.jsonl`. Changed outputs require re-review. The manifest contains reviewed IDs only for relevant proposals. An absent ID is not proof of a missing catalog bottle.
* Run `node ops/device-test.js`, `node ops/gallery-test.js`, `node ops/gemma-live-test.js` and `node ops/private-assets-test.js` against the lab. For the private package, restore the unchanged public practice JSON from the previous private build into lab-dist. Run `node ops/build-private-lab.js /tmp/new-private-build` with a fresh path and `node ops/private-lab-test.js /tmp/new-private-build`. Both work without an account or secret. The packager checks the practice file hash and fails on changed server adapter boundaries. It does not publish.
