import { setTimeout as pause } from "node:timers/promises";

// CI can launch Chromium before the separate SQLite process finishes startup.
// Probe only the synthetic loopback server. Fail immediately on a child exit.
export async function waitForServer(child, url) {
  if (new URL(url).hostname !== "127.0.0.1")
    throw Error("Expected loopback test server");
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode)
      throw Error("Test server exited before startup");
    const response = await fetch(url, {
      signal: AbortSignal.timeout(1000),
      redirect: "error",
    }).catch(() => null);
    if (response) {
      const page = await response.text();
      if (!response.ok || !page.includes("Covert Social"))
        throw Error("Unexpected test server response");
      return;
    }
    await pause(80);
  }
  throw Error("Test server did not become ready");
}
