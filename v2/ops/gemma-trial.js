// Node study only. Never import this in the public app.
import { previewFields } from "./gemma-preview.js";
import { cloudflareStudy } from "./cloudflare-vision.js";
import { labelStudyConfig } from "../intelligence/label-study.js";
import { readFacts } from "../label-facts.js";
import { gemmaModel as model } from "./cloudflare-preflight.js";
const norm = (s) =>
  typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
export function scoreFields(doc, expected) {
  const fields = {};
  for (const key of [
    "brand",
    "expression",
    "age",
    "proof",
    "batch",
    "releaseYear",
  ]) {
    const val = doc[key];
    if (!expected[key]) fields[key] = val == null ? "absent" : "unverified";
    else if (!val) fields[key] = "missing";
    else if (key === "brand" || key === "expression")
      fields[key] = norm(val) === norm(expected[key]) ? "hit" : "different";
    else
      fields[key] =
        typeof val === "string" &&
        val.trim().toLowerCase() === expected[key].toLowerCase()
          ? "hit"
          : "different";
  }
  return fields;
}

// Both transports are explicitly injected. No model, headers or destination
// can be selected through an image, response or catalog entry.
export function trial({
  account,
  token,
  request,
  check,
  recognize,
  maxRequests,
  catalogId,
  preview = false,
}) {
  if (!/^[a-f0-9]{32}$/.test(account || "") || !token || /\s/.test(token))
    throw Error("Missing account or credential");
  let current, raw, started;
  let stage, rejection, proposal;
  const study = cloudflareStudy({
    maxRequests,
    preview,
    catalogId,
    onReject(reason) {
      rejection = reason;
    },
    stage(value) {
      stage = value;
    },
    account,
    recognize,
    termsVerified: true,
    async readQuota(_, signal) {
      const evidence = await check(current, signal);
      return { ...evidence, account, model };
    },
    authorizedFetch(url, init) {
      if (
        url !==
          "https://api.cloudflare.com/client/v4/accounts/" +
            account +
            "/ai/run/" +
            model ||
        init.redirect !== "error" ||
        init.method !== "POST"
      )
        throw Error("Unexpected destination");
      started = performance.now();
      return request(url, {
        ...init,
        headers: { ...init.headers, authorization: "Bearer " + token },
      });
    },
    scoreReply(reply) {
      const parsed = JSON.parse(reply);
      if (preview && current.code)
        proposal = previewFields(parsed, current.text, recognize);
      stage = "label fields";
      if (
        !parsed ||
        !Array.isArray(parsed.ambiguous) ||
        !Array.isArray(parsed.evidence)
      )
        throw Error("Unusable response");
      // Only aggregate diagnostics from untrusted output, never values or arbitrary keys.
      const keys = labelStudyConfig.responseSchema.toJSON().required;
      const values = keys
        .filter((k) => k !== "ambiguous" && k !== "evidence")
        .map((k) => parsed[k])
        .filter((v) => v !== null);
      const words = (s) => " " + s.toLowerCase().replace(/\s+/g, " ") + " ";
      raw = {
        checks: {
          schemaKeys:
            Object.keys(parsed).length === keys.length &&
            keys.every((k) => Object.hasOwn(parsed, k)),
          separateEvidence: values.every(
            (v) => typeof v === "string" && parsed.evidence.includes(v),
          ),
          transcript: values.every(
            (v) =>
              typeof v === "string" && words(current.text).includes(words(v)),
          ),
        },
        fields: scoreFields(parsed, current.expected),
        ambiguous: parsed.ambiguous.length > 0,
        ms: Math.round(performance.now() - started),
      };
    },
  });
  let done = false,
    busy = false;
  return async (item) => {
    if (busy || done) throw Error("Study closed");
    busy = true;
    current = item;
    proposal = undefined;
    raw = null;
    rejection = null;
    stage = "local checks";
    try {
      const review = await study.read({
        consent: item.consent,
        rightsCleared: item.rightsCleared,
        labelOnly: true,
        transcript: item.text,
        canvas: {
          width: item.width,
          height: item.height,
          toDataURL: () => item.png,
        },
      });
      if (!raw) {
        done = true;
        study.stop();
        throw Error(
          "Trial stopped at " + stage + ". Check usage before any new trial.",
        );
      }
      return {
        raw,
        ...(proposal ? { proposal } : {}),
        reviewStatus: review.observations.brand
          ? "accepted"
          : rejection || "withheld",
        corroborated: scoreFields(review.observations, item.expected),
        reviewedFirst: review.candidates[0]?.id === item.id,
      };
    } finally {
      busy = false;
      current = null;
    }
  };
}

export function localScore(item, recognize) {
  const { candidates } = recognize({}, item.text);
  const hints = readFacts(item.text).hints;
  return {
    first: candidates[0]?.id === item.id,
    top3: candidates.some((c) => c.id === item.id),
    fields: scoreFields(
      {
        ...Object.fromEntries(
          ["brand", "expression"]
            .filter((k) => norm(item.text).includes(norm(item.expected[k])))
            .map((k) => [k, item.expected[k]]),
        ),
        proof: hints.proof && hints.proof + " proof",
        age: hints.age && hints.age + " years",
        batch: hints.edition,
        releaseYear: hints.year && "Release " + hints.year,
      },
      item.expected,
    ),
  };
}
