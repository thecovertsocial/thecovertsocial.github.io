// Optional standalone Node backend only. Price jobs never hold credentials,
// images or user notes. Results are separate from the owner's valuation.
import { randomUUID } from "node:crypto";
import { checkedSKU, openPriceCards } from "./market.js";
import { signature, retailResearch } from "./research.js";
const day = 86400000;
export function priceWatch({
  db,
  run,
  all,
  one,
  transaction,
  vault,
  now,
  quota,
  incident,
  budget,
  provider = retailResearch,
}) {
  db.exec(`CREATE TABLE IF NOT EXISTS price_watches(
  owner TEXT NOT NULL,id TEXT NOT NULL,fingerprint TEXT NOT NULL,
  due INTEGER NOT NULL,ticket TEXT,failures INTEGER NOT NULL DEFAULT 0,
  checked INTEGER,observations TEXT,PRIMARY KEY(owner,id));
  CREATE INDEX IF NOT EXISTS price_due ON price_watches(due);`);
  const stop = (owner, id) =>
    run("DELETE FROM price_watches WHERE owner=? AND id=?", owner, id);
  const compatible = (row, job) =>
    row &&
    !row.deleted &&
    checkedSKU(row) &&
    signature(row) === job.fingerprint;
  function reconcile(owner, rows) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const job of all(
      "SELECT id,fingerprint FROM price_watches WHERE owner=?",
      owner,
    ))
      if (!compatible(byId.get(job.id), job)) stop(owner, job.id);
  }
  function set(owner, row, enable) {
    if (!enable) {
      stop(owner, row.id);
      return { ok: true };
    }
    if (!checkedSKU(row) || row.deleted) return { error: 400 };
    run(
      "INSERT OR IGNORE INTO price_watches(owner,id,fingerprint,due) VALUES (?,?,?,?)",
      owner,
      row.id,
      signature(row),
      now(),
    );
    return { ok: true };
  }
  function report(owner, id) {
    const job = one(
      "SELECT * FROM price_watches WHERE owner=? AND id=?",
      owner,
      id,
    );
    if (!job) return;
    if (
      !compatible(
        vault(owner).find((r) => r.id === id),
        job,
      )
    )
      return;
    return {
      checked: job.checked,
      due: job.due,
      failed: job.failures > 0,
      observations: JSON.parse(job.observations || "[]"),
    };
  }
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    let job;
    try {
      job = transaction(() => {
        const item = one(
          "SELECT * FROM price_watches WHERE due<=? ORDER BY due,rowid LIMIT 1",
          now(),
        );
        if (!item) return;
        const { owner, id } = item;
        const row = vault(owner).find((r) => r.id === id);
        if (!compatible(row, item)) {
          stop(owner, id);
          return;
        }
        if (!quota(owner, "public", budget)) {
          run(
            "UPDATE price_watches SET due=? WHERE owner=? AND id=?",
            now() + 3600000,
            owner,
            id,
          );
          return;
        }
        const ticket = randomUUID();
        run(
          "UPDATE price_watches SET ticket=?,due=? WHERE owner=? AND id=?",
          ticket,
          now() + 90000,
          owner,
          id,
        );
        return { ...item, ticket, row };
      });
      if (!job) return;
      const { owner, id, ticket, row } = job;
      const records = await provider(row.barcode);
      if (!Array.isArray(records)) throw Error("Unexpected response");
      const cards = openPriceCards(row, records)
        .slice(0, 4)
        .map(({ source, amount, date, kind, currency, url }) => ({
          source,
          amount,
          date,
          kind,
          currency,
          url,
        }));
      transaction(() => {
        // Revocation or editing while a request was in flight discards the result.
        if (
          !compatible(
            vault(owner).find((r) => r.id === id),
            job,
          )
        )
          return;
        run(
          "UPDATE price_watches SET ticket=NULL,checked=?,due=?,failures=0,observations=? WHERE owner=? AND id=? AND ticket=?",
          now(),
          now() + day,
          JSON.stringify(cards),
          owner,
          id,
          ticket,
        );
      });
    } catch {
      incident("provider");
      if (job) {
        const delay = [60000, 300000, 3600000][job.failures] || day;
        run(
          "UPDATE price_watches SET failures=failures+1,due=?,ticket=NULL WHERE owner=? AND id=? AND ticket=?",
          now() + delay,
          job.owner,
          job.id,
          job.ticket,
        );
      }
    } finally {
      busy = false;
    }
  }
  return { set, reconcile, report, tick };
}
