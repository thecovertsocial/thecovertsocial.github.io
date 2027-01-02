import { priceWatch } from "./price-watch.js";
// Durable one-row-per-bottle queue. A worker holds no write transaction
// during outbound calls. Final writes compare both the claim and the record.
import { randomUUID } from "node:crypto";
import { validCode } from "../catalog.js";
import { validInventory } from "../validation.js";
import {
  research,
  fill,
  signature,
  fields,
  verifyCatalog,
  photoValid,
  publicResearch,
} from "./research.js";

export function intelligence(
  { one, all, run, transaction, db },
  {
    now = Date.now,
    provider = publicResearch,
    priceProvider,
    delay = 1600,
    budget = 30,
  } = {},
) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS research_jobs(
  owner TEXT NOT NULL,id TEXT NOT NULL,fingerprint TEXT NOT NULL,
  status TEXT NOT NULL,due INTEGER NOT NULL,attempt INTEGER NOT NULL DEFAULT 0,
  ticket TEXT,info TEXT,cleared TEXT NOT NULL DEFAULT '[]',online INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS research_evidence(
 owner TEXT NOT NULL,id TEXT NOT NULL,field TEXT NOT NULL,record TEXT NOT NULL,
 PRIMARY KEY(owner,id,field));
 CREATE INDEX IF NOT EXISTS research_due ON research_jobs(status,due);
 CREATE TABLE IF NOT EXISTS research_limits(owner TEXT,day TEXT,kind TEXT,n INTEGER,PRIMARY KEY(owner,day,kind));
 CREATE TABLE IF NOT EXISTS health_events(day TEXT,kind TEXT,n INTEGER,PRIMARY KEY(day,kind));`);
  const day = () => new Date(now()).toISOString().slice(0, 10);
  const quota = (owner, kind, max) =>
    max > 0 &&
    !!run(
      `INSERT INTO research_limits VALUES(?,?,?,1)
 ON CONFLICT(owner,day,kind) DO UPDATE SET n=n+1 WHERE n<?`,
      owner,
      day(),
      kind,
      max,
    ).changes;
  const incident = (kind) =>
    run(
      "INSERT INTO health_events VALUES(?,?,1) ON CONFLICT(day,kind) DO UPDATE SET n=n+1",
      day(),
      kind,
    );
  const getJob = (owner, id) =>
    one("SELECT * FROM research_jobs WHERE owner=? AND id=?", owner, id);
  const vault = (owner) =>
    JSON.parse(one("SELECT data FROM vault WHERE owner=?", owner).data);
  const request = (owner, row, online = false, cleared = []) =>
    run(
      "INSERT OR REPLACE INTO research_jobs(owner,id,fingerprint,status,due,online,cleared) VALUES(?,?,?,'queued',?,?,?)",
      owner,
      row.id,
      signature(row),
      now() + delay,
      +online,
      JSON.stringify(cleared),
    );
  const watches = priceWatch({
    db,
    one,
    all,
    run,
    transaction,
    vault,
    now,
    quota,
    incident,
    budget,
    provider: priceProvider,
  });
  function reconcile(owner, rows, previous = []) {
    watches.reconcile(owner, rows);
    const jobs = new Map(
      all(
        "SELECT id,fingerprint,cleared FROM research_jobs WHERE owner=?",
        owner,
      ).map((r) => [r.id, r]),
    );
    const old = new Map(previous.map((r) => [r.id, r]));
    for (const row of rows) {
      const job = jobs.get(row.id);
      jobs.delete(row.id);
      const before = old.get(row.id);
      if (before) {
        for (const field of [...fields, "photo"]) {
          if (before[field] !== row[field])
            run(
              "DELETE FROM research_evidence WHERE owner=? AND id=? AND field=?",
              owner,
              row.id,
              field,
            );
        }
      }
      if (
        job?.fingerprint === signature(row) &&
        (!before || before.source === row.source)
      )
        continue;
      const cleared = new Set(JSON.parse(job?.cleared || "[]"));
      for (const key of [...fields, "source"]) {
        if (row[key] != null && row[key] !== "") cleared.delete(key);
        else if (before?.[key] != null && before[key] !== "") cleared.add(key);
      }
      request(owner, row, false, [...cleared]);
    }
    for (const id of jobs.keys()) {
      run("DELETE FROM research_jobs WHERE owner=? AND id=?", owner, id);
      run("DELETE FROM research_evidence WHERE owner=? AND id=?", owner, id);
    }
  }
  const summary = (owner) =>
    Object.fromEntries(
      all(
        "SELECT status,count(*) AS n FROM research_jobs WHERE owner=? GROUP BY status",
        owner,
      ).map((x) => [x.status, x.n]),
    );
  function cleanInfo(job) {
    const info = JSON.parse(job.info || "{}");
    return { ...info, id: job.id, status: job.status, attempt: job.attempt };
  }
  function report(owner, id) {
    if (id) {
      const j = getJob(owner, id);
      if (!j) return null;
      const bySource = new Map();
      for (const { field, record } of all(
        "SELECT field,record FROM research_evidence WHERE owner=? AND id=?",
        owner,
        id,
      )) {
        if (!bySource.has(record))
          bySource.set(record, { ...JSON.parse(record), fields: [] });
        bySource.get(record).fields.push(field);
      }
      return {
        ...cleanInfo(j),
        watch: watches.report(owner, id),
        evidence: [...bySource.values()],
      };
    }
    return {
      summary: summary(owner),
      jobs: all(
        "SELECT id,status FROM research_jobs WHERE owner=? ORDER BY CASE status WHEN 'review' THEN 0 WHEN 'ready' THEN 1 ELSE 2 END,due DESC LIMIT 80",
        owner,
      ),
    };
  }
  function store(job, rows, row, info) {
    const { owner, id } = job;
    if (job.fingerprint !== signature(row)) return;
    const updated = fill(row, info, JSON.parse(job.cleared));
    const next = updated.row;
    const selected = info.candidates.find((c) => c.id === info.selected);
    if (selected?.id === "off" && info.photo && !row.photo) {
      next.photo = info.photo;
      next.photoCredit = selected.fields.attribution;
      updated.applied.push("photo");
    }
    if (info.selected) delete info.photo;
    info.applied = updated.applied;
    if (updated.applied.length) {
      const record = JSON.stringify({
        source: selected.source,
        label: selected.label,
        secondary: selected.secondary,
        date: selected.date,
        checked: info.checked,
        confidence: info.confirmed ? "Owner confirmed" : selected.confidence,
      });
      for (const field of updated.applied)
        run(
          "INSERT OR REPLACE INTO research_evidence VALUES(?,?,?,?)",
          owner,
          id,
          field,
          record,
        );
      const payload = rows.map((r) => (r.id === id ? next : r));
      const data = JSON.stringify(payload);
      if (!validInventory(payload) || Buffer.byteLength(data) > 31000000)
        throw Error("Inventory invalid or full");
      run("UPDATE vault SET rev=rev+1,data=? WHERE owner=?", data, owner);
    }
    run(
      "UPDATE research_jobs SET status=?,fingerprint=?,info=?,ticket=NULL,due=? WHERE owner=? AND id=?",
      info.status,
      signature(next),
      JSON.stringify(info),
      now(),
      owner,
      id,
    );
  }
  function action(owner, id, kind, choice, rev) {
    return transaction(() => {
      if (one("SELECT rev FROM vault WHERE owner=?", owner).rev !== rev)
        return { error: 409 };
      const job = getJob(owner, id),
        rows = vault(owner),
        row = rows.find((r) => r.id === id);
      if (!row || !job || signature(row) !== job.fingerprint)
        return { error: 409 };
      if (kind === "watch" || kind === "unwatch")
        return watches.set(owner, row, kind === "watch");
      if (kind === "retry" || kind === "online") {
        if (kind === "online" && !validCode(row.barcode)) return { error: 400 };
        if (!["queued", "running", "retry"].includes(job.status))
          request(owner, row, kind === "online", JSON.parse(job.cleared));
        return { ok: true };
      }
      if (kind === "dismiss") {
        run(
          "UPDATE research_jobs SET ticket=NULL,status='dismissed',info=NULL WHERE owner=? AND id=?",
          owner,
          id,
        );
        return { ok: true };
      }
      if (kind !== "choose" || job.status !== "review") return { error: 409 };
      const info = JSON.parse(job.info);
      if (!info.candidates.some((c) => c.id === choice)) return { error: 400 };
      store(job, rows, row, {
        ...info,
        confirmed: true,
        status: "ready",
        selected: choice,
      });
      return { ok: true };
    });
  }
  let working = false,
    nextCall = 0;
  async function tick() {
    if (working) return;
    working = true;
    let job;
    try {
      job = transaction(() => {
        const next = one(
          "SELECT * FROM research_jobs WHERE status IN ('queued','retry','running') AND due<=? AND (online=0 OR ?<=?) ORDER BY due,rowid LIMIT 1",
          now(),
          nextCall,
          now(),
        );
        if (!next) return;
        const ticket = randomUUID();
        run(
          "UPDATE research_jobs SET status='running',attempt=attempt+1,due=?,ticket=? WHERE owner=? AND id=?",
          now() + 60000,
          ticket,
          next.owner,
          next.id,
        );
        return { ...next, ticket, attempt: next.attempt + 1 };
      });
      if (!job) return;
      const { owner, id, ticket } = job;
      const row = vault(owner).find((r) => r.id === id);
      if (!row || signature(row) !== job.fingerprint) {
        transaction(() => reconcile(owner, vault(owner)));
        return;
      }
      const info = research(row);
      if (job.online && validCode(row.barcode)) {
        if (!quota(owner, "public", budget)) {
          info.online = "quota";
        } else {
          nextCall = now() + 2500;
          const result = await provider(row.barcode);
          info.online = result.partial ? "partial" : "checked";
          info.sources = [
            result.catalogState && "Catalog · " + result.catalogState,
            result.priceState && "USD retail · " + result.priceState,
            result.imageState && "Photo · " + result.imageState,
          ].filter(Boolean);
          const p = result.product;
          if (
            p &&
            (!row.size || !p.size || Number(row.size) === Number(p.size))
          ) {
            const { name, source, barcode, photo, ...facts } = p;
            info.candidates.unshift({
              id: "off",
              label: name || p.brand,
              fields: {
                ...facts,
                attribution:
                  source +
                  " · photo © Open Food Facts contributors · CC BY-SA 3.0",
              },
              source: "https://world.openfoodfacts.org/product/" + barcode,
              confidence: "Review",
              conflicts: fields.filter(
                (k) =>
                  facts[k] && row[k] && String(facts[k]) !== String(row[k]),
              ),
            });
            info.status = "review";
            delete info.selected;
            if (!row.photo) info.photo = result.photo;
          } else if (p) info.online = "conflict";
          if (
            info.online !== "conflict" &&
            (!row.size || (p?.size && Number(row.size) === Number(p.size)))
          )
            info.observations.push(...result.observations);
          else if (result.observations.length)
            info.sources.push(
              "Price hidden until the bottle size is verified.",
            );
        }
      }
      transaction(() => {
        const current = getJob(owner, id);
        if (!current || current.ticket !== ticket) return;
        const rows = vault(owner),
          latest = rows.find((r) => r.id === id);
        if (latest) store(job, rows, latest, info);
      });
    } catch {
      incident(job?.online ? "provider" : "worker");
      if (job)
        run(
          "UPDATE research_jobs SET status=?,due=?,ticket=NULL WHERE owner=? AND id=? AND ticket=?",
          job.attempt >= 3 ? "failed" : "retry",
          now() + 5000 * 2 ** (job.attempt - 1),
          job.owner,
          job.id,
          job.ticket,
        );
    } finally {
      working = false;
    }
  }
  // Aggregates are independent of the vault data. No prompts, images, names,
  // stack traces, tokens or account identifiers are recorded in telemetry.
  function maintain() {
    try {
      verifyCatalog();
    } catch {
      incident("catalog");
    }
    if (one("PRAGMA quick_check").quick_check !== "ok") incident("database");
    const cutoff = new Date(now() - 7 * 86400000).toISOString().slice(0, 10);
    run("DELETE FROM health_events WHERE day<?", cutoff);
    run("DELETE FROM research_limits WHERE day<?", cutoff);
    for (const { owner } of all("SELECT owner FROM vault")) {
      try {
        const rows = vault(owner);
        if (!validInventory(rows)) {
          incident("validation");
          continue;
        }
        if (rows.some((x) => x.photo && !photoValid(x.photo)))
          incident("image");
        transaction(() => reconcile(owner, vault(owner)));
      } catch {
        incident("maintenance");
      }
    }
  }
  function start() {
    maintain();
    const check = setInterval(() => {
      try {
        maintain();
      } catch {
        incident("maintenance");
      }
    }, 6 * 3600000);
    check.unref();
    const timer = setInterval(() => void tick(), 350);
    timer.unref();
    setInterval(() => void watches.tick(), 30000).unref();
  }
  return {
    start,
    quota,
    incident,
    summary,
    report,
    action,
    tick,
    priceTick: watches.tick,
    maintain,
    reconcile,
  };
}
