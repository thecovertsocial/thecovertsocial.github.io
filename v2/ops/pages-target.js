// Read the three public web identifiers from the exact deployed 1.3 client.
// No Firebase credentials, environment targets, live requests or deploy step.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const baseline = "70461f14733d2a8ce36673f655b453616a12a367";
export const tree = "4bd7f4c60017e0eee9cfe8bfe28f98b934b7bc30";
export const host = "https://thecovertsocial.github.io";
export const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
export function pagesClient(
  source = readFileSync(
    new URL("../../firebase-sync.mjs", import.meta.url),
    "utf8",
  ),
) {
  if (
    sha(source) !==
    "44022200ea3f389b1165abef94f4a0d76ceb175d14a43ff8b421c8244c345dc9"
  )
    throw Error(
      "Version 1.3 source changed. Review the production registration.",
    );
  const { apiKey, appId, projectId, authDomain } = JSON.parse(
    source.match(/JSON\.stringify\((\{"apiKey":.*?\}),null,2\)/)[1],
  );
  if (
    projectId !== "covert-social-d7805" ||
    authDomain !== projectId + ".firebaseapp.com" ||
    appId !== "1:844841397061:web:f2ed719436c2c2fae36c2c" ||
    !/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey)
  )
    throw Error("Unexpected public web client");
  return { projectId, appId, apiKey };
}
