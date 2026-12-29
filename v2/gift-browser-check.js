// One black-box scenario for the staging release and the loopback rehearsal.
// No test account or document ID is accepted as input. No admin SDK, email
// dispatch, customer data, traces, request dumps or reusable credentials.
import { launchBrowser } from "./ops/gift-chromium.js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { readSheet } from "read-excel-file/node";
import bwip from "bwip-js";
import { check, id, origin as stage } from "./ops/gift-target.js";

const local = "http://127.0.0.1:4293/gift";
const password = () => randomUUID() + randomUUID();
const account = () => ({
  email: "smoke-" + randomUUID() + "@example.test",
  password: password(),
});
const act = (p, action) =>
  p
    .locator('[data-act="' + action + '"]')
    .first()
    .click();
const submit = (p, form) =>
  p.locator("#" + form + " button[type=submit]").click();
const set = (p, k, value) => p.locator('[name="' + k + '"]').fill(value);
const row = (p) =>
  p.locator("article").filter({ hasText: "Redbreast 12" }).first();
async function download(p, action) {
  const result = p.waitForEvent("download");
  await act(p, action);
  return readFileSync(await (await result).path());
}
const idle = (p) => p.locator("main[aria-busy]").waitFor({ state: "detached" });

export async function exercise({
  origin = local,
  live = false,
  expected,
} = {}) {
  check(
    live ? origin === stage && expected?.projectId === id : origin === local,
    "browser scope",
  );
  const url = origin + "/";
  const allowed = new Set(
    live
      ? [
          stage,
          "https://identitytoolkit.googleapis.com",
          "https://securetoken.googleapis.com",
          "https://firestore.googleapis.com",
        ]
      : [
          new URL(local).origin,
          "http://127.0.0.1:9298",
          "http://127.0.0.1:8398",
        ],
  );
  const browser = await launchBrowser(live);
  const accounts = [];
  let issue = false,
    step = "launch",
    failed = false,
    cleanup = true;
  const api = live
    ? "https://identitytoolkit.googleapis.com"
    : "http://127.0.0.1:9298/identitytoolkit.googleapis.com";
  const client = await browser.newContext();
  async function userCall(action, data) {
    const key = live ? expected.apiKey : "demo-gift-only";
    const r = await client.request.post(
      api + "/v1/accounts:" + action + "?key=" + encodeURIComponent(key),
      { data, maxRedirects: 0, timeout: 15000 },
    );
    check(r.ok(), "disposable account");
    return r.json();
  }
  async function page(link = url, mobile = true) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 375, height: 812 }
        : { width: 1280, height: 920 },
      hasTouch: mobile,
      isMobile: mobile,
      acceptDownloads: true,
    });
    p.setDefaultTimeout(30000);
    p.on("pageerror", () => {
      issue = true;
    });
    p.on("dialog", (d) => d.accept());
    await p.context().route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (allowed.has(u.origin)) return route.continue();
      issue = true;
      return route.abort();
    });
    const response = await p.goto(link);
    check(response.ok() && p.url() === link, "unredirected application");
    if (live) {
      const headers = response.headers();
      check(
        headers["x-frame-options"] === "DENY" &&
          headers["referrer-policy"] === "no-referrer",
        "hosting headers",
      );
    }
    return p;
  }
  const register = async (p) => {
    const a = account();
    await p.locator("#login").waitFor();
    await act(p, "register");
    await set(p, "email", a.email);
    await set(p, "password", a.password);
    accounts.push(a);
    await submit(p, "register");
    await p.locator("nav").waitFor();
    check(!(await p.locator("article").count()), "fresh account isolation");
  };
  try {
    if (live) {
      step = "deployed web config";
      const r = await client.request.get(url + "firebase-web.json", {
        maxRedirects: 0,
      });
      check(r.ok(), "site metadata");
      const web = await r.json();
      check(
        Object.keys(web).length === 3 &&
          ["projectId", "appId", "apiKey"].every((k) => web[k] === expected[k]),
        "same registered app",
      );
    }
    step = "owner registration";
    const p = await page();
    await register(p);
    step = "catalog and save";
    await act(p, "Add bottle");
    await set(p, "name", "Redbreast 12");
    await p.waitForFunction(
      () =>
        document.querySelector('[name="distillery"]')?.value ===
        "Midleton Distillery",
    );
    check((await p.inputValue('[name="proof"]')) === "80", "label proof");
    await p.locator("summary").filter({ hasText: "Organization" }).click();
    await set(p, "notes", "SYNTHETIC_PRIVATE");
    await submit(p, "editor");
    await row(p).waitFor();
    await p.reload();
    await row(p).waitFor();
    check(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "phone layout",
    );
    step = "offline copy";
    await act(p, "Settings");
    await act(p, "trust");
    await p.getByTitle("Remove offline copy").waitFor();
    await act(p, "Collection");
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await row(p).waitFor();
    step = "offline UPC photo";
    await act(p, "Add bottle");
    await p.locator("#photo").setInputFiles({
      name: "barcode.png",
      mimeType: "image/png",
      buffer: await bwip.toBuffer({
        bcid: "upca",
        text: "088004021344",
        scale: 4,
        height: 25,
        padding: 20,
        backgroundcolor: "FFFFFF",
      }),
    });
    await p.waitForFunction(
      () =>
        document.querySelector('#editor [name="name"]')?.value ===
        "Eagle Rare 10 Year",
    );
    check((await p.inputValue('[name="size"]')) === "750", "UPC size");
    await idle(p);
    await act(p, "close");
    step = "offline sync";
    await act(p, "fav:0");
    await p.locator(".liked").first().waitFor();
    await idle(p);
    await p.context().setOffline(false);
    await p.waitForFunction(() => !document.querySelector(".syncState"));
    await p.reload();
    await p.locator(".liked").first().waitFor();
    step = "backup";
    await act(p, "Settings");
    const original = await download(p, "backup");
    const backup = JSON.parse(original);
    check(
      backup.length === 1 &&
        backup[0].notes === "SYNTHETIC_PRIVATE" &&
        backup[0].favorite === true,
      "backup after offline sync",
    );
    step = "Excel export";
    const [header, values, ...extra] = await readSheet(
      await download(p, "excel"),
    );
    check(
      !extra.length &&
        values[header.indexOf("Product name")] === backup[0].name &&
        values[header.indexOf("Personal notes")] === "SYNTHETIC_PRIVATE",
      "Excel contents",
    );
    step = "guest privacy";
    await submit(p, "guest");
    const link = await p.inputValue("dialog textarea");
    check(
      link.startsWith(url + "guest.html#") &&
        /^[a-f0-9]{48}$/.test(new URL(link).hash.slice(1)),
      "guest token route",
    );
    await act(p, "close");
    // Read only the publication this run just created, without a user session.
    // The rendered dialog alone cannot establish what was publicly shared.
    const database = live
      ? "https://firestore.googleapis.com/v1/projects/" + id
      : "http://127.0.0.1:8398/v1/projects/demo-covert-gift";
    const publication = () =>
      client.request.get(
        database +
          "/databases/(default)/documents/guestViews/" +
          new URL(link).hash.slice(1),
        { maxRedirects: 0, timeout: 15000 },
      );
    const published = await publication();
    check(published.ok(), "guest snapshot available");
    const { fields } = await published.json();
    const rows = fields.rows.arrayValue.values;
    const visible = rows[0].mapValue.fields;
    check(
      rows.length === 1 &&
        visible.name.stringValue === backup[0].name &&
        !JSON.stringify(fields).includes("SYNTHETIC_PRIVATE") &&
        ["notes", "price", "value", "photo", "qty", "location", "custom"].every(
          (key) => !(key in visible),
        ),
      "guest snapshot privacy",
    );
    const guest = await page(link);
    await row(guest).waitFor();
    await act(guest, "view:0");
    check(
      !/SYNTHETIC_PRIVATE|Personal notes|Edit bottle|Purchase price/.test(
        await guest.locator("dialog").innerText(),
      ),
      "private projection",
    );
    await act(guest, "close");
    step = "manager acceptance";
    await act(p, "invite");
    const invite = await p.inputValue("dialog textarea");
    check(
      invite.startsWith(url + "#invite=") &&
        /^#invite=[a-f0-9]{48}$/.test(new URL(invite).hash),
      "invitation route",
    );
    await act(p, "close");
    const m = await page(url, false);
    await register(m);
    await m.goto(invite);
    await submit(m, "join");
    await row(m).waitFor();
    step = "cross-account sync";
    await act(m, "view:0");
    await act(m, "increase:0");
    await p.bringToFront();
    await act(p, "Collection");
    await p.locator("article").filter({ hasText: "× 2" }).first().waitFor();
    step = "revocation";
    await act(p, "Settings");
    await p.locator('[data-act^="revoke:member:"]').click();
    await m.getByText("Collection access unavailable").waitFor();
    await p.locator('[data-act^="revoke:guest:"]').click();
    await guest.getByText(/Showcase unavailable/).waitFor();
    await guest.reload();
    await guest.getByText(/Showcase unavailable/).waitFor();
    check(
      [403, 404].includes((await publication()).status()),
      "guest revocation",
    );
    step = "restore edited bottle";
    // The manager doubled the quantity. Restore the original backup and
    // verify a fresh read including identity, favorite and private metadata.
    await p.setInputFiles("#restore", {
      name: "backup.json",
      mimeType: "application/json",
      buffer: original,
    });
    await idle(p);
    await p.reload();
    await row(p).waitFor();
    await act(p, "Settings");
    check(
      isDeepStrictEqual(JSON.parse(await download(p, "backup")), backup),
      "restored backup after reload",
    );
    step = "tombstone";
    await act(p, "Collection");
    await act(p, "view:0");
    await act(p, "delete:0");
    await row(p).waitFor({ state: "detached" });
    await p.reload();
    await p.locator("nav").waitFor();
    check(
      !(await p.locator("article").count()) && !issue,
      "empty owner and no unexpected activity",
    );
    await act(p, "Settings");
    await p.setInputFiles("#restore", {
      name: "stale.json",
      mimeType: "application/json",
      buffer: original,
    });
    await p.getByText(/contains a deleted bottle/).waitFor();
    await idle(p);
    check(
      JSON.parse(await download(p, "backup")).length === 0,
      "no resurrection",
    );
    step = "signed-out offline lock";
    await act(p, "logout");
    await p.locator("#login").waitFor();
    await p.context().setOffline(true);
    await p.reload();
    await p.getByText("Connect to open your vault").waitFor();
    check(!(await p.locator("article,nav").count()), "locked after logout");
    await p.context().setOffline(false);
    await act(p, "retry");
    await p.locator("#login").waitFor();
    check(!issue, "no unexpected activity");
  } catch (e) {
    failed = true;
    console.error("Browser check stopped at", step, e.name);
  } finally {
    // Delete only users created by this invocation, using their own fresh
    // sign-in, even on partial failure. Firestore tombstones are never erased.
    for (const a of accounts.reverse()) {
      try {
        const session = await userCall("signInWithPassword", {
          ...a,
          returnSecureToken: true,
        });
        check(
          session.email === a.email && session.idToken,
          "synthetic identity",
        );
        await userCall("delete", { idToken: session.idToken });
      } catch {
        cleanup = false;
      }
    }
    await browser.close();
  }
  check(cleanup, "verify synthetic account cleanup");
  check(!failed, "browser workflow");
  console.log(
    "PASS",
    live ? "hosted HTTPS" : "emulated staging",
    "· owner, offline UPC and sync, Excel, guest snapshot privacy, manager sync, revocation, JSON restore, stale restore rejection, signed-out lock and test account cleanup",
  );
}
