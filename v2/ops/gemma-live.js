// Private lab only. The provider receives a fresh encoding of the chosen
// pixels. No filename, local transcript, collection fields or photo storage.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { verifyCatalog } from "../intelligence/research.js";
import { createRecognizer } from "../intelligence/recognition.js";
import { visionRequest } from "./vision-request.js";
import { reviewVision } from "./vision-review.js";
import { cropURL, readReply } from "./cloudflare-vision.js";
import { gemmaModel } from "./cloudflare-preflight.js";
import { previewFields } from "./gemma-preview.js";

export function liveLab({
  origin,
  allowLoopback = false,
  credentials,
  request = fetch,
  now = Date.now,
}) {
  const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
  let busy = false,
    next = 0;
  function ready() {
    return (
      credentials?.freeOnly === true &&
      credentials.expires > now() &&
      /^[a-f0-9]{32}$/.test(credentials.account) &&
      /^[\w-]{20,200}$/.test(credentials.token)
    );
  }
  return async (req, res) => {
    const send = (status, value = {}) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      res.end(JSON.stringify(value));
    };
    // Cloud Desktop and owner SSH forwarding connect through loopback.
    // Do not trust forwarded headers or an external request with a local Host.
    const local =
      allowLoopback &&
      req.socket.remoteAddress === "127.0.0.1" &&
      req.headers.host === "127.0.0.1:3002" &&
      !req.headers.forwarded &&
      !req.headers["x-forwarded-for"] &&
      !req.headers["x-forwarded-host"];
    if (
      !local &&
      req.headers.host !== new URL(origin).host &&
      req.headers.host !== new URL(origin).hostname + ":443" &&
      req.headers.host !== new URL(origin).hostname + ":3002"
    )
      return send(403);
    if (req.method === "GET")
      return send(200, {
        ready: ready(),
        expires: ready() ? credentials.expires : null,
      });
    if (
      req.method !== "POST" ||
      req.headers.origin !== (local ? "http://127.0.0.1:3002" : origin) ||
      req.headers["x-label-consent"] !== "cloudflare-once" ||
      req.headers["content-type"] !== "application/json" ||
      (req.headers["sec-fetch-site"] &&
        req.headers["sec-fetch-site"] !== "same-origin")
    )
      return send(403);
    if (!ready()) return send(503);
    if (busy || next > now()) return send(429);
    busy = true;
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        if ((size += chunk.length) > 6_010_000) return send(413);
        chunks.push(chunk);
      }
      const {
        png,
        additional = [],
        text,
        consent,
      } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (
        consent !== true ||
        typeof png !== "string" ||
        !png.startsWith("data:image/png;base64,") ||
        typeof text !== "string" ||
        text.length > 600
      )
        return send(400);
      if (!Array.isArray(additional) || additional.length > 2) return send(400);
      const images = [png, ...additional].map((s) => {
        if (
          typeof s !== "string" ||
          !s.startsWith("data:image/png;base64,") ||
          s.length > 2000022
        )
          throw Error();
        return cropURL(s.slice(22));
      });
      const body = JSON.stringify(visionRequest(images));
      if (!ready() || abort.signal.aborted) return send(503);
      next = now() + 3000;
      const response = await request(
        "https://api.cloudflare.com/client/v4/accounts/" +
          credentials.account +
          "/ai/run/" +
          gemmaModel,
        {
          method: "POST",
          redirect: "error",
          cache: "no-store",
          credentials: "omit",
          headers: {
            authorization: "Bearer " + credentials.token,
            "content-type": "application/json",
          },
          body,
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(25000)]),
        },
      );
      if (response.status === 429) return send(429);
      const doc = JSON.parse(
        await readReply(response, () => {}, undefined, true),
      );
      const result =
        doc && "category" in doc
          ? reviewVision(doc, text, recognize)
          : previewFields(doc, text, recognize);
      if (result.reason === "provider") return send(502);
      return send(200, {
        details: result.details || null,
        reason: result.reason,
        suggestion: result.suggestion,
        transcription: result.transcription,
        proposed: result.proposed,
        withheld: result.withheld,
      });
    } catch {
      return send(503);
    } finally {
      busy = false;
    }
  };
}
export async function configuredLab(host) {
  let credentials;
  try {
    credentials = JSON.parse(
      readFileSync("/workspace/scratch/gemma-private/session.json", "utf8"),
    );
  } catch {}
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID) {
    credentials = {
      account: process.env.CLOUDFLARE_ACCOUNT_ID,
      token: process.env.CLOUDFLARE_API_TOKEN,
      freeOnly: process.env.GEMMA_TEST_PLAN === "Workers Free",
      expires: Date.parse(process.env.GEMMA_TEST_EXPIRES),
    };
  }
  // A wake can restore the listener without the environment network settings.
  // Never offer an upload until this server can reach the pinned model.
  if (
    credentials?.freeOnly &&
    credentials.expires > Date.now() &&
    /^[a-f0-9]{32}$/.test(credentials.account)
  ) {
    try {
      const response = await fetch(
        "https://api.cloudflare.com/client/v4/accounts/" +
          credentials.account +
          "/ai/models/search?search=gemma-4-26b-a4b-it",
        {
          headers: { authorization: "Bearer " + credentials.token },
          redirect: "error",
          signal: AbortSignal.timeout(6000),
        },
      );
      const report = await response.json();
      if (
        !response.ok ||
        !report.success ||
        !report.result.some((row) => row.name === gemmaModel)
      )
        credentials = null;
    } catch {
      credentials = null;
    }
  } else credentials = null;
  return liveLab({
    origin: "https://" + host,
    credentials,
    allowLoopback: true,
  });
}
