// This worker has no Firebase, inventory, logging or external API access.
// PaddleOCR English PP-OCRv3 detector and PP-OCRv4 recognizer via RapidOCR.
// English alphabet order from PaddleOCR ppocr/utils/en_dict.txt (Apache 2.0).
import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
const alphabet =
  "0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~!\"#$%&'()*+,-./ ";
env.wasm.numThreads = 1;
env.wasm.proxy = false;
env.wasm.wasmPaths = {
  wasm: new URL("./vision-runtime.wasm", self.location.href).href,
};
const load = async (file) => {
  const res = await fetch("./" + file, {
    credentials:
      typeof __GIFT_MODE__ !== "undefined" && __GIFT_MODE__ === "lab"
        ? "same-origin"
        : "omit",
    redirect: "error",
  });
  if (!res.ok) throw Error("Missing model");
  return InferenceSession.create(await res.arrayBuffer(), {
    executionProviders: ["wasm"],
    enableCpuMemArena: false,
    enableMemPattern: false,
  });
};
const run = async (session, tensor) => {
  const result = await session.run({ [session.inputNames[0]]: tensor });
  return result[session.outputNames[0]];
};
function pixels(ctx, detector) {
  const { width: w, height: h } = ctx.canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  const n = w * h,
    out = new Float32Array(n * 3);
  for (let c = 0; c < 3; c++) {
    const mean = detector ? [0.485, 0.456, 0.406][c] : 0.5;
    const std = detector ? [0.229, 0.224, 0.225][c] : 0.5;
    for (let i = 0; i < n; i++)
      out[n * c + i] = (data[i * 4 + 2 - c] / 255 - mean) / std;
  }
  return new Tensor("float32", out, [1, 3, h, w]);
}
// Recover oriented lines from connected text probabilities. Principal axes
// handle tilted photographs without shipping a second computer vision runtime.
function lines(mask, w, h) {
  const stack = new Int32Array(w * h),
    found = [];
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] < 0.3) continue;
    let end = 1,
      x = 0,
      y = 0,
      xx = 0,
      yy = 0,
      xy = 0;
    mask[start] = 0;
    stack[0] = start;
    for (let i = 0; i < end; i++) {
      const p = stack[i],
        a = p % w,
        b = (p / w) | 0;
      x += a;
      y += b;
      xx += a * a;
      yy += b * b;
      xy += a * b;
      for (const q of [p - w, p + w, p - 1, p + 1]) {
        if (mask[q] >= 0.3 && Math.abs((q % w) - a) <= 1) {
          mask[q] = 0;
          stack[end++] = q;
        }
      }
    }
    if (end < 45) continue;
    x /= end;
    y /= end;
    let angle =
      Math.atan2(2 * (xy / end - x * y), xx / end - x * x - yy / end + y * y) /
      2;
    if (Math.abs(angle) < 0.04) angle = 0;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    let l = Infinity,
      r = -Infinity,
      t = Infinity,
      b = -Infinity;
    for (let i = 0; i < end; i++) {
      const u = (stack[i] % w) - x,
        v = ((stack[i] / w) | 0) - y;
      const a = u * cos + v * sin,
        d = v * cos - u * sin;
      l = Math.min(l, a);
      r = Math.max(r, a);
      t = Math.min(t, d);
      b = Math.max(b, d);
    }
    const width = r - l,
      height = b - t;
    if (
      width < 10 ||
      height < 3 ||
      width < 1.15 * height ||
      end < 0.27 * width * height
    )
      continue;
    const margin = (0.58 * width * height) / (width + height);
    found.push({
      x: x + ((l + r) * cos) / 2 - ((t + b) * sin) / 2,
      y: y + ((l + r) * sin) / 2 + ((t + b) * cos) / 2,
      angle,
      width: width + 2 * margin,
      height: height + 2 * margin,
      area: end,
    });
  }
  return found.sort((a, b) => b.area - a.area);
}
function decode({ data, dims }) {
  const [, steps, classes] = dims;
  if (classes !== alphabet.length + 1 && classes !== alphabet.length + 2)
    throw Error("Alphabet mismatch");
  let text = "",
    last = 0,
    score = 0;
  for (let i = 0; i < steps; i++) {
    const offset = i * classes;
    let best = 0;
    for (let j = 1; j < classes; j++)
      if (data[offset + j] > data[offset + best]) best = j;
    if (best && best !== last) {
      text += alphabet[best - 1] || " ";
      score += data[offset + best];
    }
    last = best;
  }
  return { text: text.trim(), score: text ? score / text.length : 0 };
}
let det, rec;
async function scan(image, rotate = true) {
  const scale = Math.min(2, 576 / Math.max(image.width, image.height));
  const dim = (n) => Math.max(32, Math.round((scale * n) / 32) * 32);
  const w = dim(image.width),
    h = dim(image.height);
  const ctx = new OffscreenCanvas(w, h).getContext("2d", {
    willReadFrequently: true,
  });
  ctx.drawImage(image, 0, 0, w, h);
  det ??= await load("vision-det.bin");
  const mask = await run(det, pixels(ctx, true));
  const boxes = lines(mask.data, w, h).slice(0, 10);
  if (!boxes.length) return "";
  if (
    rotate &&
    w > h &&
    boxes
      .filter((b) => Math.abs(b.angle) > 1.1)
      .reduce((s, b) => s + b.area, 0) >
      boxes.reduce((s, b) => s + b.area, 0) * 0.5
  ) {
    const rotated = new OffscreenCanvas(image.height, image.width);
    const draw = rotated.getContext("2d");
    draw.translate(image.height, 0);
    draw.rotate(Math.PI / 2);
    draw.drawImage(image, 0, 0);
    return scan(rotated, false);
  }
  rec ??= await load("vision-rec.bin");
  async function readLine(box, inverted) {
    const width = Math.max(
      64,
      Math.min(416, Math.round((48 * box.width) / box.height)),
    );
    const crop = new OffscreenCanvas(width, 48).getContext("2d");
    crop.fillStyle = "white";
    crop.fillRect(0, 0, width, 48);
    crop.translate(width / 2, 24);
    crop.scale(width / box.width, 48 / box.height);
    crop.rotate((inverted ? Math.PI : 0) - box.angle);
    crop.drawImage(image, -box.x, -box.y, w, h);
    return decode(await run(rec, pixels(crop, false)));
  }
  // Test orientation on a few large lines, reusing the detector and model.
  // Never mix opposing reads of the same label (especially proof and age).
  const upright = [],
    reverse = [];
  const sample = boxes.slice(0, 3);
  for (const box of sample) upright.push(await readLine(box, false));
  const evidence = (lines) =>
    lines.reduce(
      (total, { text, score }) =>
        total +
        (score >= 0.82
          ? Math.min(12, (text.match(/[a-z]/gi) || []).length)
          : 0),
      0,
    );
  if (evidence(upright) < 5) {
    for (const box of sample) reverse.push(await readLine(box, true));
  }
  const inverted = evidence(reverse) >= 5 + evidence(upright);
  const hits = [];
  for (const [i, box] of boxes.entries()) {
    const line =
      (inverted ? reverse : upright)[i] ?? (await readLine(box, inverted));
    if (line.score >= 0.65 && line.text.length >= 2)
      hits.push({ ...box, ...line });
  }
  return hits
    .sort((a, b) => (inverted ? b.y - a.y : a.y - b.y))
    .map((x) => x.text)
    .join("\n")
    .slice(0, 600);
}
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ text: await scan(data) });
  } catch {
    self.postMessage({ unavailable: true });
  } finally {
    data.close();
  }
};
