// Local negative tests for the preflight, with no authentication or API calls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { id, origin, policy, target } from "./ops/gift-target.js";
const appId = "1:123456789:web:0123456789abcdef";
const fixture = {
  project: { projectId: id, state: "ACTIVE", projectNumber: "123456789" },
  billing: { projectId: id, billingEnabled: false },
  site: { name: "projects/123456789/sites/" + id, defaultUrl: origin },
  db: {
    name: "projects/" + id + "/databases/(default)",
    locationId: "us-east4",
    type: "FIRESTORE_NATIVE",
    databaseEdition: "STANDARD",
  },
  app: { projectId: id, appId, state: "ACTIVE" },
  auth: { signIn: { email: { enabled: true, passwordRequired: true } } },
  config: {
    projectId: id,
    appId,
    authDomain: id + ".firebaseapp.com",
    apiKey: "AIza" + "x".repeat(35),
    storageBucket: "not-used",
  },
};
assert.deepEqual(target(fixture), {
  projectId: id,
  appId,
  apiKey: fixture.config.apiKey,
});
for (const [section, changes] of [
  ["project", { projectId: "wrong-project" }],
  ["project", { projectNumber: "123456788" }],
  ["project", { state: "DELETED" }],
  ["site", { defaultUrl: "https://other.web.app" }],
  ["site", { name: "projects/123456789/sites/other" }],
  ["site", { appId: "different" }],
  ["billing", { billingEnabled: true }],
  ["billing", { billingEnabled: undefined }],
  ["billing", { billingAccountName: "linked" }],
  ["billing", { projectId: "other" }],
  ["db", { locationId: "us-west1" }],
  ["db", { databaseEdition: "ENTERPRISE" }],
  ["db", { name: "projects/other/databases/(default)" }],
  ["app", { projectId: "other" }],
  ["app", { state: "DELETED" }],
  ["config", { appId: "different" }],
  ["config", { projectId: "other" }],
  ["config", { authDomain: "other.firebaseapp.com" }],
  ["auth", { signIn: { email: { enabled: false } } }],
]) {
  assert.throws(() =>
    target({ ...fixture, [section]: { ...fixture[section], ...changes } }),
  );
}
const tested = readFileSync("gift-staging.rules", "utf8");
const local = readFileSync("gift-compat.rules", "utf8");
const gallery = readFileSync("gift-gallery.rules", "utf8");
// Exercise the candidate only on loopback. Neither direction of policy
// comparison may accidentally authorize it for an existing staging site.
assert.throws(() => policy(tested, gallery, true), /unreviewed local policy/);
assert.throws(() => policy(gallery, tested, true), /unexpected active/);
const locked =
  "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if false; } } }";
assert.equal(policy(tested, tested, false), "matched");
assert.equal(policy(locked, tested, true), "locked");
assert.throws(() => policy(locked, tested, false));
assert.throws(() => policy(locked.replace("false", "true"), tested, true));
assert.throws(() => policy(local, tested, true));
assert.throws(() => policy(tested, local, false));
assert.throws(() => policy(tested + "\n", tested, true));
console.log(
  "PASS staging project, Auth, app identity, site, billing, region and reviewed-policy gates",
);
