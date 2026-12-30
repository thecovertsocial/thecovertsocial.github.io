// Server-side study only. No implicit network, token lookup or account setup.
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { labelExperiment } from "../intelligence/vision-experiment.js";
import { labelStudyConfig } from "../intelligence/label-study.js";

import { gemmaModel as model } from "./cloudflare-preflight.js";
// One UTC-day baseline covers the bounded study on confirmed Workers Free.
// This is a stop condition, not a prediction of image token consumption.
function admit(snapshot, account, now) {
  const checked = snapshot?.checkedAt;
  if (
    !Number.isSafeInteger(checked) ||
    checked > now ||
    Math.floor(checked / 86400000) !== Math.floor(now / 86400000) ||
    snapshot.account !== account ||
    snapshot.plan !== "Workers Free" ||
    snapshot.paidRoute !== false ||
    snapshot.model !== model ||
    snapshot.dailyLimit !== 10000 ||
    !Number.isFinite(snapshot.used) ||
    snapshot.used < 0 ||
    snapshot.used > snapshot.dailyLimit - 100
  )
    throw Error("Free allocation unverified");
}
const fields = labelStudyConfig.responseSchema
  .toJSON()
  .required.filter((key) => !["evidence", "ambiguous"].includes(key));

export function cropURL(png) {
  const bytes = Buffer.from(png, "base64");
  if (
    bytes.subarray(0, 16).toString("hex") !==
      "89504e470d0a1a0a0000000d49484452" ||
    [16, 20].some(
      (offset) =>
        !bytes.readUInt32BE(offset) || bytes.readUInt32BE(offset) > 1100,
    )
  )
    throw Error("Invalid crop");
  // Re-encode pixels only. Reject trailing data and discard ancillary chunks.
  const { width, height, data } = PNG.sync.read(bytes);
  const pixels = PNG.sync.write({ width, height, data });
  if (pixels.length > 1_500_000) throw Error("Crop too large");
  return "data:image/png;base64," + pixels.toString("base64");
}

// Cloudflare's synchronous schema requires a string on the completion.
// Classify alternate shapes without ever using them to authenticate a reply.
function modelFailure({ result, model: outer }, catalogId) {
  const id = result.model;
  if (id == null) {
    if (outer != null) return "model on envelope only";
    if (result.response?.model != null) return "model inside response only";
    if (typeof result.response === "string" && !result.choices)
      return "legacy text response without model";
    return "missing model";
  }
  if (typeof id !== "string") return "non-string model";
  const normalized = id.trim().toLowerCase();
  if (!normalized) return "blank model";
  if (normalized === model) return "model formatting mismatch";
  if (normalized === model.slice(4)) return "model missing @cf prefix";
  if (normalized === model.split("/").at(-1)) return "model name only";
  if (id === catalogId) return "catalog ID instead of model name";
  if (id.startsWith(model + "-")) return "model has unverified suffix";
  return "model mismatch";
}

