# Covert Social 2.1 · real photographs

27 December 2026 · [Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1) · development only. This supersedes the photo pilot in [the first recognition report](RECOGNITION.md). See [pricing, permissions and automation](MARKET-SOURCES.md).

## Alternative suggestions after 32a7f1d

The same [US](docs/recognition-us.json), [Scotch](docs/recognition-scotch.json) and [alternate-view](docs/alternate-views.json) files were replayed with the original JPEGs and with the editor’s 0.79 JPEG quality on a canvas. All 31 photographs are from [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), database ODbL. Hash checks run before preprocessing. The second pass uses the same labels. These are development results, not 62 independent observations.

| 22 photos with reference expression IDs | Exact first | Wrong first | Brand or family only | No result | Wrong alternatives in positions 2–3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original, before | 7 | 0 | 7 | 8 | 12 |
| Original, revised | 8 | 0 | 7 | 7 | 0 |
| Editor JPEG, before | 8 | 0 | 6 | 8 | 12 |
| Editor JPEG, revised | 8 | 0 | 6 | 8 | 0 |

The other nine photos lack a verified expression ID. Both revised passes returned two unverified specific suggestions (Bulleit and Glenlivet), one partial and six empty results. They are excluded from both correct and incorrect counts. Two photos show Pendleton Original. Exact here means matching a catalog expression, without verifying volume, release or individual bottle.

Six photos produced two incorrect alternatives each. Jim Beam Devil’s Cut, Knob Creek Single Barrel Reserve, Bulleit Bourbon, Maker’s Mark 46, Talisker Port Ruighe and Balvenie DoubleWood 12 shared enough words with other catalog entries to fill the list. The revised matcher requires distinguishing evidence for alternatives and keeps a leading family result at family level. Regression tests preserve two choices when both Storm and Skye are visible. A cask-strength marking rules out the ordinary Glenfarclas 12. A batch-specific edition still requires the batch.

Rebel 100 improved on the original photo. The clipped brand, adjacent number, complete Kentucky Straight Bourbon wording and independently printed 50% ABV supported one review suggestion. The editor JPEG corrupted a second word, so the app withheld that suggestion. Conversely the editor rendered the Glenfarclas brand clearly enough for an exact 12-year suggestion while the original returned a partial. Every photo suggestion still requires confirmation. No external reader requests or automatic selections occurred.

To repeat with the combined manifest described below, run the following from v2 after building the gift bundle. Editor mode isolates JPEG encoding at these source dimensions and does not simulate a physical camera or barcode detection.

```sh
node photo-study.js /path/to/combined.json /path/to/photos
node photo-study.js /path/to/combined.json /path/to/photos "" editor
```

## Proof and age replay after cd595bf

The offline Chromium study used 31 SHA-256 verified images, comprising [15 US](docs/recognition-us.json), [six Scotch](docs/recognition-scotch.json) and [ten additional views](docs/alternate-views.json). Credit to [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) for photographs and ODbL for database content. No photos or transcripts are in this report. These are development examples, including repeated products, similar labels and back views. They do not estimate accuracy on unseen bottles.

| First suggestion on 22 photos with assigned expression IDs | cd595bf | Revised |
| --- | ---: | ---: |
| Exact expression | 7 | 7 |
| Incorrect specific expression | 1 | 0 |
| Brand or family only | 7 | 7 |
| No suggestion | 7 | 8 |

Exact means that the catalog expression ID matches the manifest. Volume, batch, release and individual bottle identity are outside that score. The seven hits cover six distinct IDs, including two views of Pendleton. The other hits are Jim Beam Devil’s Cut, Bulleit Bourbon, Maker’s Mark 46, Talisker Port Ruighe and Balvenie DoubleWood 12. Twelve incorrect specific alternatives remained at ranks two and three combined. No automatic selections or external reader requests.

Nine images lack assigned IDs. Two returned specific suggestions of unverified accuracy, one returned a partial suggestion and six returned nothing. The new guards remove Smooth Ambler on Rebel 100 and Japanese Royal whisky on Crown Royal. Only Rebel has an assigned ID. Similar-label checks include Bulleit Bourbon versus Barrel Strength, Maker’s Mark variants and multiple Jack Daniel’s images. The Jack Daniel’s photos returned partial matches or nothing.

