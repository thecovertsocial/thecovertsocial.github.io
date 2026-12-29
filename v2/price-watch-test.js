import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { intelligence } from "./intelligence/engine.js";
import { retailResearch } from "./intelligence/research.js";
import { reference } from "./reference.js";
const file = mkdtempSync(tmpdir() + "/covert-watch-") + "/isolated.sqlite";
let db,
  clock = Date.now(),
  calls = 0;
const row = { ...reference[0], id: "test", value: 78, notes: "private note" };
const now = () => clock;
const one = (q, ...v) => db.prepare(q).get(...v);
const all = (q, ...v) => db.prepare(q).all(...v);
const run = (q, ...v) => db.prepare(q).run(...v);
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
function instance(priceProvider) {
  return intelligence(
    { db, one, all, run, transaction },
    { now, priceProvider, budget: 4 },
  );
}
const provider = async (code) => {
  calls++;
  assert.equal(code, row.barcode);
  return retailResearch(code, async (url) => {
    assert.equal(new URL(url).hostname, "prices.openfoodfacts.org");
    assert(!url.includes("private"));
    return {
      bytes: Buffer.from(
        JSON.stringify({
          items: [
            {
              type: "PRODUCT",
              product_code: code,
              price_per: "UNIT",
              price_is_discounted: false,
              id: 5,
              currency: "USD",
              price: 23,
              date: "2026-01-05",
              proof: { type: "PRICE_TAG" },
            },
          ],
        }),
      ),
    };
  });
};
db = new DatabaseSync(file);
db.exec("CREATE TABLE vault(owner TEXT PRIMARY KEY,rev INTEGER,data TEXT)");
run("INSERT INTO vault VALUES (?,0,?)", "a", JSON.stringify([row]));
run("INSERT INTO vault VALUES (?,0,?)", "b", JSON.stringify([]));
let service = instance(provider);
service.reconcile("a", [row]);
const action = (k) => service.action("a", "test", k, null, 0);
await service.priceTick();
assert.equal(calls, 0);
assert(service.action("b", "test", "watch", null, 0).error);
assert(action("watch").ok);
assert(action("watch").ok);
db.close();
db = new DatabaseSync(file);
service = instance(provider);
await Promise.all([service.priceTick(), instance(provider).priceTick()]);
assert.equal(calls, 1);
const report = () => service.report("a", "test")?.watch;
assert.equal(report().observations[0].amount, 23);
assert(!service.report("b", "test"));
clock += 86399000;
await service.priceTick();
assert.equal(calls, 1);
clock += 1000;
service = instance(async () => {
  throw Error("failure");
});
await service.priceTick();
assert(report().failed && report().observations.length === 1);
clock += 60001;
service = instance(provider);
await service.priceTick();
assert.equal(calls, 2);
clock += 86400000;
let done;
service = instance(() => new Promise((resolve) => (done = resolve)));
const inFlight = service.priceTick();
assert(action("unwatch").ok);
done([]);
await inFlight;
assert(!report());
assert.equal(one("SELECT count(*) AS total FROM price_watches").total, 0);
assert(action("watch").ok);
service.reconcile("a", [{ ...row, size: "700" }], [row]);
assert(!report());
assert.equal(one("SELECT count(*) AS total FROM price_watches").total, 0);
service.reconcile("a", [row], [{ ...row, size: "700" }]);
assert(action("watch").ok);
service.reconcile("a", [], [row]);
assert(!report());
assert.equal(one("SELECT count(*) AS total FROM price_watches").total, 0);
assert.equal(
  one("SELECT data FROM vault WHERE owner='a'").data,
  JSON.stringify([row]),
);
db.close();
console.log(
  "PASS signed-out price schedule, opt-in, persisted restart, competing claims, backoff, revocation, identity and private-value protection",
);
