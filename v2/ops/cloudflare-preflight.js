// Server only. GET allowlist, no inference, redirects, token or account output.
import { pathToFileURL } from "node:url";

export const gemmaModel = "@cf/google/gemma-4-26b-a4b-it";

export async function preflight({
  account,
  token,
  request = fetch,
  onCatalogId,
}) {
  const report = {
    token: "unchecked",
    account: "unset",
    model: "unchecked",
    usage: "manual",
    inference: false,
  };
  if (typeof account === "string" && account.length)
    report.account = /^[a-f0-9]{32}$/.test(account) ? "configured" : "invalid";
  if (!token || /\s/.test(token)) return { ...report, token: "unavailable" };
  async function get(path) {
    try {
      const res = await request(
        "https://api.cloudflare.com/client/v4/" + path,
        {
          method: "GET",
          headers: {
            authorization: "Bearer " + token,
            accept: "application/json",
          },
          signal: AbortSignal.timeout(10000),
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
        },
      );
      if (res.redirected || res.status !== 200) return { status: res.status };
      const body = await res.json();
      if (body?.success === true && !body.errors?.length)
        return { status: 200, result: body.result };
      return { status: 200 };
    } catch {
      return { status: 0 };
    }
  }
  const verify = await get("user/tokens/verify");
  report.tokenHttp = verify.status;
  report.token = verify.result?.status === "active" ? "active" : "unverified";
  if (report.token !== "active" || report.account !== "configured")
    return report;
  const list = await get(
    "accounts/" + account + "/ai/models/search?search=gemma-4-26b-a4b-it",
  );
  report.catalogHttp = list.status;
  const entry =
    Array.isArray(list.result) &&
    list.result.find((r) => r?.name === gemmaModel);
  // Only use the exact name's catalog ID for a private diagnostic comparison.
  // Never print it, use it for routing or accept it as the completion model.
  if (typeof entry?.id === "string" && entry.id.trim()) onCatalogId?.(entry.id);
  const vision =
    Array.isArray(entry?.properties) &&
    entry.properties.find((p) => p?.property_id === "vision");
  report.model = !entry
    ? "unverified"
    : vision && String(vision.value) !== "true"
      ? "vision unavailable"
      : "listed";
  return report;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const report = await preflight({
    account: process.env.CLOUDFLARE_ACCOUNT_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
  });
  console.log(report);
  if (report.model !== "listed") process.exitCode = 2;
}
