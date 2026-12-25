// All release gates fail closed. Only the inspected, isolated Spark project
// and the exact policy tested in Actions are eligible for this rehearsal.
import { createHash } from "node:crypto";
import { stagingConfig } from "../gift-config.js";

export const id = "covert-dev-gift";
export const origin = "https://" + id + ".web.app";
export const reviewed =
  "e209513c70c1f04d157c486c60e4a75ae831936cdea1ff4a7fafea75b183762d";
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function check(test, name) {
  if (!test) throw Error("Gate failed · " + name);
}

export function target({ project, billing, site, db, app, config, auth }) {
  check(
    project.projectId === id &&
      project.state === "ACTIVE" &&
      /^\d{5,18}$/.test(project.projectNumber),
    "project identity",
  );
  check(
    billing.projectId === id &&
      billing.billingEnabled === false &&
      !billing.billingAccountName,
    "Spark billing status",
  );
  const names = [id, String(project.projectNumber)].map(
    (key) => "projects/" + key,
  );
  check(
    names.some((n) => site.name === n + "/sites/" + id) &&
      site.defaultUrl === origin &&
      (!site.appId || site.appId === app.appId),
    "default Hosting site",
  );
  check(
    names.some((n) => db.name === n + "/databases/(default)") &&
      db.locationId === "us-east4" &&
      db.type === "FIRESTORE_NATIVE" &&
      db.databaseEdition === "STANDARD",
    "default Standard database",
  );
  check(
    auth.signIn?.email?.enabled === true &&
      auth.signIn.email.passwordRequired === true,
    "email/password sign-in",
  );
  check(
    app.projectId === id &&
      app.appId.startsWith("1:" + project.projectNumber + ":web:") &&
      app.state === "ACTIVE" &&
      config.projectId === id &&
      config.appId === app.appId &&
      config.authDomain === id + ".firebaseapp.com",
    "registered web app",
  );
  return stagingConfig({
    projectId: id,
    appId: app.appId,
    apiKey: config.apiKey,
  });
}

export function policy(source, local, beforeRules) {
  check(digest(local) === reviewed, "unreviewed local policy");
  if (digest(source) === reviewed) return "matched";
  // The first release can replace only the console's initial locked policy.
  // Do not silently replace a changed ruleset, even in staging.
  const compact = source.replace(/\/\/[^\r\n]*/g, "").replace(/\s/g, "");
  check(
    beforeRules &&
      /^rules_version=['"]2['"];servicecloud\.firestore\{match\/databases\/\{database\}\/documents\{match\/\{document=\*\*\}\{allowread,write:iffalse;\}\}\}$/.test(
        compact,
      ),
    "unexpected active Firestore policy",
  );
  return "locked";
}
