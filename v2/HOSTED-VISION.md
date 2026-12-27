# Covert Social 2.1 · vision decision and scheduling

**Updated decision.** [The live terms review and scanner results](VISION-ELIGIBILITY.md) supersede the network and eligibility findings here. Keep Gemini Developer API disabled for this personal gift.

27 December 2026 · [Coordinator request](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1#issuecomment-8115027613) · development branch only

**Keep recognition local and require review.** The two hosted study adapters have passed synthetic tests. No live image has been submitted. There is no hosted accuracy, latency or remaining quota measurement. The previous [network findings](INTEGRATION-CHECKS.md) are superseded below. No account, resource, billing, permissions, inventory, storefront or production changes.

## What the network update unlocked

The published and running network configurations matched at revision 6. Both Google documentation hosts were listed. Early CONNECT requests failed, but fresh checks later succeeded. Public checks used no authentication.

| Request | Observed result |
| --- | --- |
| [Firebase model list](https://firebase.google.com/docs/ai-logic/models.md.txt), [pricing](https://firebase.google.com/docs/ai-logic/pricing?api=dev), [quotas](https://firebase.google.com/docs/ai-logic/quotas.md.txt), [data governance](https://firebase.google.com/docs/ai-logic/data-governance.md.txt) | HTTP 200. Stable `gemini-3.5-flash-lite` accepts image input and can generate text on the Gemini Developer API with no billing link on Spark. |
| `ai.google.dev/gemini-api/terms`, `/gemini-api/docs/usage-policies`, `/gemini-api/docs/pricing`, `/gemini-api/docs/rate-limits` | HTTP 301 to **aistudio.google.com** under `/docs/terms`, `/docs/usage-policies`, `/docs/pricing`, `/docs/rate-limits` respectively. Proxy denied CONNECT with 403 at the destination. |
| `cloud.google.com/terms/` and `/terms/service-terms` | Linked by Firebase governance. Proxy 403. |
| `ai.google.dev/gemma/docs/gemma_4_license` | HTTP 301 to `gemma.ai/resources/apache-2/`, then proxy 403. [Google's model card metadata](https://huggingface.co/google/gemma-4-26B-A4B-it/tree/4d7ae4984b7db7de8f8457170b3f1a419ee76d52) lists Apache 2.0. |
| `firebasevertexai.googleapis.com` and `api.cloudflare.com` | Both blocked at CONNECT. A proxy denial says nothing about the provider's account permissions. |
| `developers.cloudflare.com` and `supabase.com` | Proxy 403. Official upstream documentation was accessible via GitHub. No additional access needed for this comparison. |

For the next documentation review prioritize **aistudio.google.com**. The only other blocked terms hosts identified are **cloud.google.com** for Google's service terms and **gemma.ai** for the linked license. No broad domain allowance, console access or permission expansion requested. Cloudflare and Supabase connections were reported to the coordinator. This task does not expose account tools for either service. No authenticated Firebase session was available. Nothing here establishes the connected accounts' plans or entitlements.

## Hosted shortlist

### Firebase AI Logic with Gemini Developer API

- The [default Firebase SDK limit](https://firebase.google.com/docs/ai-logic/quotas) of 100 requests per user per minute is a separate ceiling. Actual Gemini model quotas are project-wide. Minute and day limits for requests and tokens, or capacity, may cause 429. Check actual staging quotas first. Never link billing. Avoid the Agent Platform backend.
- [Google's data governance guidance](https://firebase.google.com/docs/ai-logic/data-governance) specifically calls out Unpaid Services. Free pricing alone does not establish suitability for personal use, adult/region restrictions, content retention or training. Until applicable terms are reviewed, do not send photos or personal data.
- [Setup](https://firebase.google.com/docs/ai-logic/faq-and-troubleshooting) may enable two APIs, provision a service identity and adjust an API key restriction. Do not start the wizard. First verify existing Spark staging, billing status, both API states, App Check enforcement and quota controls read-only. If already approved and provisioned, the SDK uses **firebasevertexai.googleapis.com** for inference even with GoogleAIBackend. Do not allow direct Gemini key access. Validate the attestation route separately.

### Cloudflare Workers AI with Gemma 4

- [Cloudflare's model schema](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/workers-ai-models/gemma-4-26b-a4b-it.json) marks `@cf/google/gemma-4-26b-a4b-it` as vision capable. It is outside the [paid-method list](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/platform/pricing.mdx). Workers Free provides 10,000 shared Neurons per day, resetting at 00:00 UTC. Published input and output rates are 9,091 and 27,273 Neurons per million tokens respectively. Image token cost varies. Do not promise a scan count. The [text generation default](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/platform/limits.mdx) is 300 requests per minute. Development calls count.
- Verify Workers **Free**, no paid fallback or prepaid gateway, available allocation, model access and terms separately. If direct REST testing is subsequently approved, the [documented account permissions](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/get-started/rest-api.mdx) are **Workers AI Read** and **Workers AI Edit** on that single account for inference through **api.cloudflare.com**. No Scripts Edit, deployment, Supabase access, broad token or credential in chat is required. Do not change current grants.
- [Stateless inference policy](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/platform/data-usage.mdx) describes no training on customer content and only processing-time retention, with safety, security and legal exceptions. Operational metadata may be retained. Exclude gateways, logging, caching, storage, batch and stateful features. The [Llama Vision tutorial](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/guides/tutorials/llama-vision-tutorial.mdx) requires accepting Meta's terms. No agreement was submitted. The [use policy](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md) warrants separate review for regulated products.

## Study safeguards and live protocol

The [shared review](intelligence/vision-experiment.js) accepts a single cropped label, caller-confirmed rights and consent, and a local transcript. Neither the transcript nor any collection data belongs in a provider request. The review rejects ambiguity and claims absent from local evidence. It cannot recover words missing from the transcript. It returns suggestions only. A local text match cannot prove a unique release or batch. No pricing or automatic write.

The [server-only adapter](ops/cloudflare-vision.js) takes an injected authenticated transport. There is no default network implementation, secret lookup, browser entry point or live route. It re-encodes PNG pixels, fixes the host, path and model, forbids redirects, bounds input and response sizes, disables reasoning and streaming, and supplies a 12-second abort signal to the transport. Admission checks rely on a trusted study operator. A cap of three attempts per instance is only a test guard. Never recreate instances to bypass a limit.

Run `node research-study-test.js` and `node firebase-vision-test.js` after `npm ci` in v2. Synthetic tests exercise the Firebase SDK on a demo origin and the Cloudflare REST contract with fixtures. Cases include consent, ancillary PNG metadata, malformed input, evidence mismatch, cancellation, refusal, non-stop output, tool calls, oversized data, [provider errors](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers-ai/platform/errors.mdx) 5016, 5035, 3036, 3040 and timeout response 3007. On provider errors end the trial and retain manual entry. No automatic retry or account upgrade. A stopped request may already have consumed quota.

After terms, rights and staged authorization are independently established, first use one synthetic crop. Then freeze identical independently reviewed, authorized label-only crops and reference IDs before scoring both providers. Exclude private text, faces and surroundings. Use fresh front, side, glare, sibling variants and unknown controls. Record abstentions, unsupported fields, correct first and top-three expression, incorrect confident matches, latency and metered usage separately for raw transcription and local review. Use an external per-account budget guard. Stop on failure, unknown charges or quota. Store aggregate results only. Do not reuse contributor photos for hosted inference without separate clearance.

## Local experiment on real photographs

I checked the 38 product codes in the [pilot](docs/recognition-pilot.json) and [additional sample](docs/recognition-us.json). For each, I looked for a different source image ID, preferring an alternate selected front and otherwise the lowest available different numeric ID. Eleven files were available. I visually compared them with their reference images and excluded one collage before scoring. The [10 retained files](docs/alternate-views.json) include front, reverse, box and cropped views. They are new photos of known codes. Shared packaging, photographer or background may favor retrieval. These are **not** ten independent product discoveries. The expression labels are inherited catalog proxies by product code. Three have no assigned expression. An expression hit says nothing about release, volume, or year.

| First / top three hits on the same 10 photos | Brand out of 10 | Expression out of 7 | Same code out of 10 | Abstained |
| --- | ---: | ---: | ---: | ---: |
| App OCR and catalog without barcode | 3 / 3 | 1 / 1 | N/A | 6 |
| MobileNet V3 Small nearest images | 5 / 5 | 3 / 3 | 5 / 5 | 0 |
| ResNet18 nearest images | 5 / 6 | 4 / 4 | 5 / 6 | 0 |

The app made no automatic fills or external requests. Mobile-sized Chromium took 1,434 ms on the first scan and a median 623 ms for these ten. This is not an iPhone measurement. Both visual models always return neighbors from the 38-photo gallery. Five of ten first choices for each were the wrong code. They benefit from having the same code in the gallery. The gallery lookup does not decode a barcode.

As a check, each original was queried against the other 37 originals, excluding its own code. Only 14 had another eligible brand reference and four had an overlapping expression ID. MobileNet brand first/top three was 5/6 out of 14, expression 0/1 out of four. ResNet was 3/7 and 0/0 respectively. Neither model earns automatic identification. No weights or new recognition behavior shipped.

### Reproduce locally

- Use unmodified images, filenames and SHA-256 in the three manifests, following [photo study instructions](REAL-PHOTOS.md). Alternate `ref` and `alt` refer to source image IDs. Credit [Open Food Facts contributors](https://world.openfoodfacts.org/data), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) photographs, ODbL database. Respect request limits and third-party label rights. No image bytes, private records or OCR transcripts committed.
- Use Node 24, npm ci, Chromium and these commands in v2. For the optional offline comparison, use a separate CPU environment with torch 2.10.0, torchvision 0.25.0 and Pillow 13.0.0. Supply official PyTorch [MobileNet](https://download.pytorch.org/models/mobilenet_v3_small-047dcff4.pth) and [ResNet](https://download.pytorch.org/models/resnet18-f37072fd.pth) weights locally as `mobilenet.pth` and `resnet.pth`. The study verifies file digests. Review model and training data terms before considering redistribution.
- The script resizes the entire RGB image to 224 × 224, applies ImageNet normalization, removes the classification head, normalizes pooled features and ranks by cosine similarity. There is no training, threshold tuning or network code. The app runs separately against its full catalog. These tasks have different candidate sets and abstention behavior.

```sh
npm run build:gift
node photo-study.js docs/alternate-views.json /path/to/alternates
python ops/visual-study.py /path/to/pilot /path/to/us /path/to/alternates /path/to/weights
```

## Background research decision

| Option | Published free limits and operational impact |
| --- | --- |
| [Cloudflare Cron Triggers](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers/configuration/cron-triggers.mdx) | [Workers Free](https://github.com/cloudflare/cloudflare-docs/blob/f49b5fc508f04a2397764b2a5e27b3d723f01464/src/content/docs/workers/platform/limits.mdx) allows five triggers per account, 10 ms CPU per invocation, 15 minutes wall time, 128 MB memory, 50 external subrequests and 100,000 requests per day. UTC schedule. Suitable to evaluate as a small dispatcher. The PNG study and local inference are unsuitable for this CPU budget. |
| [Supabase scheduled Edge Functions](https://github.com/supabase/supabase/blob/c1d2de3e5e6f06f0c89d7a2690158b8ae4cb13ec/apps/docs/content/guides/functions/schedule-functions.mdx) | Requires a project, Postgres pg_cron and pg_net, with Vault for secrets. [500,000 invocations per month](https://github.com/supabase/supabase/blob/c1d2de3e5e6f06f0c89d7a2690158b8ae4cb13ec/apps/docs/content/guides/platform/billing-on-supabase.mdx), [2 seconds CPU per worker, 150 seconds wall time, 256 MB memory](https://github.com/supabase/supabase/blob/c1d2de3e5e6f06f0c89d7a2690158b8ae4cb13ec/apps/docs/content/guides/functions/limits.mdx). [Low user database activity over seven days can pause free projects](https://github.com/supabase/supabase/blob/c1d2de3e5e6f06f0c89d7a2690158b8ae4cb13ec/apps/docs/content/guides/platform/free-project-pausing.mdx). This is a concern for a small private collection. |

Prefer validating one small Cloudflare dispatcher before considering a separate Supabase project. One trigger every 15 minutes would be 96 invocations per day, 2,880 in 30 days before retries. No scheduler exists in either account as a result of this work. No uptime claim. Keep authentication and collection data in Firebase. Test a minimal queue with synthetic identifiers, scoped authorization, a transaction lease, idempotent results, retry ceilings and a kill switch. Verify opt-in and revision again before applying any proposal. Exercise duplicate dispatch, deletion, access revocation, contention and expired leases in staging. Never export customer credentials or give a scheduler unrestricted Firestore access.
