import { createServer } from "node:http";
// Run in v2 after building gift-dist. No network access by default.
import { practiceSample, repairClip } from "./gemma-preview.js";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { createInterface } from "node:readline/promises";
import { chromium } from "playwright";
import { build } from "esbuild";
import { verifyCatalog } from "../intelligence/research.js";
import { createRecognizer } from "../intelligence/recognition.js";
import { labelCorrections } from "../label-facts.js";
import { trial, localScore } from "./gemma-trial.js";
import { gemmaModel, preflight } from "./cloudflare-preflight.js";
import { photoScore } from "./photo-score.js";
const [dir, mode] = process.argv.slice(2);
const preview = mode === "--preview-live";
const expanded = mode === "--offline-crops" || preview;
const suite = dir === "--synthetic-suite";
const syntheticOnly = suite || dir === "--synthetic";
const live = mode === "--live" || preview;
if (
  !dir ||
  (mode && !live && !expanded) ||
  (expanded && syntheticOnly) ||
  process.argv.length > 4
)
  throw Error(
    "Expected --synthetic, --synthetic-suite or photo directory and optional --live or --offline-crops or --preview-live",
  );
const account = process.env.CLOUDFLARE_ACCOUNT_ID,
  token = process.env.CLOUDFLARE_API_TOKEN;
delete process.env.CLOUDFLARE_API_TOKEN;
delete process.env.CLOUDFLARE_ACCOUNT_ID;
if (live && (!process.stdin.isTTY || !token || !account))
  throw Error(
    "Live mode requires interactive quota checks and secure credentials",
  );
let catalogId;
if (live) {
  if (preview && !readdirSync("lab-dist").includes("index.html"))
    throw Error("Build private lab first");
  const report = await preflight({
    account,
    token,
    onCatalogId(id) {
      catalogId = id;
    },
  });
  if (report.model !== "listed")
    throw Error("Preflight failed. Run the read-only Cloudflare check.");
}
const cases = [
  {
    id: "smoke",
    expected: {
      brand: "Example",
      expression: "Reserve",
      proof: "100 proof",
      age: "8 years",
      batch: "Batch A124",
      releaseYear: "Release 2024",
    },
  },
  {
    id: "2301",
    code: "0080686005018",
    crop: [25, 208, 135, 151],
    expected: { brand: "Jim Beam", expression: "Devil's Cut" },
  },
  {
    id: "2311",
    code: "0080686016816",
    crop: [3, 133, 176, 225],
    expected: {
      brand: "Knob Creek",
      expression: "Single Barrel Reserve",
      proof: "120 proof",
    },
  },
];
// Each additional control changes one printed detail of the same family.
const selected = expanded
  ? [
      ...(preview ? [cases[0]] : []),
      ...JSON.parse(readFileSync("ops/gemma-crops.json")).map((item) => ({
        ...item,
        id: item.code,
        expected: {},
      })),
    ]
  : suite
    ? [
        cases[0],
        ...[
          ["proof", "120 proof"],
          ["age", "12 years"],
          ["batch", "Batch B524"],
        ].map(([field, value]) => ({
          id: "control-" + field,
          expected: { ...cases[0].expected, [field]: value },
        })),
      ]
    : syntheticOnly
      ? [cases[0]]
      : cases;
