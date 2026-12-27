// Surface assertion sites even when CI log downloads are unavailable.
// Emit test metadata only, never request bodies or authentication tokens.
if (process.env.GITHUB_ACTIONS) {
  process.on("uncaughtExceptionMonitor", (e) => {
    const stack = String(e.stack || "");
    const frame = stack.match(
      /\/(test|lab-test|price-watch-test|market-test|recognition-test|recognition-browser-test|rules-test|sync-test|gallery-test|firebase-test|provider-test|intelligence-test|firebase-worker-test|m2-test|gift-test|gift-rules-test|gift-smoke-test|gift-browser-check|gift-stage-test|gift-gate-test|visual)\.js:([0-9]+):[0-9]+/,
    );
    const test = process.argv[1].split("/").pop();
    const site = frame ? frame[1] + " line " + frame[2] : test;
    const reason =
      e.code === "ERR_ASSERTION"
        ? "assertion " + e.operator
        : e.name === "TimeoutError"
          ? "timeout"
          : String(e.code || e.name).replace(/[^\w/-]/g, "");
    console.error("::error::" + test + " " + reason + " at " + site);
  });
}
