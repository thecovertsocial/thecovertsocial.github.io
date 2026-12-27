# Covert Social 2.1 · Gemma bourbon comparison

27 December 2026 · development only · code 55c7b67 and 435628e

The owner verified Workers Free, no payment method, Gemma 4 26B A4B IT vision availability and the daily free allocation. The managed HTTP secret works with the ordinary Bearer header and Node 24 environment proxy. Live token verification and the account's exact model search both returned HTTP 200. The token is active and the model is listed. The operator confirmed one successful inference in account analytics. The study has no usable hosted score yet. Cloudflare denied the account-scoped GraphQL query for today's aggregate `aiInferenceAdaptiveGroups.sum.totalNeurons` even though the HTTP transport returned 200. The initial read-only checks used no inference. The browser app continues to use offline recognition. Only the separate Node study can call Gemma. This supersedes the transport status in [the earlier handoff](HOSTED-VISION.md).

## What is ready

- [Benchmark](ops/gemma-benchmark.js) runs the existing neural reader and catalog on identical label pixels before offering a hosted comparison. By default it runs only on loopback. The live option uses a synthetic smoke check followed by no more than two approved real crops. Each trial is interactive. Do not repeat runs to evade the cap.
- [Study transport](ops/gemma-trial.js) sends only a fixed instruction and re-encoded cropped PNG to `@cf/google/gemma-4-26b-a4b-it` on the one configured account. The token stays in Node and is removed from the environment before starting Chromium. No gateway, tools, search, logging of model text, redirects, retries or paid fallback. No external connection from the photo reader. No automatic inventory writes.
- [Quota gate](ops/cloudflare-vision.js) requires an explicit current Free plan check and a same-day usage reading no more than five minutes old and newer than the last response. It requires at least 100 Neurons left. This buffer is not a cost estimate or a guarantee. The account's hard Free limit, no paid route and no linked gateway are essential. Require fresh usage after each request. Stop on delayed metering, exhausted quota, model agreement, denial, malformed transport, unknown usage or plan change. An aborted call may still consume quota.
- [Privacy](https://developers.cloudflare.com/workers-ai/platform/data-usage/) covers standard stateless inference. Operational metadata and security, safety or legal exceptions still apply. Do not send sensitive data. No customer photo, collection, credential, transcript or account identity in the prompt.

## Run locally without a provider

From v2 use Node 24, npm ci and a local Chromium installation. Set CHROMIUM to its executable when it differs from /usr/bin/chromium. Install dependencies and build before making any credentials available.

```sh
npm run build:gift
node recognition-test.js
node research-study-test.js
node ops/gemma-benchmark.js /path/to/reviewed-images
```

The only accepted inputs are unmodified JPEGs named `0080686005018.jpg` and `0080686016816.jpg` from [the pinned manifest](docs/recognition-us.json). Each input must match SHA-256. The manually inspected rectangles in pixel coordinates (left, top, width, height) are Jim Beam Devil's Cut (25, 208, 135, 151) and Knob Creek Single Barrel Reserve (3, 133, 176, 225). Both avoid people and surroundings. Original images by [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), database ODbL. The study crops labels locally. The contributor license does not resolve third-party artwork rights. Confirm permission for external processing before each crop or stop. No images committed.

## Live steps for the authorized operator

1. In the configured workspace run `node --use-env-proxy ops/cloudflare-preflight.js`. Expect an active token, configured account, listed model and both HTTP codes 200. This command only makes read-only GET requests to api.cloudflare.com. The live runner repeats these checks. Leave the managed secret and account variable in place. Never paste either into chat, code, command arguments, browser storage or logs.
2. Open the [Cloudflare Workers AI dashboard](https://dash.cloudflare.com/?to=/:account/ai/workers-ai) on the verified account. Refresh the daily allocation panel. Record **Neurons used today** against the 10,000 limit and current UTC timestamp to the second. The day begins at 00:00 UTC. A rolling 24-hour chart, request count, missing data or a stale estimate cannot substitute. No additional token permissions needed for manual verification.
3. Verify Workers Free, no paid route, and at least 100 Neurons remaining. If any check fails or the reading is unavailable, run offline only.
4. In a trusted interactive terminal run `node --use-env-proxy ops/gemma-benchmark.js /path/to/reviewed-images --live`. Check the local scores first. Approve the synthetic label only. Enter the prompt's FREE confirmation with actual used Neurons and the observation time in YYYY-MM-DDTHH:mm:ssZ format. The reading expires after five minutes. Check the dashboard again after each result and wait for usage to be reflected before the next crop. Approve only if eligible, rights-cleared and still free. Any other response stops the trial.
5. Record field scores, model time and the observed usage delta without publishing raw photos or credentials. No production acceptance based on this small development sample.

## First live attempt · 27 December 2026

The first synthetic label reached Gemma in the 17:12 UTC minute bucket. The operator's later account analytics confirmed one successful inference, zero provider failures and about 7.21 Neurons used. The earlier zero reading preceded the request. This observation is specific to one small synthetic image and does not predict the cost of a real label. The runner stopped without a score. No automatic retry, real photo upload or production change. The previous generic failure did not preserve status or response details.

Two requests remain in the three-request study. Require a fresh daily reading before the next synthetic test. If the synthetic check passes, at most one real crop may follow after a further usage check and rights clearance. Stop before the second crop. If the usage panel is missing, an operator can request the account's successful live Workers AI analytics query from midnight UTC through now with total Neurons, request count and exact UTC query time. Send only the numeric totals and the timestamp immediately. Never substitute message receipt time.

Read-only model schema checks found all six top-level request fields and JSON object mode. The updated study reports a fixed failure stage and HTTP status where available. No provider text is logged. Empty tool call arrays are accepted, actual tool calls rejected. The cause of the first stop remains unknown.

## Results so far

| Test | Local result | Hosted result |
| --- | --- | --- |
| Synthetic Example Reserve | 6/6 fields including proof, age, batch and release year | Provider confirmed success, no usable score |
| Devil's Cut crop | First catalog suggestion improved from brand only to the correct expression | Pending |
| Knob Creek crop | Correct family first. Exact ID withheld. OCR misread 120 proof, so no strength or age inferred | Pending |

The real comparison crops are known development examples with no verified batch or release year. No real-world batch accuracy claim. Brand and expression checks compare normalized text. Other fields require explicit printed wording. The smoke label is fictional, so its catalog rank is irrelevant. The hosted report separates raw field matches from independently corroborated fields and local ranking. A raw hit alone cannot populate a record. The local evidence requirement can withhold a correct hosted reading when OCR misses a word.

On the original 48 public photos, first brand was 28/48 and first exact expression 11/31 assigned, 12/31 in the first three. No automatic selections and no external requests. These aggregate counts were unchanged. In the nine bourbon examples from [the US replay](docs/recognition-us.json) excluding Tennessee, Canadian, rye and flavored whiskey, first brand was 6/9 and first exact expression 3/7 assigned. A family-only result does not count as an exact ID. A broader independent comparison needs new, explicitly cleared labels with legible batch and release data.

The preview now shows the printed details before filling blank fields. Test **Review label text** with `Kentucky Bourbon Batch #A-124 Release 2024 12 years 112 proof`. Confirm that the review offers all four fields and does not change the valuation. Try a second conflicting batch. Founding dates and ordinary small batch wording do not qualify. Test again on physical iPhone hardware.