export async function readReply(response, stage, catalogId, preview = false) {
  // Only fixed stage labels and the HTTP status may leave this parser.
  const http =
    Number.isInteger(response.status) &&
    response.status >= 100 &&
    response.status <= 599
      ? "HTTP " + response.status
      : "unknown status";
  stage(http + " response headers");
  if (
    response.status !== 200 ||
    response.redirected ||
    !/^application\/json\b/i.test(response.headers.get("content-type") || "")
  )
    throw Error("Request declined");
  stage(http + " response body");
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > 32768) throw Error("Reply too large");
    chunks.push(chunk);
  }
  stage(http + " invalid JSON");
  const envelope = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  stage(http + " provider envelope");
  const { success, errors, result } = envelope ?? {};
  if (success !== true || !Array.isArray(errors) || errors.length)
    throw Error("Invalid envelope");
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    stage(http + " invalid result object");
    throw Error("Invalid result");
  }
  if (
    preview &&
    (result.object !== "chat.completion" ||
      typeof result.id !== "string" ||
      !result.id.trim() ||
      !Number.isSafeInteger(result.created))
  )
    throw Error("Invalid completion metadata");
  const choice = result.choices?.[0],
    message = choice?.message;
  // Pin only the full ID repeatedly observed on the direct route. This
  // fingerprint limits preview eligibility, it cannot attest backend identity.
  const variant =
    preview === true &&
    typeof result.model === "string" &&
    result.model.startsWith(model + "-") &&
    /^[a-z]{8}$/.test(result.model.slice(model.length + 1)) &&
    result.model !== catalogId &&
    createHash("sha256").update(result.model).digest("hex") ===
      "4ca2c82dcf9cc239db76d832cfc387397d4f444221618ae404925280938832a2";
  if (result.model !== model && !variant) {
    stage(http + " " + modelFailure(envelope, catalogId));
    throw Error("Invalid model");
  }
  stage(http + " completion shape");
  if (
    !Array.isArray(result.choices) ||
    result.choices.length !== 1 ||
    choice?.finish_reason !== "stop"
  ) {
    if (choice?.finish_reason === "length")
      stage(http + " truncated completion");
    throw Error("Incomplete reply");
  }
  stage(http + " assistant message");
  if (
    message?.role !== "assistant" ||
    message.refusal != null ||
    (message.tool_calls != null &&
      !(
        Array.isArray(message.tool_calls) && message.tool_calls.length === 0
      )) ||
    message.function_call != null ||
    typeof message.content !== "string" ||
    message.content.length > 4096
  )
    throw Error("Invalid reply");
  return message.content;
}

export function gemmaBody(instruction, png) {
  const text =
    instruction +
    " Return only one JSON object. Include " +
    fields.join(", ") +
    " as strings or null, and evidence and ambiguous as arrays of strings. No additional keys. Always include every key. Use JSON null for absent fields and [] for no ambiguity. In evidence repeat each non-null field value as a separate identical string, including brand and expression separately even when on one line. Do not combine values or add field names.";
  return JSON.stringify({
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text },
          { type: "image_url", image_url: { url: cropURL(png) } },
        ],
      },
    ],
    response_format: { type: "json_object" },
    chat_template_kwargs: { enable_thinking: false },
    max_tokens: 500,
    temperature: 0,
    stream: false,
  });
}

export function cloudflareStudy({
  account,
  authorizedFetch,
  preview = false,
  maxRequests,
  catalogId,
  readQuota,
  termsVerified,
  scoreReply,
  onReject,
  stage = () => {},
  recognize,
  find,
}) {
  const controller = new AbortController();
  const study = labelExperiment({
    maxRequests,
    recognize,
    find,
    onReject,
    async generate({ instruction, png }) {
      // These are operator checks on an isolated test host, never client options.
      if (
        typeof readQuota !== "function" ||
        termsVerified !== true ||
        typeof account !== "string" ||
        !/^[a-f0-9]{32}$/.test(account) ||
        typeof authorizedFetch !== "function"
      )
        throw Error("Study disabled");
      const body = gemmaBody(instruction, png);
      const url =
        "https://api.cloudflare.com/client/v4/accounts/" +
        account +
        "/ai/run/" +
        model;
      stage("quota check");
      admit(await readQuota(account, controller.signal), account, Date.now());
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(12000),
      ]);
      signal.throwIfAborted();
      stage("transport");
      const response = await authorizedFetch(url, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        signal,
        headers: { "content-type": "application/json" },
        body,
      });
      const reply = await readReply(response, stage, catalogId, preview);
      signal.throwIfAborted();
      // Optional offline scorer never forwards provider text to the app.
      stage("label JSON");
      scoreReply?.(reply);
      return reply;
    },
  });
  return {
    read: study.read,
    stop() {
      study.stop();
      controller.abort();
    },
  };
}
