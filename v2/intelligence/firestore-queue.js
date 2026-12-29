// Sidecar queue for the Standard Firestore adapter. Only the owner can apply
// results. The separate research principal never gets a bottle document.
import {
  doc,
  collection,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
} from "firebase/firestore/lite";
import { fill, fields } from "./fill.js";
import { validInventory } from "../validation.js";

const same = (a, b) =>
  String(a ?? "")
    .trim()
    .toLowerCase() ===
  String(b ?? "")
    .trim()
    .toLowerCase();
const blank = (v) => !String(v ?? "").trim();
const jobRef = (db, uid, id) => doc(db, "users", uid, "research", id);
const tracked = [...fields, "source"];
const fail = () => {
  throw Object.assign(
    Error("Reload the current record before reviewing research."),
    { status: 409 },
  );
};
const current = (job, row) =>
  job &&
  row &&
  !row.deleted &&
  job.name === row.name &&
  job.barcode === (row.barcode || "");
function queued(row, prior, before) {
  const blocked = new Set(prior?.blocked || []);
  for (const f of tracked) {
    if (!blank(row[f])) blocked.delete(f);
    else if (!blank(before?.[f])) blocked.add(f);
  }
  return {
    token: crypto.randomUUID(),
    name: row.name,
    barcode: row.barcode || "",
    blocked: [...blocked],
    phase: "queued",
    attempt: 0,
    due: 0,
    result: "",
  };
}
export async function queueChanges(db, tx, uid, ids, before, after) {
  const work = ids.filter((id) => {
    const old = before.get(id),
      row = after.get(id);
    return (
      !row ||
      (row.name.length <= 180 &&
        (row.barcode || "").length <= 32 &&
        (!old ||
          old.name !== row.name ||
          old.barcode !== row.barcode ||
          tracked.some((k) => !same(old[k], row[k]))))
    );
  });
  const refs = work.map((id) => jobRef(db, uid, id));
  const previous = await Promise.all(refs.map((ref) => tx.get(ref)));
  refs.forEach((ref, i) => {
    const row = after.get(ref.id),
      prior = previous[i].data();
    if (!row) {
      if (prior) tx.delete(ref);
      return;
    }
    tx.set(ref, queued(row, prior, before.get(ref.id)));
  });
}
function publicSource(value) {
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}
const validDate = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  new Date(v).toISOString().slice(0, 10) === v &&
  v <= new Date().toISOString().slice(0, 10);
