# On-device recognition and Gemini eligibility

27 December 2026 · [Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1) · code `9208aac` · no deployment

## Decision

**Keep Gemini Developer API disabled for this personal gift.** The three new documentation domains worked on retest. Published no-billing eligibility for the model does not establish permission for this particular use. The service is for developers building for professional or business purposes and excludes consumer use. The owner describes a private, personal gift. I found no applicable exception. Do not ask for a key, enable APIs or send photos. No account quota or hosted recognition score was measured. Existing AI Logic code is an offline experiment with synthetic responses.

| Official source checked live | Finding |
| --- | --- |
| [Firebase model list](https://firebase.google.com/docs/ai-logic/models.md.txt) and [Google pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) | Stable Gemini 3.5 Flash-Lite supports image input and offers no-charge standard input/output with Developer API on Spark. No paid tier or trial permitted here. |
| [Gemini additional terms](https://aistudio.google.com/docs/terms#use-restrictions), effective 23 March 2026 | Professional or business purpose required. Users of the API must be adults. Clients directed toward or likely accessed by minors are excluded. Paid service is required to offer clients to users in the EEA, Switzerland or UK. No user location assumed. |
| [Unpaid services](https://aistudio.google.com/docs/terms#data-use-unpaid) and [abuse monitoring](https://aistudio.google.com/docs/usage-policies) | Under standard unpaid terms Google can use content to improve services, with human review. Do not submit sensitive, confidential or personal information. Abuse monitoring separately describes retention of prompts, context and output for 55 days. |
| [Quota documentation](https://aistudio.google.com/docs/rate-limits#current-rate-limits) | Actual limits depend on project and tier. Published batch quotas and the Firebase proxy ceiling are unsuitable for estimating live interactive scans. |
| [Google Cloud terms](https://cloud.google.com/terms/) and [service terms](https://cloud.google.com/terms/service-terms) | Both accessible. [Firebase governance](https://firebase.google.com/docs/ai-logic/data-governance) also requires the chosen provider's terms. The SDK proxy does not remove that requirement. |
| [Gemma 4 license](https://gemma.ai/resources/apache-2/) | Apache 2.0 confirmed. Gemma weights and the Gemini API are separate. A license for weights does not verify hosted entitlement or authorize uploading a third party's photographs. |

## What the scanner now does

The same on-device PaddleOCR models handle upside-down text. When the largest three lines have weak alphabetic evidence, the worker compares the opposite orientation on those crops. It switches only with a clear lead and applies one consistent direction to the entire label. At most three extra recognition calls, no second detection pass for inversion, and no additional model download. The source photo stays unchanged. The existing scan timeout and local fallback still apply.

When OCR joins the last phrase of a catalog expression, the ranker now rewards a complete compact phrase with a fully matched brand. For example, `JIM BEAM DEVIL'SCUT` now leads with Devil's Cut instead of Black. Incomplete suffixes and mismatched proof do not qualify. No automatic confirmation, new valuation or inferred batch. Tests cover both Devil's Cut and Distiller's Cut, the offline inverted camera fixture and a blank brand until confirmation.

## Reproduction and limitations

Use the [photo protocol](REAL-PHOTOS.md) and [alternate views](HOSTED-VISION.md). The study checks JPEG digests, blocks outside browser requests and asserts no automatic candidates. Open Food Facts contributors provide the photos under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), database ODbL. Respect label rights. No images in GitHub. Run from v2 after npm ci with Node 24 and Chromium.

```sh
npm run build:gift
node photo-study.js docs/recognition-us.json /path/to/us
node photo-study.js docs/recognition-us.json /path/to/us "" upside-down
node photo-study.js docs/recognition-pilot.json /path/to/pilot "" upside-down
node photo-study.js docs/alternate-views.json /path/to/alternates
```

For comparison run the same harness against a separately built 879be77 gift-dist using the neural reader in both cases. The optional third path in photo-study.js selects the old standard OCR baseline, so leave it empty for this comparison. The upside-down mode rotates pixels by 180 degrees in a canvas before reading. These are stress tests on the same originals. The 48 photographs cover 38 product codes and include development examples. No estimate of general accuracy or physical iPhone latency follows from them.

| Controlled sample | First expression before → after | Top three before → after | First brand before → after |
| --- | ---: | ---: | ---: |
| Pilot, 23 originals | 6 → 6 of 13 | 7 → 7 | 16 → 16 |
| US, 15 originals | 3 → 4 of 11 | 3 → 4 | 9 → 9 |
| Additional views, 10 | 1 → 1 of 7 | 1 → 1 | 3 → 3 |
| Pilot, 23 inverted | 0 → 5 of 13 | 0 → 6 | 0 → 13 |
| US, 15 inverted | 0 → 5 of 11 | 0 → 5 | 0 → 6 |

Only the Devil's Cut suggestion list changed among the original 48. Fourteen had no suggestions both times. Inversion reduced unanswered cases from 37/38 to 11/38. A nonempty list can be wrong. Some catalog brands include the full title, so brand scoring can fail even when the expression ID matches. On the combined original replay Chromium median went from 477 to 618 ms, p95 from 1,144 to 1,166 ms under variable host load. Do not claim a speed gain. Check orientation, glare, temperature and repeated scans on physical iPhones. Every suggestion requires confirmation.

### Additional Scotch sample after freezing the code

I used the first 30 new eligible UPCs in file order from 425 UK, Scottish or Irish whiskey candidates with a brand and valid code from the [Ontario snapshot](https://github.com/chowe123/LCBO-Data/blob/15af8ca3db1b9731e7b147a488ed5d467f8b512d/lcbo_all_products.csv). I excluded the previous photo codes. Six returned retrievable public front JPEGs matching the product code. All six were Scotch. The [manifest](docs/recognition-scotch.json) contains URLs and digests, no raw images. I checked visible labels against the catalog before scoring, with a single reviewer. No tuning on this set. Run `node photo-study.js docs/recognition-scotch.json /path/to/scotch` with unmodified photos stored as `<code>.jpg`.

| Photograph | First brand | Expression review |
| --- | --- | --- |
| Talisker Port Ruighe box | Correct | Correct first |
| Glenfarclas 12 | Correct | Brand only |
| Johnnie Walker Double Black | No suggestion | Miss |
| The Glenlivet 14 Cognac Cask Selection | Correct | Generic 14-year entry, no confirmed cask-specific ID |
| The Balvenie DoubleWood 12 | Correct | Third behind two other entries |
| McClelland's Islay | No suggestion | No confirmed catalog ID |

Four of six brands first. Among four assigned expression IDs, one first and two within three. One of six correct first overall. Two abstentions. Median 872 ms in mobile-sized Chromium. No auto-fills, provider calls or network requests outside loopback during scoring. Six photos cannot establish broad accuracy. Do not infer volume, vintage or strength from the expected expression. Future work should focus on distinguishing sibling releases and indexing documented expression aliases. Use new photographs to validate any changes.

## Connected accounts and next step

The Cloudflare and Supabase integrations attached to ChatGPT did not expose callable account tools in this execution environment. Public GitHub documentation and the current domain allowlist did not grant authenticated access. No account or network change attempted.

- **Cloudflare** is the remaining hosted candidate. First expose a read-only view of the intended account's Workers plan, model availability and current Workers AI neuron usage, or have the coordinator verify those directly. Do not expand permissions yet. If later approved and verified to be Workers Free with no paid route, a controlled inference study would require a tool that can run the approved Gemma 4 model on that account. For a REST implementation the [documented scopes](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) are Workers AI Read and Workers AI Edit on one account, with server-side HTTPS to `api.cloudflare.com`. No Workers Scripts Edit, deployment privileges, token in chat, or customer photo access. See [gates and failure tests](HOSTED-VISION.md). A connector that only lists Workers cannot perform inference.
- **Supabase** is unnecessary for image recognition. No access requested. For future scheduling review only, the coordinator can expose [read-only MCP](https://github.com/supabase-community/supabase-mcp) project listing (`read_only=true&features=account`). No project creation or database permissions. If a staging project is ever approved, restrict inspection to that ref and the required read-only features. Retain Firebase primary auth and storage.
