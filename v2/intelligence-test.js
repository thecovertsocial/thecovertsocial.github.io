import { waitForServer } from "./test-server.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { answer, modelProvider, proposals } from "./intelligence/concierge.js";
import {
  research,
  fill,
  publicResearch,
  photoValid,
} from "./intelligence/research.js";
import { intelligence } from "./intelligence/engine.js";

import { reference } from "./reference.js";
import { suggestions } from "./catalog.js";
import { project } from "./projection.js";
const nameStudy = reference.map(({ name }) => research({ name }));
const resultCounts = Object.fromEntries(
  ["ready", "review", "manual"].map((k) => [
    k,
    nameStudy.filter((x) => x.status === k).length,
  ]),
);
assert.deepEqual(resultCounts, { ready: 17, review: 18, manual: 1 });
for (const [i, x] of nameStudy.entries()) {
  const { row } = fill({ name: reference[i].name }, x);
  assert(!row.price && !row.value && !row.size && !row.barcode);
  if (x.status === "ready") {
    assert.equal(row.proof, reference[i].proof);
    assert.equal(row.brand, reference[i].brand);
    assert.equal(row.category, reference[i].category);
    assert(row.source.includes("CC BY 4.0"));
  } else assert.deepEqual(row, { name: reference[i].name });
}
assert.equal(suggestions(reference, "Redbreast 12").length, 1);
assert.equal(
  research({ name: "Weller Special Reserve" }).candidates[0].fields.brand,
  "W.L. Weller",
);
console.log("PASS 36 name-only checks", resultCounts);
const privateRows = [
  {
    id: "a",
    name: "Redbreast 12",
    qty: "2",
    value: "60",
    price: "30",
    proof: "80",
    notes: "SECRET_TOKEN",
  },
  { name: "Glenfiddich 12", qty: "1", status: "Wishlist", value: "200" },
];
assert.equal(
  (await answer("How much is MissingBottle worth?", privateRows)).title,
  "Which bottle?",
);
assert.match(
  (await answer("How old is Redbreast 12?", privateRows)).text,
  /No saved age/,
);
assert.match(
  (await answer("How many Redbreast 12 bottles do I own?", privateRows)).text,
  /2 bottles/,
);
assert.equal(
  (await answer("Recommend a flight of tequila", privateRows)).title,
  "No eligible pours",
);
const fakeFailure = {
  name: "unavailable",
  classify: async () => {
    throw Error("outage");
  },
};
const response = await answer(
  "What is my collection worth?",
  privateRows,
  fakeFailure,
);
assert(response.model.includes("fallback"));
assert.match(response.text, /\$120\.00/);
assert.doesNotMatch(response.text, /200\.00|SECRET_TOKEN/);
assert.match(
  (await answer("What is the proof of Redbreast 12?", privateRows)).text,
  /80 proof/,
);
assert.doesNotMatch(
  (await answer("Suggest a tasting flight", privateRows)).text,
  /Glenfiddich/,
);
assert.match((await answer("How do I share?", privateRows)).text, /Guest/);
assert.equal(
  (await answer("Compare Redbreast 12 and Glenfiddich 12", privateRows)).title,
  "Side by side",
);
assert.equal(
  (await answer("Compare unavailableX and unavailableY", privateRows)).title,
  "Narrow the comparison",
);
const disabled = modelProvider({ COVERT_MODEL: "cloudflare-gemma" });
assert.match(disabled.name, /local classifier/);
const fakeCloud = modelProvider(
  {
    COVERT_MODEL: "cloudflare-gemma",
    CF_ACCOUNT_ID: "a".repeat(32),
    CF_AI_TOKEN: "synthetic",
    COVERT_CF_FREE_ONLY: "confirmed",
  },
  async (url, opts) => {
    assert.equal(new URL(url).hostname, "api.cloudflare.com");
    assert(!/SECRET_TOKEN|Redbreast|example/i.test(opts.body));
    return Response.json({ result: { response: "unrecognized output" } });
  },
);
assert.match(
  (
    await answer(
      "Redbreast SECRET_TOKEN me@example.com",
      privateRows,
      fakeCloud,
    )
  ).model,
  /fallback/,
);
const mock = modelProvider(
  { COVERT_MODEL: "ollama-gemma" },
  async (url, opts) => {
    assert.match(url, /^http:\/\/127\.0\.0\.1:11434/);
    assert.doesNotMatch(opts.body, /Redbreast|SECRET_TOKEN|example\.test/i);
    return Response.json({ message: { content: "overview" } });
  },
);
assert.match(
  (
    await answer(
      "summarize SECRET_TOKEN Redbreast me@example.test",
      privateRows,
      mock,
    )
  ).model,
  /gemma/,
);
assert.equal(proposals([{ kind: "image", n: 2 }])[0].signals, 2);
assert(!photoValid("data:image/png;base64,QUJDRA=="));
const data = research({ name: "Wild Turkey 101", proof: "80" });
assert.equal(data.status, "review");
const correction = fill(
  { name: "Wild Turkey 101", proof: "80", notes: "mine" },
  { ...data, selected: data.candidates[0].id },
);
assert.equal(correction.row.proof, "80");
assert(!correction.row.abv);
assert.equal(correction.row.notes, "mine");
assert.equal(research({ name: "Four Roses" }).status, "review");
assert.equal(research({ name: "NoSuchSyntheticSpirit" }).status, "manual");
const photoCode = "080244009236";
const publicFixture = await publicResearch(photoCode, async (url) => {
  assert(!url.includes("SECRET_TOKEN"));
  return {
    bytes: Buffer.from(
      JSON.stringify(
        url.includes("prices.")
          ? { items: [] }
          : {
              status: 1,
              product: {
                code: photoCode,
                product_name: "Fixture",
                quantity: "750 ml",
              },
            },
      ),
    ),
  };
});
assert.equal(publicFixture.product.size, "750");
console.log(
  "PASS matching, conflicts, intent model, external adapter fixtures, private fallback and price calculations",
);

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE vault(owner TEXT PRIMARY KEY,rev INTEGER,data TEXT)");
const one = (q, ...values) => db.prepare(q).get(...values),
  run = (q, ...values) => db.prepare(q).run(...values),
  all = (q, ...values) => db.prepare(q).all(...values);
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const x = fn();
    db.exec("COMMIT");
    return x;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const services = { one, run, all, transaction, db };
