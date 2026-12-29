import { createReadStream, createWriteStream } from "node:fs";
import { rename, unlink } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { modelFile, verify } from "./verify.js";
const temp = modelFile + "." + randomUUID();
try {
  await pipeline(
    (async function* () {
      for (let i = 1; i <= 5; i++)
        yield* createReadStream(
          new URL(
            "./node_modules/tripilot-model-qwen-part-" +
              i +
              "/artifacts/weights.part",
            import.meta.url,
          ),
        );
    })(),
    createWriteStream(temp, { flags: "wx", mode: 0o600 }),
  );
  await verify(temp);
  await rename(temp, modelFile);
  console.log("Qwen3 0.6B Q4_K_M verified");
} finally {
  await unlink(temp).catch(() => {});
}
