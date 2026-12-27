# Covert Social 2.1 · Gemma bourbon comparison

27 December 2026 · development only · code d0a2f29

The owner verified Workers Free, no payment method, Gemma 4 26B A4B IT vision availability and the daily free allocation. The account's current usage remains unknown. The runtime exposes no Cloudflare account tool or token, and its proxy rejected CONNECT to api.cloudflare.com. No inference, resource creation, data upload or billing change occurred. The browser app continues to use offline recognition. Only the separate Node study can call Gemma. This supersedes the transport status in [the earlier handoff](HOSTED-VISION.md).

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

1. Check [today's Neuron usage](https://dash.cloudflare.com/?to=/:account/ai/workers-ai) on the same account. Check the period begins at 00:00 UTC, the daily cap is 10,000, and Workers is still Free with no paid fallback. Record the used count and current UTC observation time. Never assume zero. If there is no current reading, run offline only.
2. On this workspace the only additional outbound hostname required for model inference is **api.cloudflare.com** over HTTPS. If an existing account-scoped integration can supply authenticated requests, reuse it. Otherwise use [Cloudflare API tokens](https://dash.cloudflare.com/profile/api-tokens) → Create Token → Create Custom Token. Add **Account → Workers AI → Read** and **Account → Workers AI → Edit** per [Cloudflare's REST guide](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Include only the verified account. Set a short expiry. No billing, subscriptions, Workers Scripts, DNS, zone or administrator permissions.
3. Inject `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` only into the study process using a secure runtime or local secret manager. Never put either in a tracked file, chat, issue, command argument or browser. The account ID is the 32-character lowercase identifier in the dashboard. When using a managed proxy, Node 24 may need `--use-env-proxy`.
4. In a trusted interactive terminal run `node ops/gemma-benchmark.js /path/to/reviewed-images --live`. Check the local scores first. Approve the synthetic label only. Enter the prompt's FREE confirmation with the actual used Neurons and UTC time in YYYY-MM-DDTHH:mm:ssZ format. This is a manual attestation, not automatic metering. Check the dashboard again before each subsequent crop. Approve only if eligible, rights-cleared and still free. Any other response stops the trial. Revoke any temporary token after use.
5. Record field scores, model time and the observed usage delta without publishing raw photos or credentials. No production acceptance based on this small development sample.

## Results so far

| Test | Local result | Hosted result |
| --- | --- | --- |
| Synthetic Example Reserve | 6/6 fields including proof, age, batch and release year | Pending |
| Devil's Cut crop | First catalog suggestion improved from brand only to the correct expression | Pending |
| Knob Creek crop | Correct family first. Exact ID withheld. OCR misread 120 proof, so no strength or age inferred | Pending |

The real comparison crops are known development examples with no verified batch or release year. No real-world batch accuracy claim. Brand and expression checks compare normalized text. Other fields require explicit printed wording. The smoke label is fictional, so its catalog rank is irrelevant. The hosted report separates raw field matches from independently corroborated fields and local ranking. A raw hit alone cannot populate a record. The local evidence requirement can withhold a correct hosted reading when OCR misses a word.

On the original 48 public photos, first brand was 28/48 and first exact expression 11/31 assigned, 12/31 in the first three. No automatic selections and no external requests. These aggregate counts were unchanged. In the nine bourbon examples from [the US replay](docs/recognition-us.json) excluding Tennessee, Canadian, rye and flavored whiskey, first brand was 6/9 and first exact expression 3/7 assigned. A family-only result does not count as an exact ID. A broader independent comparison needs new, explicitly cleared labels with legible batch and release data.

The preview now shows the printed details before filling blank fields. Test **Review label text** with `Kentucky Bourbon Batch #A-124 Release 2024 12 years 112 proof`. Confirm that the review offers all four fields and does not change the valuation. Try a second conflicting batch. Founding dates and ordinary small batch wording do not qualify. Test again on physical iPhone hardware.