let now = Date.now(),
  calls = 0;
const options = {
  now: () => now,
  delay: 0,
  budget: 3,
  provider: async (code) => {
    assert.equal(code, photoCode);
    calls++;
    throw Error("synthetic failure");
  },
};
const engine = intelligence(services, options);
const record = {
  id: "x",
  name: "Buffalo Trace Bourbon",
  barcode: photoCode,
  notes: "SECRET_TOKEN",
  qty: 1,
};
run("INSERT INTO vault VALUES(?,0,?)", "owner", JSON.stringify([record]));
engine.reconcile("owner", [record]);
engine.reconcile("owner", [record]);
assert.equal(engine.summary("owner").queued, 1);
assert(!engine.report("other", record.id));
run(
  "UPDATE research_jobs SET status='running',ticket='old',due=?",
  now + 60000,
);
const restart = intelligence(services, options);
await restart.tick();
assert.equal(restart.summary("owner").running, 1);
now += 61000;
await restart.tick();
assert.equal(restart.summary("owner").ready, 1);
const current = () => JSON.parse(one("SELECT data FROM vault").data);
assert.equal(current()[0].size, "750");
assert.equal(current()[0].notes, "SECRET_TOKEN");
assert.equal(
  restart.report("owner", "x").observations[0].kind,
  "Historical shelf price",
);
assert.deepEqual(
  restart.report("owner", "x").evidence[0].fields.includes("distillery"),
  true,
);
const startOnline = () =>
  restart.action(
    "owner",
    "x",
    "online",
    null,
    one("SELECT rev FROM vault").rev,
  );
startOnline();
for (let n = 0; n < 3; n++) {
  now += 22000;
  await restart.tick();
  assert.equal(
    restart.report("owner", "x").status,
    n === 2 ? "failed" : "retry",
  );
}
startOnline();
now += 60000;
await restart.tick();
assert.equal(calls, 3);
assert.equal(restart.report("owner", "x").online, "quota");
const before = current(),
  changed = [{ ...before[0], distillery: "" }];
