// Synthetic principals on hard-coded loopback emulators. No Firebase Admin SDK.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const newEmail = () => crypto.randomUUID() + "@example.test";
const user = newEmail(),
  pass = crypto.randomUUID(),
  worker = newEmail(),
  secret = crypto.randomUUID();
const auth = "http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/";
const store =
  "http://127.0.0.1:8198/v1/projects/demo-covert-social/databases/(default)/documents/";
const admin = {
  authorization: "Bearer owner",
  "content-type": "application/json",
};
const web = "http://127.0.0.1:4193/";
const file = mkdtempSync(tmpdir() + "/scoped-research-") + "/password";
writeFileSync(file, secret, { mode: 0o600 });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const signup = await fetch(auth + "accounts:signUp?key=demo-only", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: worker,
      password: secret,
      returnSecureToken: true,
    }),
  });
  assert.equal(signup.status, 200);
  const { localId } = await signup.json();
  let p;
  const act = (key) =>
    p
      .locator('[data-act="' + key + '"]')
      .first()
      .click();
  async function login(register = false) {
    p = await browser.newPage({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(12000);
    await p.goto(web);
    if (register) await act("register");
    await p.fill("[name=email]", user);
    await p.fill("[name=password]", pass);
    await p.click("button[type=submit]");
    await p.locator("nav").waitFor();
  }
  async function add(name) {
    await act("Add bottle");
    await p.fill("#editor [name=name]", name);
    await p.click("#editor button[type=submit]");
    await p.locator("dialog").waitFor({ state: "hidden" });
  }
  await login(true);
  await add("Redbreast 12");
  await add("Four Roses");
  const accounts = await (
    await fetch(auth + "projects/demo-covert-social/accounts:batchGet", {
      headers: admin,
    })
  ).json();
  const uid = accounts.users.find((x) => x.email === user).localId;
  await act("Settings");
  await act("logout");
  await p.locator("#login").waitFor();
  await p.close();
  const put = await fetch(store + "researchGrants/" + localId, {
    method: "PATCH",
    headers: admin,
    body: JSON.stringify({
      fields: {
        owner: { stringValue: uid },
        expires: { integerValue: String(Date.now() + 600000) },
      },
    }),
  });
  assert(put.ok);
  const jobs = async () =>
    (
      await (
        await fetch(store + "users/" + uid + "/research", { headers: admin })
      ).json()
    ).documents.map((d) => d.fields);
  const queued = await jobs();
  assert.equal(queued.length, 2);
  assert(
    queued.every(
      (d) =>
        d.phase.stringValue === "queued" && !d.value && !d.notes && !d.photo,
    ),
  );
  const run = () =>
    execFileSync(
      process.execPath,
      ["intelligence/firestore-worker.js", "--once"],
      {
        timeout: 25000,
        env: {
          ...process.env,
          RESEARCH_TARGET: "emulator",
          RESEARCH_OWNER: uid,
          RESEARCH_EMAIL: worker,
          RESEARCH_WORKER_UID: localId,
          RESEARCH_PASSWORD_FILE: file,
        },
        stdio: "inherit",
      },
    );
  run();
  const done = await jobs();
  assert.deepEqual(done.map((d) => d.phase.stringValue).sort(), [
    "ready",
    "review",
  ]);
  run();
  assert.deepEqual(await jobs(), done);
  await login();
  await p
    .locator("article")
    .filter({ hasText: "Redbreast 12" })
    .locator("button")
    .first()
    .click();
  await p.getByText("Midleton Distillery", { exact: true }).waitFor();
  await act("close");
  await act("research");
  await p.locator(".ci-line").filter({ hasText: "Four Roses" }).click();
  await p.locator('[data-act^="choose:"]').first().click();
  await p.locator("dialog").waitFor({ state: "hidden" });
  assert((await jobs()).every((d) => d.phase.stringValue === "applied"));
  console.log(
    "PASS Firestore queue persisted across logout and browser close, independent worker, restart, owner sync and manual review",
  );
} finally {
  unlinkSync(file);
  await browser.close();
}
