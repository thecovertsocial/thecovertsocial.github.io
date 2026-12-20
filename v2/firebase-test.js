import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:4193/";
const auth = "http://127.0.0.1:9198/";
const firestore =
  "http://127.0.0.1:8198/v1/projects/demo-covert-social/databases/(default)/documents/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const email = crypto.randomUUID() + "@example.test",
  password = "bbbbbb";
const errors = [];
const page = async () => {
  const p = await browser.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith("http://127.0.0.1:"))
      errors.push("External connection");
  });
  await p.goto(origin);
  return p;
};
const act = (p, key) =>
  p
    .locator('[data-act="' + key + '"]')
    .first()
    .click();
const fill = (p, k, v) => p.locator('[name="' + k + '"]').fill(v);
const submit = (p) => p.locator("button[type=submit]").first().click();
const wait = (p, s) => p.locator(s).first().waitFor();
const register = async (p, mail) => {
  await act(p, "register");
  await fill(p, "email", mail);
  await fill(p, "password", "12345");
  assert(
    await p.locator("[name=password]").evaluate((el) => el.validity.tooShort),
  );
  await fill(p, "password", password);
  await submit(p);
  await wait(p, ".empty");
};
const clickSave = async (p) => {
  await submit(p);
  await p.locator("dialog").waitFor({ state: "hidden" });
};
let p;
try {
  p = await page();
  await register(p, email);
  await act(p, "Add bottle");
  await fill(p, "name", "Demo only");
  await fill(p, "brand", "Synthetic");
  await clickSave(p);
  await p.reload();
  await wait(p, "article");
  const accounts = await (
    await fetch(
      auth +
        "identitytoolkit.googleapis.com/v1/projects/demo-covert-social/accounts:batchGet",
      { headers: { authorization: "Bearer owner" } },
    )
  ).json();
  const uid = accounts.users.find((x) => x.email === email).localId;
  const list = async () => {
    const x = await (
      await fetch(firestore + "users/" + uid + "/bottles", {
        headers: { authorization: "Bearer owner" },
      })
    ).json();
    return x.documents[0].fields.record.mapValue.fields;
  };
  assert.equal((await list()).name.stringValue, "Demo only");
  console.log("PASS Firebase Auth signup, persistence and V1 record path");
  await act(p, "Settings");
  await act(p, "invite");
  await wait(p, "dialog textarea");
  const href = await p.locator("dialog textarea").inputValue();
  await act(p, "close");
  const m = await page();
  await register(m, "manager-" + email);
  await m.goto(href);
  await wait(m, "#join");
  await m.locator("#join button[type=submit]").click();
  await wait(m, "article");
  await act(m, "fav:0");
  await wait(m, ".liked");
  await act(p, "Collection");
  await act(p, "refresh");
  await wait(p, ".liked");
  await act(p, "Settings");
  await p.locator("#guest button[type=submit]").click();
  await wait(p, "dialog textarea");
  const url = await p.locator("dialog textarea").inputValue();
  await act(p, "close");
  const g = await page();
  await g.goto(url);
  await wait(g, "article");
  assert.equal(await g.locator('[data-act="Add bottle"]').count(), 0);
  for (const kind of ["member", "guest"]) {
    const button = p.locator('[data-act^="revoke:' + kind + '"]');
    await button.click();
    await button.waitFor({ state: "detached" });
  }
  await g.reload();
  await g.getByText(/Showcase unavailable/).waitFor();
  await act(m, "refresh");
  await wait(m, ".empty");
  console.log(
    "PASS Firebase adapter sharing flow, snapshot and revocation (client checks only)",
  );
  await act(p, "Collection");
  p.on("dialog", (d) => d.accept());
  await act(p, "view:0");
  await act(p, "delete:0");
  await wait(p, ".empty");
  assert.equal((await list()).deleted.booleanValue, true);
  await act(p, "Settings");
  await act(p, "logout");
  await wait(p, "#login");
  await act(p, "reset");
  await fill(p, "email", email);
  await submit(p);
  await wait(p, "#login");
  const codes = await (
    await fetch(auth + "emulator/v1/projects/demo-covert-social/oobCodes")
  ).json();
  const oobCode = codes.oobCodes.find((x) => x.email === email).oobCode;
  const reset = () =>
    fetch(
      auth +
        "identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-only",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oobCode, newPassword: "123456" }),
      },
    );
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  await fill(p, "email", email);
  await fill(p, "password", "123456");
  await submit(p);
  await wait(p, ".empty");
  assert.deepEqual(errors, []);
  console.log(
    "PASS deletion tombstone, emulator email reset, replay rejection, new login",
  );
} catch (e) {
  for (const ctx of browser.contexts())
    for (const tab of ctx.pages())
      console.log(
        (await tab.locator("body").innerText())
          .slice(-230)
          .replace(/[a-f0-9]{40,}/g, "[redacted]"),
      );
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