run("UPDATE vault SET data=?,rev=rev+1", JSON.stringify(changed));
engine.reconcile("owner", changed, before);
await engine.tick();
assert.equal(current()[0].distillery, "");
assert(!engine.report("owner", "x").evidence[0].fields.includes("distillery"));
assert(engine.report("owner", "x").evidence[0].fields.includes("proof"));
now += 86400000;
const creditTest = intelligence(services, {
  ...options,
  provider: async (code) => ({
    observations: [],
    product: {
      name: "Test label",
      barcode: code,
      source:
        "Open Food Facts · ODbL · https://world.openfoodfacts.org/product/" +
        code,
    },
    photo: "data:image/jpeg;base64,/9j/2Q==",
  }),
});
const existingSource = current()[0].source;
startOnline();
await creditTest.tick();
assert.equal(creditTest.report("owner", "x").status, "review");
assert(!current()[0].photo);
assert.equal(
  creditTest.action(
    "owner",
    "x",
    "choose",
    "off",
    one("SELECT rev FROM vault").rev,
  ).ok,
  true,
);
assert.equal(current()[0].source, existingSource);
assert(current()[0].photoCredit.includes("CC BY-SA"));
assert(project(current(), { photo: true })[0].source.includes("CC BY-SA"));
assert(!project(current())[0].source);
assert(!project(current())[0].photoCredit);
assert(creditTest.report("owner", "x").evidence.length >= 2);
assert.equal(creditTest.quota("owner", "disabled", 0), false);
const deletion = intelligence(services, {
  ...options,
  provider: async () => {
    run("UPDATE vault SET data='[]',rev=rev+1");
    engine.reconcile("owner", []);
    return { observations: [] };
  },
});
startOnline();
await deletion.tick();
assert.deepEqual(current(), []);
assert.equal(one("SELECT count(*) n FROM research_evidence").n, 0);
assert.equal(engine.report("owner", "x"), null);
assert.doesNotMatch(
  JSON.stringify(all("SELECT * FROM health_events")),
  /SECRET_TOKEN|owner|Buffalo/,
);
db.close();
console.log(
  "PASS lease recovery, idempotency, quota, retries, explicit clearing and delete-during-research",
);

const dir = mkdtempSync(tmpdir() + "/covert-intelligence-");
console.log("Intel screenshots", dir);
const url = "http://127.0.0.1:4197/",
  file = dir + "/queue.sqlite";
const spawnServer = () =>
  spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "4197",
      DB_FILE: file,
      ORIGIN: "",
      COVERT_RESEARCH_DELAY: "4600",
      COVERT_MODEL: "",
    },
    stdio: "inherit",
  });
let server = spawnServer(),
  browser,
  inspect;
const email = "synthetic@example.test",
  password = "aaaaaa";
async function waitUntil(predicate, ms = 18000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await predicate()) return;
    await wait(120);
  }
  throw Error("Timed out waiting for job state");
}
const act = (p, k) =>
  p
    .locator('[data-act="' + k + '"]')
    .first()
    .click();