The scanner reads reversed stacked age text on Glenfarclas 12. Knob Creek’s full photo and focused crop produced different corruptions of the proof unit. Both offer 120 proof for review. Rebel’s truncated proof unit offers 100 proof alongside the printed 50% ABV. Neither proposed edit counts as a direct proof read. The scanner did not resolve Knob Creek’s age. In the mobile editor, selecting a correction changes only the transcript. Search again and explicitly accept the printed details to populate blank fields. Verified this flow with the two proof examples and checked the Glenfarclas age separately. The editor can resize photos before OCR, so editor spot checks are separate from the original-file benchmark.

To reproduce, concatenate the three JSON arrays above in order, keep the manifest filenames (or code plus .jpg), build the gift bundle and run the photo study with that combined manifest and local image directory. The report counts incorrect lower-ranked alternatives separately. The Gemma benchmark without --live also checks the two reviewed crops.

## What to expect

Use **Add bottle → Camera** or **Photo library**. Start online for the first model download. Try a front label and then a barcode. For background bottles, choose **Focus on part of the label**, adjust the frame and tap **Read this area**. This re-encodes a local selection and keeps the original draft photo. The physical iPhone checks still needed are glare, multiple bottles, upside-down text, HEIC capture, memory pressure after repeated scans, working offline after the first load, and camera access after installing to the home screen. The isolated lab has no login and forgets test inventory on reload. In the full collector app, saving a photo still saves it with the bottle.

Barcode detection runs before OCR in the editor. These measurements isolate OCR and catalog ranking. On 40 separately generated UPC images, 40 decoded, 36 matched checked references and four required manual entry. For 36 known typed names, 17 qualified for specification completion, 18 for family details only and one required manual review. These are reference checks. The earlier [120-product independent typed check](RECOGNITION.md) found no overall improvement.

## Frozen comparison

| Sample and reader | Brand first / top 3 | Expression first / top 3 | No candidate | First / median / p95 ms | Peak RSS increase |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pilot, 23 · earlier 2.1 | 4 / 4 | 1 / 1 | 19 | 1518 / 1116 / 2407 | 96 MiB |
| Pilot, 23 · local neural | 16 / 17 | 6 / 7 | 4 | 2294 / 673 / 1721 | 222 MiB |
| Pilot · fixed crop | 12 / 12 | 5 / 6 | 7 | 2097 / 558 / 1670 | 241 MiB |
| Pilot · contrast | 15 / 16 | 4 / 5 | 5 | 2077 / 719 / 2077 | 274 MiB |
| Pilot · both | 12 / 12 | 5 / 6 | 6 | 1765 / 706 / 1491 | 242 MiB |
| New photos, 15 · earlier 2.1 | 1 / 1 | 1 / 1 | 14 | 561 / 809 / 1518 | 94 MiB |
| New photos, 15 · local neural | 9 / 9 | 3 / 3 | 4 | 2375 / 615 / 2375 | 170 MiB |

**New photos** yielded 60% brand recall, 3/11 (27%) exact expressions among assignable examples, 3/15 (20%) overall and 4/15 (27%) unanswered. Two nonempty results missed the strict brand test. Every OCR suggestion required confirmation. Zero auto-fills means there are no automatic decisions from which to estimate precision. A correct expression does not establish volume, batch or year. Median improved while the first scan, p95 and memory on this small sample got worse.

