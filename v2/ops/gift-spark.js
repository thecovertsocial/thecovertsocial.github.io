// Run through firebase-tools@15.14.0 with a temporary interactive CLI session.
// No token arguments, ADC fallback, service accounts, project aliases or defaults.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
  readdirSync,
  unlinkSync,
  copyFileSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import { id, origin, target, check, policy } from "./gift-target.js";

let step = "pinned CLI";
const mode = process.argv[2] || "check";
const read = (f) => readFileSync(f, "utf8");
const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
process.umask(0o077);

async function main() {
  check(
    process.argv.length <= 3 && ["check", "release", "test"].includes(mode),
    "usage",
  );
  check(
    !Object.keys(process.env).some((k) =>
      /^(FIREBASE_TOKEN|FIREBASE_.*_URL|FIRESTORE_URL|FIRESTORE_EMULATOR_HOST|FIREBASE_AUTH_EMULATOR_HOST|FIREBASE_EMULATOR_HUB|CLOUDSDK_AUTH_ACCESS_TOKEN)$/.test(
        k,
      ),
    ),
    "credential or endpoint override",
  );
  const cli = realpathSync(
    execFileSync("which", ["firebase"], { encoding: "utf8" }).trim(),
  );
  const fromCLI = createRequire(cli);
  check(fromCLI("../../package.json").version === "15.14.0", "CLI version");
  step = "user-mediated Firebase CLI login";
  // Use the pinned CLI's own authentication and HTTP transport. The client
  // attaches credentials in memory. No credential files are read by the app.
  const auth = fromCLI("../auth.js");
  const options = { project: id, projectId: id, nonInteractive: true };
  const account = auth.getGlobalDefaultAccount();
  check(account, "missing CLI login");
  auth.setActiveAccount(options, account);
  await fromCLI("../requireAuth.js").requireAuth(options);
  const { Client } = fromCLI("../apiv2.js");
  const get = async (host, path, version = "v1") => {
    step = host + " metadata";
    const r = await new Client({
      urlPrefix: "https://" + host + ".googleapis.com",
      apiVersion: version,
    }).get("/" + path, { timeout: 20000, skipLog: { resBody: true } });
    return r.body;
  };
  const projectPath = "projects/" + id;
  const firebase = (suffix = "") =>
    get("firebase", projectPath + suffix, "v1beta1");
  const local = read("gift-staging.rules");
  async function gate(allowLocked = false) {
    const project = await firebase();
    const apps = await firebase("/webApps");
    check(apps.apps?.length === 1 && !apps.nextPageToken, "single web app");
    const app = apps.apps[0];
    check(
      app.projectId === id && /^1:\d+:web:[a-f0-9]+$/.test(app.appId),
      "web app ID",
    );
    const config = await firebase("/webApps/" + app.appId + "/config");
    const db = await get("firestore", projectPath + "/databases/(default)");
    const site = await get(
      "firebasehosting",
      projectPath + "/sites/" + id,
      "v1beta1",
    );
    const auth = await get(
      "identitytoolkit",
      "admin/v2/" + projectPath + "/config",
      "",
    );
    const release = await get(
      "firebaserules",
      projectPath + "/releases/cloud.firestore",
    );
    check(
      /^projects\/covert-dev-gift\/rulesets\/[a-zA-Z0-9-]+$/.test(
        release.rulesetName,
      ),
      "staging ruleset name",
    );
    const ruleset = await get("firebaserules", release.rulesetName);
    check(ruleset.source?.files?.length === 1, "single policy");
    const state = policy(ruleset.source.files[0].content, local, allowLocked);
    const billing = await get("cloudbilling", projectPath + "/billingInfo");
    const web = target({ project, billing, db, site, app, config, auth });
    console.log(
      "Verified",
      id,
      "· billing disabled · staging Auth, default database and site · policy",
      state,
    );
    return { web, state };
  }
  const initial = await gate(mode !== "test");
  step = "staging browser TLS verification";
  const { probeHosting } = await import("./gift-chromium.js");
  console.log("HTTPS staging origin returned", await probeHosting());
  if (mode === "check") return;
  if (mode === "release") {
    const dir = mkdtempSync(join(tmpdir(), "covert-spark-"));
    const input = join(dir, "public-web.json");
    const write = (name, val) =>
      writeFileSync(join(dir, name), JSON.stringify(val), { mode: 0o600 });
    step = "staging build";
    write("public-web.json", initial.web);
    try {
      execFileSync(process.execPath, ["build-gift.js", "--staging"], {
        env: { ...process.env, GIFT_WEB_CONFIG: input },
        stdio: "pipe",
      });
    } finally {
      unlinkSync(input);
    }
    const hosting = JSON.parse(read("gift-hosting.json")).hosting;
    check(
      hosting.public === "gift-staging" &&
        Object.keys(hosting).every((k) =>
          ["public", "ignore", "headers"].includes(k),
        ),
      "hosting manifest",
    );
    check(
      JSON.stringify(JSON.parse(read("gift-staging/firebase-web.json"))) ===
        JSON.stringify(initial.web),
      "built config",
    );
    // Isolate CLI discovery, deployment hooks and files from the checkout.
    mkdirSync(join(dir, "gift-staging"));
    for (const f of readdirSync("gift-staging", { withFileTypes: true })) {
      check(
        (f.isFile() &&
          /^[a-z0-9.-]+\.(?:js|html|css|png|webp|woff2|webmanifest|bin|gz)$/i.test(
            f.name,
          )) ||
          (f.isFile() && f.name === "firebase-web.json"),
        "static asset",
      );
      copyFileSync(
        join("gift-staging", f.name),
        join(dir, "gift-staging", f.name),
      );
    }
    write("hosting.json", { hosting: { ...hosting, site: id } });
    const policyConfig = JSON.parse(read("gift-staging.json"));
    check(
      JSON.stringify(policyConfig) ===
        JSON.stringify({ firestore: { rules: "gift-staging.rules" } }),
      "rules-only configuration",
    );
    write("rules.json", policyConfig);
    writeFileSync(join(dir, "gift-staging.rules"), local);
    const deploy = async (only, file) => {
      const now = await gate(only === "firestore:rules");
      check(
        JSON.stringify(now.web) === JSON.stringify(initial.web),
        "web configuration drift",
      );
      if (only === "firestore:rules" && now.state === "matched") return;
      step = "CLI deploy " + only;
      execFileSync(
        process.execPath,
        [
          cli,
          "deploy",
          "--config",
          file,
          "--only",
          only,
          "--project",
          id,
          "--non-interactive",
        ],
        { cwd: dir, stdio: "pipe", timeout: 240000 },
      );
      console.log("Released", only, "to", id);
    };
    await deploy("firestore:rules", "rules.json");
    await deploy("hosting", "hosting.json");
    await gate();
  }
  step = "synthetic HTTPS checks";
  const { exercise } = await import("../gift-browser-check.js");
  await exercise({ origin, live: true, expected: initial.web });
}
main().catch((e) => {
  // Never forward CLI diagnostics, API responses, credentials, or share URLs.
  console.error(
    "Stopped at",
    step,
    e.message?.startsWith("Gate failed · ") ? e.message : "",
  );
  process.exitCode = 1;
});