const login = async (p, create = false) => {
  await p.goto(url);
  if (create) await act(p, "register");
  await p.fill('[name="email"]', email);
  await p.fill('[name="password"]', password);
  await p.locator("button[type=submit]").click();
  await p.locator("nav").waitFor();
};
let p;
try {
  await waitForServer(server, url);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const phone = async () =>
    browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
  p = await phone();
  const screen = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(350);
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog[open]")].every(
            (d) => d.scrollWidth <= d.clientWidth + 1,
          ),
      ),
    );
    await p.screenshot({ path: dir + "/" + name + ".png" });
  };
  const audit = async () => {
    if (!(await p.evaluate(() => !!window.axe)))
      await p.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa"],
        })
      ).violations.map((v) => [
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]),
    );
    assert.deepEqual(issues, []);
  };
  await login(p, true);
  await act(p, "Add bottle");
  await p.fill("#editor [name=name]", "Redbreast 12");
  assert.equal(await p.inputValue("#editor [name=brand]"), "");
  await screen("01-name");
  await p.click("#editor button[type=submit]");
  await p.waitForSelector("article");
  await act(p, "Settings");
  await act(p, "logout");
  await p.waitForSelector("#login");
  await p.close();
  inspect = new DatabaseSync(file, { readOnly: true });
  // The worker briefly holds an exclusive lock while committing enrichment.
  inspect.exec("PRAGMA busy_timeout=5000");
  const job = () =>
    inspect.prepare("SELECT status FROM research_jobs").get()?.status;
  assert.equal(inspect.prepare("SELECT count(*) n FROM sessions").get().n, 0);
  assert.equal(job(), "queued");
  const exit = once(server, "exit");
  server.kill();
  await exit;
  server = spawnServer();
  await waitForServer(server, url);
  await waitUntil(() => job() === "ready");
  assert.equal(inspect.prepare("SELECT count(*) n FROM sessions").get().n, 0);
  const saved = JSON.parse(
    inspect.prepare("SELECT data FROM vault").get().data,
  )[0];
  assert.equal(saved.distillery, "Midleton Distillery");
  assert.equal(saved.proof, "80");
  assert.equal(saved.age, "12");
  assert(!saved.size && !saved.value && !saved.barcode);
  p = await phone();
  p.setDefaultTimeout(9000);
  await login(p);
  await screen("02-complete");
  await act(p, "view:0");
  await p.getByText("Midleton Distillery", { exact: true }).waitFor();
  await act(p, "inspect:0");
  await p.getByText(/High confidence/).waitFor();
  await screen("03-evidence");
  await audit();
  await act(p, "close");
  console.log(
    "PASS name-only, sign out, browser closed, server restart, session-free enrichment and sourced return",
  );
  const another = await browser.newPage({ serviceWorkers: "block" });
  await login(another);
  await act(p, "Add bottle");
  await p.fill("#editor [name=name]", "Four Roses");
  await p.click("#editor button[type=submit]");
  await p.waitForSelector("article:nth-child(2)");
  await waitUntil(
    () =>
      inspect
        .prepare("SELECT count(*) n FROM research_jobs WHERE status='review'")
        .get().n === 1,
  );
  await act(p, "research");
  await screen("04-research");
  await audit();
  await act(p, "inspect:1");
  await screen("05-review");
  await p.locator('[data-act^="choose:1:"]').first().click();
  await another.reload();
  await another.locator("article:nth-child(2)").waitFor();
  await act(another, "view:1");
  await another
    .locator("dd")
    .filter({ hasText: "Four Roses" })
    .first()
    .waitFor();
  await act(p, "ask");
  await screen("06-ask");
  await audit();
  assert.equal(await p.getByRole("button", {name: "Suggest a tasting flight"}).count(), 0);
  await act(p, "prompt:1");
  await p.locator(".ci-reply").waitFor();
  await screen("07-comparison");
  await act(p, "close");
  await p.setViewportSize({ width: 320, height: 740 });
  await screen("08-small");
  await act(p, "ask");
  await p.fill(
    "#askForm input[name=question]",
    "What is the proof of Redbreast 12?",
  );
  await p.click("#askForm button[type=submit]");
  await p.getByText(/80 proof/).waitFor();
  await screen("09-question");
  await act(another, "close");
  await act(another, "research");
  await another.screenshot({ path: dir + "/10-desktop.png" });
  const alien = await browser.newContext();
  const post = (path, data) =>
    alien.request.post(url + path, { headers: { "x-vault": "2" }, data });
  assert.equal((await post("intelligence", {})).status(), 401);
  await post("register", { email: "alien@example.test", password });
  for (const path of ["intelligence", "concierge", "research"])
    assert.equal(
      (
        await post(path, {
          owner: email,
          id: saved.id,
          question: "What do I own?",
        })
      ).status(),
      403,
    );
  assert.equal((await post("intelligence", { id: saved.id })).status(), 404);
  console.log(
    "PASS ambiguity confirmation, desktop sync, mobile concierge, accessibility, account and anonymous isolation",
  );
} catch (e) {
  if (p && !p.isClosed()) console.log((await p.innerText("body")).slice(-450));
  throw e;
} finally {
  inspect?.close();
  await browser?.close();
  server.kill();
}