[Development set](docs/recognition-pilot.json) includes 19 reference and four Ontario photos used during development. Thirteen IDs are proxies. [Additional sample](docs/recognition-us.json) was frozen in a272c0f after the matcher change in 3242de5 and before comparison. From 175 eligible [Ontario snapshot](https://github.com/chowe123/LCBO-Data/blob/15af8ca3db1b9731e7b147a488ed5d467f8b512d/lcbo_all_products.csv) US whiskey candidates we queried 92 distinct codes including 26 targeted requests for scarce expressions. We stopped on rate limiting and resumed after cooldown. Only 15 yielded the tested public 400 px front files. The sample includes Blanton’s, Knob Creek, Baker’s, Bulleit Barrel Strength, multiple Jack Daniel’s sizes and 375 mL Skrewball. New files can overlap previous brands or expressions. Scarce vintages are poorly represented. This is a small availability sample with one reviewer.

Brand is lowercase ASCII letters and digits after stripping punctuation and spaces. A longer brand field such as WhistlePig PiggyBack fails the strict Whistle Pig check. Rebel was judged by the printed name. Eleven images have a catalog expression ID. An uncertain single barrel, batch, dark reverse label and missing catalog expression have no ID. None counts as an expression hit. No tuning on these judgments. Fresh, independently reviewed photos are needed for another iteration.

| Public code | Brand first | Expression first | No suggestion | ms |
| --- | --- | --- | --- | ---: |
| 0080244002039 | – | – | yes | 2375 |
| 0080686005018 | yes | – | – | 520 |
| 0080686015406 | – | – | yes | 512 |
| 0080686016816 | yes | – | – | 966 |
| 0082000744535 | yes | yes | – | 587 |
| 0082000778516 | yes | – | – | 759 |
| 0082184080894 | – | – | yes | 208 |
| 0082184080900 | yes | – | – | 1100 |
| 0082184080924 | yes | – | – | 956 |
| 0085246500101 | yes | yes | – | 615 |
| 0088352133942 | – | – | – | 830 |
| 0721059847506 | yes | – | – | 450 |
| 0811538019323 | yes | yes | – | 350 |
| 0850001901116 | – | – | – | 781 |
| 0860265002450 | – | – | yes | 151 |

### Failure analysis and device cost

- A sideways Jack Daniel’s label (082184090466) became readable after clockwise rotation. A Macallan box behind Jameson led to a competing-brand check. Neither brand gets an inferred strength. Tiny curved script, glare, dark or reverse photos, skew and incomplete catalog entries remain common limits. A fixed center crop lost useful text. Contrast alone lost one top-three brand. The optional user-selected crop came after the benchmark and has no measured recall claim.
- The worker uses English PaddleOCR v3 detection and v4 recognition via [paddle-ocr-onnx-models](https://github.com/ocavue/paddle-ocr-onnx-models) 0.2.0 and RapidOCR (Apache 2.0), with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.24.3 (MIT). The build includes vision-notices.txt. It limits detection to 576 px, reads up to ten oriented lines and releases the single-threaded worker after 30 seconds idle. Three lazy assets total about 22 MB. A service worker caches them after use. Unsupported or cold offline devices can use Tesseract, also available under **Review label text**.
- Headless Chromium on Linux, touch viewport 375 × 812. One pass per condition, warmed catalog, loopback assets, from photo input to candidates, including the first model load. No external calls. Excludes autofocus, barcode processing, internet download and human review. Peak RSS sums Chromium process RSS at 100 ms intervals above the warmed baseline. It can count shared pages twice or miss short peaks. These measurements cannot predict iPhone memory use.

### Reproduction and attribution

Use Node 24, npm ci and npm run build:gift in v2. Provide local, unmodified JPEG files named by code with a .jpg suffix. SHA-256 checks are mandatory. The public source URLs for the new sample are in the manifest. Photos are credited to [Open Food Facts contributors](https://world.openfoodfacts.org/data) under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), product database ODbL. No images or customer data are included. Observe request limits, attribution and third-party label rights.

```sh
node photo-study.js docs/recognition-us.json /path/to/photos
node photo-study.js docs/recognition-us.json /path/to/photos /path/to/e7adf42/v2
node photo-study.js docs/recognition-pilot.json /path/to/pilot "" contrast
```

For the earlier reader build the e7adf42 gift artifact separately. The last argument also supports crop or combined. Fixed crop uses 80% width and 64% height, rescaled. Contrast is 140%.

### Catalog additions

- [Whiskey, Beer and California Wine Label Metadata](https://huggingface.co/datasets/cola-cloud/whiskey-beer-and-california-wine-label-metadata/tree/2e18c0fbad90a18ced4dd7cafa2e8f1562a44aa3) by COLA Cloud LLC, 2026, based on TTB Public COLA Registry records, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Run `node intelligence/prepare-approvals.js /path/to/cola_sample.csv`. The pinned 150 approvals include 50 whiskey records and 20 with codes. Remove two sharing a code and one missing product, combine brand and product and keep 17 review-only suggestions with date and approval ID. Approval does not verify current availability, proof or size. No images or endorsement implied.
- The pinned 12,473-record inventory remains the primary catalog. A separate 10,489-title DramValue index offers spelling leads on eligible typed misses only. It never supplies valuations.
- Nine visually reviewed Open Food Facts images have exact barcode and file digest checks. A compatible checked bottle with an empty photo can receive a draft image after a permitted lookup. Different bytes require review. A saved response test for Maker’s Mark dropped the staged image on a change from 750 to 700 mL. Unrelated photos and explicit removals are protected. No photo is sent to a recognition service.

### Gemini assessment

The [Firebase AI Logic SDK](https://firebase.google.com/docs/ai-logic) supports a Gemini Developer API backend, structured output and limited-use App Check tokens. [Study code](intelligence/label-study.js) builds a real Firebase SDK response schema for visible brand, expression, strength, volume, age, release and batch, plus evidence and ambiguity. It checks fixture replies against an independent local transcript, rejects unsupported claims and only returns review candidates. It cannot recover words entirely missing from that transcript. No API transport, model account, key, image transmission or Google Search grounding is enabled. No Gemini accuracy or latency result is available.

Direct access to [model availability](https://firebase.google.com/docs/ai-logic/models), [Spark pricing](https://firebase.google.com/docs/ai-logic/pricing?api=dev), [terms](https://ai.google.dev/gemini-api/terms) and [model pricing](https://ai.google.dev/gemini-api/docs/pricing) returned proxy 403. Before enabling a study, verify eligible no-billing model and quota, personal app eligibility, adult/region rules, retention and free-content training terms. Require explicit approval for isolated Spark provisioning, enforce App Check and project caps, and refuse paid fallback. Use synthetic or separately authorized crops only, with visual exclusion of faces, private text and background and explicit per-image consent. Never send an original file, identity, catalog or collection. Compare the same frozen JPEG set only if its rights cover external inference. The current crop control runs entirely locally.

## 29 December 2026 · Mixed spirits development set

[Regression data](docs/mixed-review.json) contains public label readings and reference metadata only. Source photos © Open Food Facts contributors, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), [database ODbL](https://world.openfoodfacts.org/data). The adapted label fixture is shared under CC BY-SA 3.0. The first 12 reuse the local [public practice crops](ops/gemma-crops.json), the remaining five use the complete 400px source converted to PNG. No customer photos. No GTIN, name or device reading sent to Gemma. One Cloudflare call per image. Timings measure the API and validation only (median 3.21 s, slowest 10.46 s).

Run `node research-study-test.js` to replay cached observations without inference. The score counts only an exact catalog expression ID. Unknown references, a suggested transcription, brand-only hits and abstentions are uncertain. No claim about volume, year or batch. The Bulleit Barrel Strength photo has no assigned ID and remains uncertain for both readers. This is a development set used for tuning, not a held-out accuracy estimate.

| Reader | Exact | Incorrect | Uncertain |
| --- | ---: | ---: | ---: |
| Offline first choice | 6 | 0 | 11 |
| Cloudflare plus device, previous decision rule | 5 | 0 | 12 |
| Same live readings with revised confirmation rule | 8 | 0 | 9 |

The revised matches were Bulleit Bourbon, Rebel 100, Talisker Port Ruighe, Balvenie DoubleWood 12, Tito’s Handmade Vodka, Tanqueray Flor de Sevilla, Bacardí Superior and Bombay Sapphire. The last three had independent brand-only hits and complete distinctive expression wording. The revised rule checks the same wording on the label and in the catalog, rechecks for competing candidates and rejects contradictory strengths. It does not assign catalog proof to a missing label field.

Held for review were Bulleit Barrel Strength, two Jack Daniel’s Old No. 7 views, Maker’s Mark 46, Wild Turkey, Pendleton, WhistlePig PiggyBack, Glenfarclas 12 and Olmeca Altos Plata. The latter contained a possible batch. Of the nine, one Jack Daniel’s and Glenfarclas offered unverified text for manual confirmation. All others stayed in manual or offline review. Zero incorrect accepted IDs does not imply zero OCR errors. The new five-image subset contains two gins and one each of vodka, tequila and rum. Broader coverage and independent iPhone testing are still needed.

## 29 December 2026 · Nine new mixed-spirit photos

[Public readings and source hashes](docs/independent-review.json) © Open Food Facts contributors, [photos and adapted fixture CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), [database ODbL](https://world.openfoodfacts.org/data). No customer photos or image files in Git. Eight full 400-pixel images and one Rémy Martin label crop (left 54, top 98, right 229, bottom 303, exclusive right and bottom) were re-encoded to PNG. A repeated tequila image and an unreadable back panel were excluded before inference. The Chromium reader and Gemma received the same pixels. Only image pixels and the fixed prompt went to Workers AI. Nine live calls, one per photo. Median 3.18 seconds, longest 16.00 seconds, excluding local OCR.

The images are distinct from the earlier 17. For a common baseline, replay all nine readings with the rules frozen at 5b43a4f. Changes were made in stages as readings came in. The revised scores are regression results on those same readings, not a second independent evaluation. An exact result requires the visually checked expression ID. Count the first concrete offline suggestion and the combined review's offered ID separately. Brand-only results, tentative text and an unverified Aperol variant count as uncertain. No inference about package size or batch.

| Method | Exact | Incorrect | Uncertain |
| --- | ---: | ---: | ---: |
| Original offline first choice | 6 | 1 | 2 |
| Original combined review | 3 | 0 | 6 |
| Revised offline first choice | 7 | 0 | 2 |
| Revised combined review | 6 | 0 | 3 |

Both revised paths identified Campari, Ricard Pastis de Marseille, Johnnie Walker Red Label, Disaronno Originale, Absolut Vodka and Baileys Original Irish Cream. Ricard no longer suggests Pastis 51 without its number. A translated cream descriptor alone cannot establish Espresso Creme. An explicit colour label now resolves to the matching unique unaged catalog expression when both records agree.

- Rémy Martin 1738 Accord Royal was incorrectly ranked as Extra offline. The revised first choice is 1738. Gemma omitted 1738, so the combined review stays uncertain.
- The sideways Jameson label lost its first letter locally. Gemma's text remains a manual suggestion. A single Triple Distilled no longer promotes Triple Triple.
- The original two paths suggested Aperol. Its exact variant is unverified. Gemma reported 15% against a catalog entry at 11%. The offline suggestion still needs checking. The combined review now abstains. Bare percentages are normalized only inside the quoted ABV field.

Run `node research-study-test.js` to reproduce the revised decisions without network calls. The sample is too small to estimate reliability across spirits or physical iPhones.

## Private preview 9 · Primary photo workflow

Reproduced the reported text in Linux WebKitGTK 2.52 at 390 × 844 using the version 8 Site bundle (2f9afb3) behind a loopback HttpOnly cookie gate. The main Photo library path removed the live panel. Catalog and vision requests omitted the session cookie and received 403. The rejected catalog initialization promise persisted across later attempts.

The private preview now uses same-origin credentials for its static catalog, offline installation, OCR models and sample labels. Catalog integrity verification remains mandatory. Initialization can retry. The two primary file inputs now start one consent flow for new bottles. The saved collection photo stays in tab memory. Changing the selection invalidates the previous review. The server receives only the reviewed pixels and device text after consent. Only pixels and the fixed prompt go to Cloudflare.

Version 9 Site source a7b9310, lab build f93d17e5b2317aedd472. Ran both Camera and Photo library in Linux WebKitGTK against the locally served matching Worker and client with a simulated owner session and real Workers AI. The automated file chooser supplied the same licensed Campari front photo from [the independent manifest](docs/independent-review.json) to each control. Both runs returned Campari Aperitif Liqueur and displayed it in the collection after explicit confirmation. Two passes on one photo, no new accuracy sample. No physical iPhone, camera sensor, native iOS picker or Safari session was available. Sites confirmed owner-only deployment. The workspace HTTPS proxy denied the preview hostname, so no live end-to-end hosted verification was possible.

For regression checks, run `npm run build:lab` then `node ops/private-assets-test.js`. The latter uses a synthetic label, protected static assets, a temporary catalog failure, a disconnected reload and zero uploads. With `node serve-lab.js 3002` running, `node ops/gemma-live-test.js` tests both primary inputs against simulated provider outcomes and `node premium-test.js` checks phone layouts.