export function describe(job, row) {
  const empty = {
    id: row.id,
    status: "manual",
    candidates: [],
    observations: [],
  };
  if (!current(job, row)) return { ...empty, token: job?.token };
  if (["queued", "failed", "dismissed"].includes(job.phase))
    return { ...empty, status: job.phase, token: job.token };
  try {
    const info = JSON.parse(job.result);
    if (
      !["ready", "manual", "review"].includes(info.status) ||
      (job.phase !== "applied" && info.status !== job.phase) ||
      !Array.isArray(info.candidates) ||
      new Set(info.candidates.map((c) => c.id)).size !==
        info.candidates.length ||
      info.candidates.length > 5
    )
      throw Error();
    for (const c of info.candidates) {
      if (
        !/^\d{1,6}$/.test(c.id) ||
        typeof c.source !== "string" ||
        !/^https:\/\//i.test(c.source) ||
        !publicSource(c.source) ||
        !validDate(c.date) ||
        typeof c.label !== "string" ||
        !c.label.trim() ||
        (c.fields?.proof &&
          c.fields.abv &&
          Math.abs(+c.fields.proof - 2 * c.fields.abv) > 0.11) ||
        (c.fields?.abv && !(+c.fields.abv > 0 && +c.fields.abv <= 100)) ||
        (c.fields?.proof && !(+c.fields.proof > 0 && +c.fields.proof <= 200)) ||
        !Array.isArray(c.conflicts) ||
        !c.fields ||
        Object.keys(c.fields).some(
          (k) => !fields.includes(k) || typeof c.fields[k] !== "string",
        )
      )
        throw Error();
      for (const k of fields)
        if (
          !blank(c.fields[k]) &&
          !blank(row[k]) &&
          !same(row[k], c.fields[k]) &&
          !c.conflicts.includes(k)
        )
          c.conflicts.push(k);
    }
    if (
      info.photo ||
      info.evidence ||
      info.sources ||
      (info.confirmed && job.phase !== "applied") ||
      !Array.isArray(info.observations) ||
      info.observations.some(
        (o) =>
          o.kind !== "Historical shelf price" ||
          o.currency !== "USD" ||
          !Number.isFinite(o.amount) ||
          o.amount <= 0 ||
          !validDate(o.date) ||
          typeof o.source !== "string",
      )
    )
      throw Error();
    if (
      info.related &&
      (!Array.isArray(info.related) ||
        info.related.length > 3 ||
        info.related.some((n) => typeof n !== "string"))
    )
      throw Error();
    if (
      info.listing &&
      (typeof info.listing.name !== "string" ||
        !Array.isArray(info.listing.entries) ||
        info.listing.entries.some(
          (e) =>
            !e ||
            !Number.isFinite(e.amount) ||
            e.amount <= 0 ||
            !validDate(e.date) ||
            !publicSource(e.url) ||
            ![
              "Official MSRP",
              "Press-reported MSRP",
              "VA retail listing",
              "NC retail listing",
            ].includes(e.kind),
        ))
    )
      throw Error();
    for (const c of info.candidates) {
      if (row.year && !String(c.fields.edition || "").includes(row.year))
        c.conflicts.push("year");
    }
    const selected = info.candidates.find((c) => c.id === info.selected);
    if (
      job.phase !== "applied" &&
      info.status === "ready" &&
      (!selected?.strong || !["High", "Medium"].includes(selected.confidence))
    )
      throw Error();
    if (job.phase !== "applied" && selected?.conflicts.length) {
      info.status = "review";
      delete info.selected;
    }
    return { ...info, id: row.id, token: job.token };
  } catch {
    return { ...empty, token: job.token, status: "failed" };
  }
}
export async function resolveJob(db, uid, id, token, kind, choice) {
  return runTransaction(db, async (tx) => {
    const ref = jobRef(db, uid, id),
      bottle = doc(db, "users", uid, "bottles", id);
    const [j, b] = await Promise.all([tx.get(ref), tx.get(bottle)]);
    const job = j.data(),
      row = b.data()?.record;
    if (!row || row.deleted || row.id !== id || job?.token !== token) fail();
    if (kind === "retry") {
      tx.set(ref, queued(row, job));
      return;
    }
    if (!current(job, row)) fail();
    if (kind === "dismiss") {
      tx.update(ref, { phase: "dismissed", result: "" });
      return;
    }
    const report = describe(job, row);
    if (
      kind === "choose" &&
      job.phase !== "applied" &&
      report.status === "review" &&
      report.candidates.some((c) => c.id === choice)
    ) {
      report.status = "ready";
      report.confirmed = true;
      report.selected = choice;
    } else if (
      kind !== "apply" ||
      job.phase !== "ready" ||
      report.status !== "ready"
    )
      fail();
    const { row: updated, applied } = fill(row, report, job.blocked);
    if (
      !validInventory([updated]) ||
      new TextEncoder().encode(JSON.stringify(updated)).length > 850000
    )
      throw Error("Cannot safely enrich this record");
    if (applied.length) tx.update(bottle, { record: updated });
    tx.update(ref, {
      phase: "applied",
      result: JSON.stringify({ ...report, applied }),
    });
    return updated;
  });
}
export async function collectResults(db, uid, rows) {
  const list = await getDocs(
    query(
      collection(db, "users", uid, "research"),
      where("phase", "in", ["queued", "ready", "review", "failed"]),
    ),
  );
  const index = new Map(rows.map((r, i) => [r.id, i]));
  const summary = {};
  let remaining = 4;
  for (const snapshot of list.docs) {
    const i = index.get(snapshot.id),
      job = snapshot.data();
    if (i === undefined || !current(job, rows[i])) continue;
    const info = describe(job, rows[i]);
    let status = info.status;
    if (job.phase === "ready" && status === "ready") {
      if (remaining-- > 0) {
        try {
          rows[i] = await resolveJob(db, uid, snapshot.id, job.token, "apply");
        } catch {
          status = "failed";
        }
      } else status = "queued";
    }
    summary[status] = (summary[status] || 0) + 1;
  }
  return summary;
}
// A manager or bulk import can delete without reading any owner research.
// Recheck both documents before pruning stale results from the owner inbox.
async function prune(db, uid, snap) {
  await runTransaction(db, async (tx) => {
    const [record, job] = await Promise.all([
      tx.get(doc(db, "users", uid, "bottles", snap.id)),
      tx.get(snap.ref),
    ]);
    if (
      job.exists() &&
      job.data().token === snap.data().token &&
      !current(job.data(), record.data()?.record)
    )
      tx.delete(snap.ref);
  });
}
export async function reportJobs(db, uid, rows, id) {
  if (id) {
    const row = rows.find((x) => x.id === id);
    if (!row) fail();
    return describe((await getDoc(jobRef(db, uid, id))).data(), row);
  }
  const all = await getDocs(collection(db, "users", uid, "research"));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const summary = {},
    jobs = [];
  let cleanup = 10;
  for (const snap of all.docs) {
    const row = byId.get(snap.id);
    if (!current(snap.data(), row)) {
      if (cleanup-- > 0) await prune(db, uid, snap).catch(() => {});
      continue;
    }
    const { status } = describe(snap.data(), row);
    summary[status] = (summary[status] || 0) + 1;
    jobs.push({ id: row.id, status });
  }
  jobs.sort(
    (a, b) => Number(b.status === "review") - Number(a.status === "review"),
  );
  return { jobs: jobs.slice(0, 80), summary };
}
