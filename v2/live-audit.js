// Opt-in research, separate from deterministic CI. Only public sample
// codes are queried. No DB, account, owner photo or inventory is opened.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import {
  equivalentCodes,
  frontImages,
  productURL,
  priceURL,
  parseProduct,
  observations,
} from "./providers.js";

const cases = readFileSync("COVERAGE.md", "utf8")
  .split("\n")
  .map((row) => row.split("|").map((c) => c.trim()))
  .filter((row) => /^\d{12}$/.test(row[2]));
if (cases.length !== 40) throw Error("Expected 40 public test products");
if (
  process.argv.includes("--holdout") ||
  process.argv.includes("--recognition")
) {
  const sample = JSON.parse(
    readFileSync(
      process.argv.includes("--recognition")
        ? "docs/recognition-sample.json"
        : "docs/holdout.json",
    ),
  );
  cases.splice(
    0,
    cases.length,
    ...sample.filter((x) => x.barcode).map((x) => [null, x.name, x.barcode]),
  );
}
const schedule = new Map();
async function read(url, image = false) {
  const { origin } = new URL(url);
  if (
    ![
      "https://images.openfoodfacts.org",
      "https://prices.openfoodfacts.org",
      "https://world.openfoodfacts.org",
    ].includes(origin)
  )
    throw Error("Unexpected provider");
  await wait(Math.max(0, (schedule.get(origin) || 0) - Date.now()));
  schedule.set(origin, Date.now() + 8000);
  let result;
  try {
    result = execFileSync(
      "curl",
      [
        "--silent",
        "--show-error",
        "--max-time",
        "15",
        "--max-filesize",
        image ? "500000" : "2000000",
        "--user-agent",
        "CovertSocial/2.0 (https://github.com/thecovertsocial/thecovertsocial.github.io)",
        "--write-out",
        "%{http_code}",
        url,
      ],
      { maxBuffer: 2100000 },
    );
  } catch (e) {
    if (image && e.status === 63) return false;
    throw new Error(
      "Cannot reach " +
        origin +
        " (curl exit " +
        e.status +
        "). Stop the study here.",
    );
  }
  const status = Number(result.subarray(-3).toString()),
    body = result.subarray(0, -3);
  if (status === 404) return null;
  if (status !== 200)
    throw Error(
      origin +
        " returned HTTP " +
        status +
        ". Stop and check availability and rate limits.",
    );
  if (!image) return JSON.parse(body);
  const magic = body.subarray(0, 12).toString("hex");
  return /^(ffd8ff|89504e470d0a1a0a|52494646........57454250)/.test(magic);
}
for (const [, name, code] of cases) {
  const report = {
    name,
    code,
    candidate: null,
    frontFile: false,
    usdObservations: 0,
  };
  for (const n of equivalentCodes(code)) {
    const data = await read(productURL(n));
    if (!data || data.status === 0) continue;
    try {
      const item = parseProduct(data, code);
      report.candidate = {
        name: item.name,
        brand: item.brand,
        size: item.size,
        abv: item.abv,
        category: item.category,
      };
    } catch {
      report.rejected = true;
      break;
    }
    for (const path of frontImages(data.product, code)) {
      if (await read(path, true)) {
        report.frontFile = true;
        break;
      }
    }
    break;
  }
  const prices = await read(priceURL(code));
  if (!prices) throw Error("Price endpoint missing");
  const checked = observations(prices, code);
  report.usdObservations = checked.length;
  report.kinds = checked.map(({ kind, date }) => ({ kind, date }));
  console.log(JSON.stringify(report));
}
