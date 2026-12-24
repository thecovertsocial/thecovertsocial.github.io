import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
export const modelFile = fileURLToPath(
  new URL("./node_modules/covert-qwen.gguf", import.meta.url),
);
export async function verify(path = modelFile) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  if (
    hash.digest("hex") !==
    "ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a"
  )
    throw Error("Unexpected model weights");
}
