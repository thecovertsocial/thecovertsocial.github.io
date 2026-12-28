# Covert Social 2.1 · Gemma bourbon comparison

27 December 2026 · development only · public crop diagnostics complete

The owner verified Workers Free, no payment method, Gemma 4 26B A4B IT vision availability and the daily free allocation. The managed HTTP secret works with the ordinary Bearer header and Node 24 environment proxy. Live token verification and the account's exact model search both returned HTTP 200. The token is active and the model is listed. The operator confirmed one successful inference in account analytics. The second request yielded a raw score. The hosted review remains unverified. Cloudflare denied the account-scoped GraphQL query for today's aggregate `aiInferenceAdaptiveGroups.sum.totalNeurons` even though the HTTP transport returned 200. The initial read-only checks used no inference. The browser app continues to use offline recognition. Only the separate Node study can call Gemma. This supersedes the transport status in [the earlier handoff](HOSTED-VISION.md).

## Opt-in test on a new photo

On the private development lab only, choose **Add bottle → Live Gemma • new test photo**. Use **Take photo** or **Choose photo** inside that section. Adjust the frame to exclude faces, private details and everything except the label. **Review crop on device** runs local OCR. **Send this crop to Cloudflare** is the only action that requests external analysis. Use **Use offline only** to skip it. A supported suggestion requires **Confirm and fill draft**, then **Save bottle**. The test inventory lasts only for this tab. The public-label selector remains a separate replay.