const refs = (expanded ? ["us", "scotch"] : ["us"]).flatMap((region) =>
  JSON.parse(readFileSync("docs/recognition-" + region + ".json")),
);
const recognize = createRecognizer(JSON.parse(gunzipSync(verifyCatalog())));
const bundle = await build({
  entryPoints: ["vision-reader.js"],
  bundle: true,
  write: false,
  format: "esm",
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const prepared = [];
const files = new Set([
  ...readdirSync("gift-dist").filter((f) => /^module-[A-Z0-9]+\.js$/.test(f)),
  "bottle-vision.js",
  "vision-runtime.wasm",
  "vision-det.bin",
  "vision-rec.bin",
  "eng.traineddata.gz",
  "label-worker.js",
  "label-core.js",
]);
const server = createServer((req, res) => {
  const file = req.url.slice(1);
  if (!file) return res.end("<!doctype html><title>Local study</title>");
  res.setHeader(
    "content-type",
    file.endsWith(".wasm")
      ? "application/wasm"
      : file.endsWith(".js")
        ? "application/javascript"
        : "application/octet-stream",
  );
  if (file === "reader.js") return res.end(bundle.outputFiles[0].contents);
  if (files.has(file)) return res.end(readFileSync(join("gift-dist", file)));
  res.writeHead(404).end();
});
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port + "/";
  const page = await browser.newPage({ serviceWorkers: "block" });
  await page
    .context()
    .route("**/*", (r) =>
      r.request().url().startsWith(origin) ? r.continue() : r.abort(),
    );
  await page.goto(origin);
  for (const item of selected) {
    let src;
    if (item.code) {
      if (!/^\d{13}$/.test(item.code)) throw Error("Invalid sample code");
      const bytes = readFileSync(join(dir, item.code + ".jpg"));
      if (
        createHash("sha256").update(bytes).digest("hex") !==
        refs.find((r) => r.code === item.code).sha256
      )
        throw Error("Unreviewed image");
      src = "data:image/jpeg;base64," + bytes.toString("base64");
    }
    const pixels = await page.evaluate(
      async ({ src, crop, expected }) => {
        const canvas = document.createElement("canvas");
        canvas.width = crop?.[2] || 660;
        canvas.height = crop?.[3] || 330;
        const ctx = canvas.getContext("2d");
        if (src) {
          const img = new Image();
          img.src = src;
          await img.decode();
          if (
            !Array.isArray(crop) ||
            crop.length !== 4 ||
            !crop.every(Number.isSafeInteger) ||
            crop[0] < 0 ||
            crop[1] < 0 ||
            crop[2] <= 0 ||
            crop[3] <= 0 ||
            crop[0] + crop[2] > img.width ||
            crop[1] + crop[3] > img.height
          )
            throw Error("Invalid reviewed rectangle");
          ctx.drawImage(img, ...crop, 0, 0, canvas.width, canvas.height);
        } else {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, 660, 330);
          ctx.fillStyle = "black";
          ctx.font = "bold 40px sans-serif";
          [
            expected.brand + " " + expected.expression,
            expected.proof,
            expected.age,
            expected.batch,
            expected.releaseYear,
          ].forEach((line, i) => ctx.fillText(line, 20, 50 + i * 61));
        }
        const png = canvas.toDataURL("image/png");
        const { readBottle } = await import("./reader.js");
        return {
          width: canvas.width,
          height: canvas.height,
          png,
          text: await readBottle(png),
        };
      },
      { src, crop: item.crop, expected: item.expected },
    );
    if (
      expanded &&
      item.code &&
      pixels.text.split("\n").some((s) => /^[a-z]{7,}$/i.test(s))
    ) {
      const initial = recognize({}, pixels.text);
      if (
        !initial.conflict &&
        !initial.multiple &&
        !initial.needsYear &&
        initial.candidates.every((c) => c.brandOnly)
      ) {
        for (const padding of [0, 96]) {
          // Resize only the already approved crop, never expand the source bounds.
          const retry = await page.evaluate(
            async ({ png, padding }) => {
              const img = new Image();
              img.src = png;
              await img.decode();
              const canvas = document.createElement("canvas");
              canvas.width = img.width * 3 + padding * 2;
              canvas.height = img.height * 3 + padding * 2;
              const ctx = canvas.getContext("2d");
              ctx.fillStyle = "white";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(
                img,
                padding,
                padding,
                img.width * 3,
                img.height * 3,
              );
              const { readBottle } = await import("./reader.js");
              return readBottle(canvas.toDataURL("image/png"));
            },
            { png: pixels.png, padding },
          );
          const corrected = repairClip(pixels.text, retry, recognize);
          if (corrected !== pixels.text) {
            pixels.text = corrected;
            console.log(item.code, "local rescan");
            break;
          }
        }
      }
    }
    if (expanded && !preview) {
      const { ids } = refs.find((r) => r.code === item.code);
      console.log(item.code, photoScore(recognize, ids, pixels.text));
      continue;
    }
    prepared.push({ ...item, ...pixels });
    console.log(item.id, "local", localScore(prepared.at(-1), recognize));
    // Report possible corrections separately. Never alter the OCR or
    // count a proposed edit toward raw recognition or hosted evidence.
    for (const edit of labelCorrections(pixels.text)) {
      const fields = localScore(
        { ...item, text: edit.corrected },
        recognize,
      ).fields;
      console.log(item.id, "review only", edit.field, fields[edit.field]);
    }
  }
} finally {
  server.close();
  await browser.close();
}
if (live) {
  const ui = createInterface({ input: process.stdin, output: process.stdout });
  try {
    let baseline;
    const samples = [];
    const compare = trial({
      account,
      token,
      preview,
      request: fetch,
      catalogId,
      maxRequests: prepared.length,
      recognize,
      check: async (item) => {
        if (baseline) return baseline;
        const answer = await ui.question(
          item.id +
            " — verify Workers Free, no paid route, 10000 limit, terms and permission for this crop. Enter FREE <used Neurons> <UTC ISO timestamp ending Z> or stop: ",
        );
        const match =
          /^FREE (\d+(?:\.\d+)?) (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)$/.exec(
            answer,
          );
        if (!match) throw Error("Stopped");
        baseline = {
          plan: "Workers Free",
          paidRoute: false,
          dailyLimit: 10000,
          used: Number(match[1]),
          checkedAt: Date.parse(match[2]),
        };
        return baseline;
      },
    });
    for (const item of prepared) {
      if (!item.text.trim()) break;
      const ok = await ui.question(
        "Type APPROVE " +
          item.id +
          " to confirm consent and rights for external processing of this label only: ",
      );
      if (ok !== "APPROVE " + item.id) break;
      const result = await compare({
        ...item,
        consent: true,
        rightsCleared: true,
      });
      if (preview && item.code) {
        const ref = refs.find((r) => r.code === item.code);
        samples.push(practiceSample(item, ref, result.proposal));
        console.log(item.id, result.proposal.reason || "review");
      } else console.log(item.id, "Gemma", result);
      if (
        item.id === "smoke" &&
        (result.raw.ambiguous ||
          Object.values(result.raw.fields).some((v) => v !== "hit") ||
          Object.values(result.corroborated).some((v) => v !== "hit"))
      )
        throw Error("Synthetic check failed");
    }
    if (preview && samples.length === prepared.length - 1)
      writeFileSync("lab-dist/gemma-practice.json", JSON.stringify(samples));
  } finally {
    ui.close();
  }
} else {
  console.log("Offline only. No hosted inference.");
  // Replay a known answer against actual local OCR, including the combined
  // name that can fail corroboration despite a perfect raw field score.
  for (const smoke of prepared.filter((item) => !item.code)) {
    const { brand, expression, ...details } = smoke.expected;
    const content = JSON.stringify({
      ...smoke.expected,
      size: null,
      abv: null,
      ambiguous: [],
      evidence: [brand + " " + expression, ...Object.values(details)],
    });
    const replay = trial({
      account: "0".repeat(32),
      token: "fixture-only",
      recognize,
      check: () => ({
        plan: "Workers Free",
        paidRoute: false,
        dailyLimit: 10000,
        used: 0,
        checkedAt: Date.now(),
      }),
      request: () =>
        Response.json({
          success: true,
          errors: [],
          result: {
            model: gemmaModel,
            choices: [
              {
                finish_reason: "stop",
                message: { role: "assistant", content },
              },
            ],
          },
        }),
    });
    const result = await replay({
      ...smoke,
      consent: true,
      rightsCleared: true,
    });
    console.log(
      smoke.id,
      "Synthetic fixture against local OCR",
      result.reviewStatus,
      result.corroborated,
    );
    if (Object.values(result.corroborated).some((v) => v !== "hit"))
      throw Error("Synthetic fixture failed local review");
  }
}
