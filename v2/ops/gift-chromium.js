// Desktop CLI sessions have a disposable HOME. Give only the staging test
// browser the same HTTPS CA already trusted by Node. No global trust changes,
// insecure Chromium arguments, TLS exceptions, or persistent browser profile.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { origin, check } from "./gift-target.js";

export async function launchBrowser(live) {
  const proxy = live && process.env.HTTPS_PROXY;
  const cert = process.env.NODE_EXTRA_CA_CERTS;
  let home;
  const cleanup = () => {
    if (home) rmSync(home, { recursive: true, force: true });
    home = undefined;
  };
  try {
    if (proxy && cert && process.platform === "linux") {
      home = mkdtempSync(join(tmpdir(), "gift-browser-"));
      const nss = join(home, ".pki", "nssdb");
      mkdirSync(nss, { recursive: true, mode: 0o700 });
      const certutil = (...args) =>
        execFileSync("certutil", [...args, "-d", "sql:" + nss], {
          stdio: "pipe",
        });
      certutil("-N", "--empty-password");
      certutil("-A", "-t", "C,,", "-n", "Cloud HTTPS proxy", "-i", cert);
    }
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      ...(proxy ? { proxy: { server: proxy } } : {}),
      ...(home
        ? {
            env: {
              ...process.env,
              HOME: home,
              XDG_CONFIG_HOME: join(home, ".config"),
            },
          }
        : {}),
    });
    browser.once("disconnected", cleanup);
    return browser;
  } catch (error) {
    cleanup();
    throw error;
  }
}

// Read-only, exact-origin TLS probe. A newly provisioned empty Hosting site
// normally returns 404. It must be reachable even before the first release.
export async function probeHosting() {
  const browser = await launchBrowser(true);
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.route("**/*", (r) =>
      r.request().url() === origin + "/" ? r.continue() : r.abort(),
    );
    const r = await page.goto(origin + "/", {
      waitUntil: "commit",
      timeout: 20000,
    });
    check(
      r && [200, 404].includes(r.status()) && r.url() === origin + "/",
      "Hosting transport",
    );
    return r.status();
  } finally {
    await browser.close();
  }
}