The lab server only enables the analysis route when launched with an explicit preview host on port 3002 and the live flag. GET checks availability without photo data. POST checks the preview host, same origin, consent header, JSON type, consent field, body limit and active server credentials. The server receives the selected PNG and local transcript in memory. It strips image metadata again and sends only the re-encoded crop with fixed instructions to the canonical Workers AI route. It never forwards the transcript or form fields. Provider data is processed by Cloudflare under its [Workers AI policy](https://developers.cloudflare.com/workers-ai/platform/data-usage/). No automatic retry, gateway, paid fallback, photo logging or disk storage. Only filtered catalog suggestions reach the editor. Lack of corroboration, timeout, expired authorization and provider failures leave offline review available.

Run `node ops/gemma-live-test.js` with the lab running on 3002. This uses a generated canvas label and a local test server with a simulated provider, never an existing photo. It exercises explicit consent, confirmation and save, ambiguity, service failure, wrong model, offline-only choice, expiration and cross-origin denial. Run `node ops/gemma-lab-test.js 3002` separately to verify the public examples. These tests establish UI and validation behavior. They do not establish live accuracy or an active credential.

### Live check, 28 December 2026 UTC

The approved 24-hour account token has Workers AI Read and Write only. The server verified the account token and canonical model via read-only requests. Credentials were transferred encrypted, with the session outside the repository and web root in an owner-only file. Expiration disables hosted analysis. A live server must inherit the managed network proxy and certificate settings. The wake launcher lacked these settings during testing. If it starts without connectivity, the model check disables analysis and the scanner stays local.

Generated text on canvas was the only imagery used for the live checks. A mobile-layout test sent the chosen crop through the running private server with the configured host and origin via a local HTTP test bridge. Buffalo Trace reached review, confirmation and a temporary save twice. The fictional Sample Springs control returned uncertain with a blank draft. The earlier proxy failure fell back safely. No real camera photo, sample photo or public portal POST was used for these live checks.

## Private replay and offline rescan after 72e6821

In **Add bottle → Try Gemma • public labels**, select **Bottle 1** (Bulleit), **6** (Rebel 100), **10** (Talisker) or **12** (Balvenie). Check the proposed fields, confirm the draft, and save. Bottle 2 demonstrates a withheld result. Refreshing clears the tab inventory. The selector replays the previous 12 hosted results. The camera and library use the device scanner.

The lab server supports a second private port with `node serve-lab.js 3001`. Test it with `node ops/gemma-lab-test.js 3001`. Only static test files are served. POST requests to the root, sample file and inference path returned 404. The four confirmations and eight uncertain cases passed again. The preview is isolated from the server-side live runner.

The expanded study now retries clipped producer text at 3× scale with either zero or 96 pixels of white padding. The approved source rectangle and inference PNG stay unchanged. Rescanning must preserve every number, corroborate a second line and recover a single consistent candidate. An internal dropped letter also requires matching printed age evidence. Keep Jack Daniel’s variants apart when the only legible text is generic. On the same public photos, Pendleton and Glenfarclas 12 improved. The local study scored 7 exact, 0 incorrect, 4 uncertain and 1 unscored. This is a regression set, not an independent accuracy estimate. No new hosted responses were collected.

Before a fresh live test, check the current UTC-day Workers Free allocation and no paid route. Use the existing authorized connection or the interactive server-side command below. The CLI checks the public source code, image digest and rectangle bounds, requires approval for each crop and stops without secure credentials. It never accepts a browser upload. Rebuilding the lab clears the replay, so preserve a verified practice file separately for any rebuild.

## Private lab after f2565c3 · 28 December 2026 UTC

Use **Add bottle → Try Gemma • public labels** in the lab. Pick a crop, compare the proposed catalog fields against it, then choose **Confirm and fill draft**. Saving is separate and stays in the temporary lab inventory. Changing the form invalidates the suggestion. Camera and photo library scans continue to run locally. This is a replay of fresh hosted readings on approved public examples. No browser upload route exists.

### What changed

[Cloudflare's REST documentation](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) selects the model in the authenticated URL. The account's model schema requires `id`, `object`, `created`, `model` and `choices` for the synchronous completion. The model field is a string described as “The model used for the chat completion.” It has no documented equality or suffix rule. One pinned request configuration again yielded two IDs. Two photos returned the canonical name. The other ten photos and synthetic control shared one suffixed ID. No evidence establishes the internal routing reason or proves the two names are aliases.

Only the preview accepts the canonical ID or the fingerprint of that one observed full string as eligible for human review. A different suffix, unexpected model, incomplete completion, malformed fields or tool invocation cannot qualify. An identifier match cannot authenticate an arbitrary reply. Keep the direct account route, model preflight and no redirects. Ordinary study mode still requires the canonical name.

The earlier exact phrase test withheld every crop, eight on brand and four on expression. For example, local OCR clipped Rebel to four letters and joined words on Talisker. The new check runs each transcript independently through the same pinned catalog. Both must return one concrete, identical ID. The brand must fit the catalog label. The model must quote its fields. Unresolved ambiguity, unsupported releases and conflicting measured facts block the proposal. Measurements are filled only when independently corroborated. The draft uses catalog wording, never arbitrary model text. Two readings can still share a catalog error.

### Full flow on the same 12 public crops

| Outcome | Photos |
| --- | ---: |
| Correct catalog ID, browser confirmation and temporary save | 4 |
| Incorrect confirmed ID | 0 |
| Uncertain with reference ID | 7 |
| Uncertain without reference ID | 1 |

Bulleit Bourbon, Rebel 100, Talisker Port Ruighe and Balvenie DoubleWood 12 completed. Both Jack Daniel’s crops, Wild Turkey, Pendleton, WhistlePig and Glenfarclas lacked a unique local match. Maker’s Mark 46 and the unscored Bulleit Barrel Strength lacked agreement. The latter is excluded from correctness rates. The four proposals are a subset of the five correct offline rankings. This exercise demonstrates review coverage on known examples and does not establish an accuracy gain.

The existing connector sent a generated control and 12 hash-checked public label crops to direct Workers AI on Workers Free. The control matched all six fields. Usage reported by these 13 calls was 97.5455 Neurons after the UTC reset. No account-wide reading was available. The parsed responses were replayed locally through the preview validator and trial adapter without another inference. Connector replay does not measure original HTTP headers or latency. Browser checks confirmed all four drafts, saved them, checked the eight withheld cases and exercised stale edits and unavailable data.

### Reproducing the lab

Build the gift reader and private lab first. With server-side credentials configured, the optional interactive command `node ops/gemma-benchmark.js /path/to/reviewed-images --preview-live` uses the pinned crops below, asks for the current free allocation and individual consent, and prepares `lab-dist/gemma-practice.json` only after a complete run. The connector run used the same request builder and validator separately without binding credentials to Node. No API key belongs in the browser. Only public crops, attribution and filtered catalog details are in the ignored practice file. Rebuilding the lab clears that file. With the local lab running, `node ops/gemma-lab-test.js` tests the confirmation path without inference. The following entries describe earlier runs.

## Expanded comparison after 291f84f

On 27 December 2026 the connected account received one generated control and 12 public label crops through direct Workers AI. The configured model was `@cf/google/gemma-4-26b-a4b-it` in the URL and body throughout. The [model documentation](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) and the account's `ai/models/schema` describe the request model and a required output string, `result.model` in the REST envelope. The schema describes it as “The model used for the chat completion.” It supplies no equivalence rule for suffixes.

The control and 11 photos returned the same eight-letter suffix. Searching the exact returned identifier gave zero exact catalog matches and querying its schema returned HTTP 404, code 6002. The standard Bulleit photo returned the canonical ID and passed identity validation with the same request configuration. This variation does not establish which backend served the other calls. Keep exact equality until Cloudflare documents the relationship. The canonical response failed local expression corroboration. **Zero hosted photo results cleared both gates.** No settings or credentials needed changing.

The control matched all six fields against generated text and local OCR. Separate diagnostic calls used the existing connector and replayed parsed envelopes through the local validator. The live CLI still stops on identity failure. The raw comparison below measures the top catalog suggestion from transcribed fields alone, even for rejected responses. No rejected output is available to the app. All photo suggestions require confirmation.

| Input on 11 assigned photos | Exact | Incorrect | Uncertain |
| --- | ---: | ---: | ---: |
| Offline OCR before | 5 | 1 | 5 |
| Offline OCR after | 5 | 0 | 6 |
| Raw hosted fields before | 9 | 1 | 1 |
| Raw hosted fields after | 9 | 0 | 2 |

Both used the same PNG pixels and catalog matcher without barcode or reference hints. Exact means the first concrete suggestion matched a pinned catalog ID. It does not verify volume, batch or vintage. Conflicts, missing suggestions, brand and family hints count as uncertain. Bulleit Barrel Strength had no assigned ID and is excluded from both denominators. The two Jack Daniel’s photos share an ID. The same cases informed and tested the fixes, so these are regression results.

| Photo | Offline after | Raw hosted after |
| --- | --- | --- |
| Bulleit Bourbon | Exact | Exact |
| Jack Daniel’s Old No. 7, two crops | Both uncertain | Both exact |
| Maker’s Mark 46 | Exact | Uncertain |
| Rebel 100 | Exact | Exact |
| Wild Turkey Bourbon | Uncertain | Exact |
| Pendleton | Uncertain | Exact |
| WhistlePig PiggyBack | Uncertain | Uncertain |
| Talisker Port Ruighe | Exact | Exact |
| Glenfarclas 12 | Uncertain | Exact |
| Balvenie DoubleWood 12 | Exact | Exact |

The tighter Jack Daniel’s crop produced a false offline match to Sour Mash Bourbon (2687). Generic process words no longer suffice and a numbered release needs its number. On Maker’s Mark 46, the hosted transcription included 46 and a conflicting 45% ABV. The matcher previously substituted ordinary Maker’s Mark (2323). It now withholds the incompatible expression. No lower-ranked suggestions appeared on the 11 assigned cases.

Run `node ops/gemma-benchmark.js /path/to/reviewed-images --offline-crops` after the gift build. The [crop list](ops/gemma-crops.json) specifies left, top, width and height. JPEG filenames are product codes plus .jpg. The [US](docs/recognition-us.json) and [Scotch](docs/recognition-scotch.json) manifests pin sources, SHA-256 and reference IDs. Original images by [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), database ODbL. Only manually inspected label rectangles were re-encoded. No images, transcripts or provider replies are committed. The expanded mode is offline only. The [scorer](ops/photo-score.js) measures raw fields separately from the trust decision.

The 13 calls reported 96.9636 Neurons, including the control. Adding the prior four calls and the operator's 22.21 reading gives an estimated 149.20 of 10,000 assuming no concurrent use. This is not a refreshed account reading. Workers Free only, no paid route or deployment.

## Live diagnostic comparison after d3bc17f

This entry supersedes the earlier connection and pending photo status. The connected Cloudflare account listed the configured model. The standalone Node credentials remained unset. The operator reported 22.21 of 10,000 Neurons used on Workers Free. Four direct Workers AI calls reported 30.0273 Neurons in aggregate, giving an estimated 52.24 used if there was no concurrent usage. A refreshed account total was unavailable. No paid route, production changes, credentials or customer images were involved.

The first synthetic request specified the model in the URL. The second also supplied the canonical name in the JSON body, a field supported by the model input schema. Both returned the same unexpected eight-letter suffix on the canonical name. The exact name lookup did not list that suffixed form, and it did not match the catalog ID. The earlier lost responses cannot be identified from this observation.

**All four replies failed strict model identity validation.** We separately measured field matches in isolated diagnostics, without treating the suffix as an alias, returning results to the app or changing inventory. The connector supplied the parsed API envelope. The local transport fixture rewrapped that envelope for validation and did not measure original HTTP headers or latency. Both synthetic cases matched 6/6 raw and 6/6 against local evidence with no ambiguity. Only then did we use the two previously authorized hash-verified Open Food Facts crops below. No other images were sent. This was a separate diagnostic comparison outside the normal CLI, which stops on a mismatch.

| Case | Local scanner | Unverified hosted response | Neurons |
| --- | --- | --- | ---: |
| Generated label, URL only | 6/6 | 6/6 | 7.7909 |
| Generated label, URL and body | 6/6 | 6/6 | 7.7909 |
| Jim Beam Devil’s Cut | 2/2, exact catalog suggestion first | 1/2. Correct brand, extra expression wording | 7.2636 |
| Knob Creek Single Barrel Reserve | 2/3, family only. Proof offered for correction | 3/3 including 120 proof. No age | 7.1818 |

On the real crops both readers matched four of five scored fields. The independent evidence review withheld both hosted results, even when evaluated separately from identity. Jim Beam’s local OCR joined the brand words and Knob Creek’s corrupted proof did not corroborate the hosted value. The hosted output does not establish an exact bottle ID. Keep identity checks strict pending authoritative confirmation of the suffix. Do not extrapolate accuracy from these two examples.

## What is ready

- [Benchmark](ops/gemma-benchmark.js) runs the existing neural reader and catalog on identical label pixels before offering a hosted comparison. By default it runs only on loopback. Live mode is interactive and permits at most one request per selected case. The synthetic smoke test has one case. The synthetic suite has four cases. Photo mode keeps one synthetic gate followed by at most two separately approved crops.
- [Study transport](ops/gemma-trial.js) sends only a fixed instruction and re-encoded cropped PNG to `@cf/google/gemma-4-26b-a4b-it` on the one configured account. The token stays in Node and is removed from the environment before starting Chromium. No gateway, tools, search, logging of model text, redirects, retries or paid fallback. No external connection from the photo reader. No automatic inventory writes.
- [Quota gate](ops/cloudflare-vision.js) uses one operator-confirmed reading for the UTC day on the same account. The previous five-minute cutoff was local. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) specifies 10,000 Neurons per UTC day on Workers Free and failure above the limit. The hard plan cap and no paid route protect the budget. The local requirement of at least 100 remaining at baseline is a buffer only. Actual usage may change. The runner checks the date on every call, rejects future or previous-day timestamps and refuses other models, limits and paid routes. Stop on any error or plan change. No automatic retries. The three calls used in the original study were a local sampling decision. They do not exhaust the provider allocation. Before another live run, refresh the dashboard, check prior usage and confirm the plan again. A request count cannot measure concurrent or cross-process consumption.
- [Privacy](https://developers.cloudflare.com/workers-ai/platform/data-usage/) covers standard stateless inference. Operational metadata and security, safety or legal exceptions still apply. Do not send sensitive data. No customer photo, collection, credential, transcript or account identity in the prompt.

## Run locally without a provider

From v2 use Node 24, npm ci and a local Chromium installation. Set CHROMIUM to its executable when it differs from /usr/bin/chromium. Install dependencies and build before making any credentials available.

```sh
npm run build:gift
node recognition-test.js
node research-study-test.js
node ops/gemma-benchmark.js --synthetic-suite
node ops/gemma-benchmark.js /path/to/reviewed-images
```

For the original live CLI photo mode the only accepted inputs are unmodified JPEGs named `0080686005018.jpg` and `0080686016816.jpg` from [the pinned manifest](docs/recognition-us.json). Each input must match SHA-256. The manually inspected rectangles in pixel coordinates (left, top, width, height) are Jim Beam Devil's Cut (25, 208, 135, 151) and Knob Creek Single Barrel Reserve (3, 133, 176, 225). Both avoid people and surroundings. Original images by [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), database ODbL. The study crops labels locally. The contributor license does not resolve third-party artwork rights. Confirm permission for external processing before each crop or stop. No images committed.

## Live steps for the authorized operator

1. In the configured workspace run `node --use-env-proxy ops/cloudflare-preflight.js`. Expect an active token, configured account, listed model and both HTTP codes 200. This command only makes read-only GET requests to api.cloudflare.com. The live runner repeats these checks. Leave the managed secret and account variable in place. Never paste either into chat, code, command arguments, browser storage or logs.
2. Open the [Cloudflare Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai) on the verified account. Refresh the daily allocation panel. Record **Neurons used today** against the 10,000 limit and current UTC timestamp to the second. The day begins at 00:00 UTC. A rolling 24-hour chart, request count, missing data or a stale estimate cannot substitute. No additional token permissions needed for manual verification.
3. Verify Workers Free, no paid route, and at least 100 Neurons remaining. If any check fails or the reading is unavailable, run offline only.
4. For a future synthetic-only study run `node --use-env-proxy ops/gemma-benchmark.js --synthetic --live`. This mode reads no photo files and makes at most one inference. Omit --live for local testing. For a separate rights-cleared comparison substitute the reviewed image directory for --synthetic. Enter the actual observation once in the format `FREE <used Neurons> YYYY-MM-DDTHH:mm:ssZ`. Reconfirm consent per image. A real crop cannot follow unless all six synthetic fields pass both raw scoring and local corroboration. To isolate proof, age and batch differences, use --synthetic-suite instead of --synthetic. The four generated images share a fictional name. The first must pass before additional cases. Decline any prompt to stop.
5. Record field scores, model time and the observed usage delta without publishing raw photos or credentials. No production acceptance based on this small development sample.

## First live attempt · 27 December 2026

The first synthetic label reached Gemma in the 17:12 UTC minute bucket. The operator's later account analytics confirmed one successful inference, zero provider failures and about 7.21 Neurons used. The earlier zero reading preceded the request. This observation is specific to one small synthetic image and does not predict the cost of a real label. The runner stopped without a score. No automatic retry, real photo upload or production change. The previous generic failure did not preserve status or response details.

## Follow-up · 27 December 2026

All three study requests have been used, exclusively on the generated label. No real image sent. The second attempt scored 6/6 raw with no ambiguity in 2,375 ms. The all-or-nothing local review withheld all fields. Its exact rejection reason was not retained. The third attempt with explicit separate evidence instructions returned HTTP 200 but failed the exact model check. The returned identifier was absent or unequal. Do not infer an alternate model or accept unknown aliases. The final Neuron total is unmeasured.

The updated offline diagnostics distinguish missing, differently formatted and other mismatched IDs without printing provider strings. A fixture reproduced rejection of a combined brand and expression quote. Review now allows the complete adjacent name only when the same full phrase appears in local OCR and model evidence. Fixture tests passed. This explanation is a hypothesis for the second attempt. The original failure also remains unconfirmed. No live validation of the final changes or real-world accuracy claim.

## Offline follow-up after f92efdf

[Cloudflare’s model page](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) lists the configured request ID. It does not establish that a shortened response ID identifies the same model. Continue requiring exact equality. The parser now reports a missing @cf prefix or a bare model name separately from other mismatches. Both fail before scoring. Neither form was observed in a retained live response.

The offline benchmark replays a fixed successful response against the synthetic label’s actual Chromium OCR. The combined quote “Example Reserve” passed all six fields. This tests the current validator, without reconstructing the lost reply. The trial now reports the first failed review check using fixed labels and schema field names. Tests cover a raw brand hit withheld after an OCR disagreement, missing evidence, ambiguity, extra keys and rejection state across reads. No provider strings are included in the diagnostics.

No new inference or photo scores. The public JPEG host was blocked in this workspace. The crop results below are historical.

## Model envelope and validation follow-up

The [pinned Cloudflare schema](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/workers-ai-models/gemma-4-26b-a4b-it.json) requires a string model field in the synchronous chat completion. It does not specify a literal response value. The REST study checks result.model against the exact configured ID. The parser distinguishes a malformed result, an absent, blank or non-string ID, a misplaced ID and a legacy text response. Tests reject each before scoring and keep raw provider values private. No retained response identifies the historical mismatch. Offline synthetic replay passed six of six fields. The public crop tests used only the local reader. Proposed edits are excluded from model evidence.

For a future approved study, keep the restricted domain list and add api.cloudflare.com. Restore the account ID as CLOUDFLARE_ACCOUNT_ID and the existing account-scoped API token as a managed HTTP secret named CLOUDFLARE_API_TOKEN restricted to api.cloudflare.com. Apply to the running chat and perform the read-only preflight above. The previous trial record is historical. New runs use fresh Free checks and the interactive confirmations above. No broader access or paid route is needed.

## Additional diagnostics after 32a7f1d

The preflight keeps the catalog ID for the exact model name in memory when supplied. If a subsequent completion returns that ID in place of the canonical name, the run now reports a fixed diagnostic and stops before scoring. It never prints the catalog ID or treats an alias as verified. This tests one possible source of the mismatch. The original response is unavailable.

All four generated labels passed offline OCR and local corroboration with simulated responses, six fields each. Each variant changes only the proof, age or batch. Injected transports verified that one and four case runs stop at the selected count and that every request checks the quota. No hosted call was made. The active environment lacked the API host permission and both Cloudflare bindings.

## Historical results before the live crop diagnostics

| Test | Local result | Hosted result |
| --- | --- | --- |
| Synthetic Example Reserve | 6/6 fields including proof, age, batch and release year | 6/6 raw on attempt two, 0/6 corroborated. Attempt three rejected for model identity |
| Devil's Cut crop | First catalog suggestion improved from brand only to the correct expression | Pending |
| Knob Creek crop | Correct family first. Exact ID withheld. OCR misread 120 proof, so no strength or age inferred | Pending |

The real comparison crops are known development examples with no verified batch or release year. No real-world batch accuracy claim. Brand and expression checks compare normalized text. Other fields require explicit printed wording. The smoke label is fictional, so its catalog rank is irrelevant. The hosted report separates raw field matches from independently corroborated fields and local ranking. A raw hit alone cannot populate a record. The local evidence requirement can withhold a correct hosted reading when OCR misses a word.

On the original 48 public photos, first brand was 28/48 and first exact expression 11/31 assigned, 12/31 in the first three. No automatic selections and no external requests. These aggregate counts were unchanged. In the nine bourbon examples from [the US replay](docs/recognition-us.json) excluding Tennessee, Canadian, rye and flavored whiskey, first brand was 6/9 and first exact expression 3/7 assigned. A family-only result does not count as an exact ID. A broader independent comparison needs new, explicitly cleared labels with legible batch and release data.

The preview now shows the printed details before filling blank fields. Test **Review label text** with `Kentucky Bourbon Batch #A-124 Release 2024 12 years 112 proof`. Confirm that the review offers all four fields and does not change the valuation. Try a second conflicting batch. Founding dates and ordinary small batch wording do not qualify. Test again on physical iPhone hardware.
