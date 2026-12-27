# Firebase vision and Firecrawl checks

**Later update.** [Hosted vision and scheduling](HOSTED-VISION.md) supersedes the access and model findings below. Firebase now confirms the model can process images without a billing link. Provider terms, account checks and actual hosted accuracy remain open.

27 December 2026 · [Issue #1](https://github.com/thecovertsocial/thecovertsocial.github.io/issues/1) · code `c4049b4` on `covert-social-v2.1`

## What changed for collectors

On a new bottle, a photo or corrected label transcription can now offer **Use printed label** if the complete expression, bottle size and printed proof or ABV agree with a unique dated retail listing. Tap to confirm. The action fills blank fields, leaves the private valuation alone and shows source details. For an offline test after loading the reader, use **Review label text** and enter `1792 Small Batch 93.7 PROOF 750 mL`. Try a different size to check rejection. Barcode identification stays separate. A label number such as the 8 in Benchmark Old #8 no longer qualifies as a matching age statement.

This is a conservative additional check. It declines ambiguity, incomplete text and unsupported variants. Among 212 retained listings, 204 passed with synthesized transcripts generated directly from their own name, proof and size. These are consistency checks. They measure neither image recognition nor independently verified identity.

I replayed all 15 [public JPEGs](docs/recognition-us.json) through the actual mobile-sized Chromium lab photo input, checking file digests, blocking outside traffic and closing each draft without saving. Eleven showed at least one review action, four showed none, **zero** triggered the stricter retail shortcut, and zero auto-filled the name. An action can be just a prompt to use printed details. A direct photo recognizer must still beat the [previous measured results](REAL-PHOTOS.md) on a new blinded sample. No live Gemini score or physical iPhone measurement is available.

## Firebase AI Logic

Firebase’s [official JavaScript quickstart](https://github.com/firebase/quickstart-js/blob/474e779bc3f0af1c620fb9dfa53e933e6aa3edd7/ai/ai-samples/src/services/firebaseAIService.ts) uses `gemini-3.5-flash-lite`. This establishes a candidate model name only. I could not independently establish its current image eligibility, Spark quota or permitted use for this family app. The Firebase skills were available. The CLI had no active account. Nothing was provisioned.

The [browser test](firebase-vision-test.js) exercises Firebase JS SDK 13.5.1 in Chromium using GoogleAIBackend, a demo project, a synthetic App Check provider and an intercepted generateContent request. All routes terminate locally. The model receives no actual network request. The test verifies fresh limited-use tokens in request headers, the schema, a 480 × 140 PNG crop without the surrounding red border, absence of the private marker and local transcript in the request, no grounded search tools, and refusal of uncorroborated age and quota errors. A synthetic reply matches Buffalo Trace Bourbon against both the local transcript and the dated reference. No real attestation or remote quota enforcement is claimed.

The [study](intelligence/vision-experiment.js) requires permission, rights and a label-only crop supplied by the caller. These flags do not perform face detection or prove consent. It limits each instance to three attempts, declines concurrent calls and ignores late responses after cancellation. The test transport is excluded from the app and the lab. The study returns review proposals only. Its corroboration requirement limits recall when the local reader misses text.

### Before any live study

- Network access to `firebase.google.com` and `ai.google.dev` is needed for [model support](https://firebase.google.com/docs/ai-logic/models), [Firebase pricing](https://firebase.google.com/docs/ai-logic/pricing?api=dev), [Gemini rates](https://ai.google.dev/gemini-api/docs/pricing) and [terms](https://ai.google.dev/gemini-api/terms). These pages returned proxy 403. Check age, region, developer or personal use and data-retention conditions. Stop if the app or model is ineligible.
- Only after explicit approval, use a separately authenticated Spark staging project with no billing link. Check existing provisioning before any Firebase AI Logic initialization. Use Gemini Developer API only. Require enforced App Check, replay protection, server-side quotas, no paid fallback, no service key in the browser, an isolated app without collector auth and a short study window. A client cap alone cannot guarantee zero cost. Never use the production project.
- Start with synthetic images. Seek rights for external processing separately before any real-photo comparison. Show exactly what will leave the device, exclude faces and personal surroundings and require explicit consent for each crop. Keep local recognition as the fallback.

## Firecrawl Local

I built [Firecrawl Local](https://github.com/firecrawl/firecrawl/tree/f9f78beab42ab2d645514b072b978137822a5146/apps/local) 0.1.1 from the checksummed crates.io distribution under the workspace scratch area. It runs as a separate research tool. No agent registration, cloud server, credits or customer input were used. The CLI's public-only option rejected the managed proxy address. The regular local CLI succeeded through the managed proxy using only the fixed HTTPS download URLs below, no browser and cloud fallback off. Both responses reported local-fetch and zero credits. Never pass collector input or discovered URLs to the CLI.

The [BarrelDex data license](https://barreldex.com/legal/data-license/) covers downloadable files. Its [terms](https://barreldex.com/legal/terms/) prohibit automated page scraping. Crawler directives alone are insufficient permission. No page observations were used in the integration. Credit BarrelDex ([barreldex.com](https://barreldex.com/data/)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and the original state or producer sources. The application filters, normalizes and attributes a subset. No data license was inferred for third-party images or sales.

Run from v2 with the separate CLI on PATH and write the downloads outside the checkout.

```sh
export FIRECRAWL_CLOUD=off
out=$(mktemp -d)
firecrawl-local scrape --browser never --format rawHtml https://barreldex.com/data/bottles.json > "$out/json.response"
firecrawl-local scrape --browser never --format rawHtml https://barreldex.com/data/bottles.csv > "$out/csv.response"
node ops/firecrawl-audit.js "$out/json.response" "$out/csv.response"
```

The [audit](ops/firecrawl-audit.js) checks response provenance, digest, unique IDs and consistent names, codes, categories, size, proof, age and amounts in both formats. The 256 rows agreed. The same publisher supplies both formats, so this provides no independent confirmation of the underlying prices. All 354 retained observations across 212 listings matched the download’s original amount, date, source and link. The unverified Pennsylvania matches were excluded. No secondary prices were available. Negative tests rejected changed bytes, redirects, nonlocal responses and positive credit usage. The audit does not write to the catalog or change verification dates.

The Firecrawl and Notion connectors were not callable in this session. No Notion content was read or written. The [GitHub branch](https://github.com/thecovertsocial/thecovertsocial.github.io/tree/covert-social-v2.1) and issue remain the authoritative handoff. No platform migration or deployments.
