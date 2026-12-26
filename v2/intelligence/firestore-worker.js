// No preview server dependency. This client uses Firebase Auth and is subject
// to Firestore Rules, including a per-owner grant provisioned separately.
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  getFirestore,
  connectFirestoreEmulator,
  getDocs,
  getDoc,
  query,
  where,
  limit,
  runTransaction,
} from "firebase/firestore/lite";
import { readFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { research, verifyCatalog } from "./research.js";

export async function processBatch(
  db,
  uid,
  { now = Date.now, lookup = research } = {},
) {
  const jobs = await getDocs(
    query(
      collection(db, "users", uid, "research"),
      where("phase", "==", "queued"),
      limit(10),
    ),
  );
  let completed = 0;
  for (const item of jobs.docs) {
    const job = item.data();
    if (job.due > now()) continue;
    let patch;
    try {
      // Providers only receive public label fields. An async provider must
      // settle before serialization. Rejections follow the same bounded retry
      // path as a local catalog failure and never enter the saved result.
      const report = await lookup({ name: job.name, barcode: job.barcode });
      if (
        !["ready", "review", "manual"].includes(report?.status) ||
        !Array.isArray(report.candidates) ||
        report.candidates.length > 5
      )
        throw Error("Invalid catalog reply");
      const result = JSON.stringify(report);
      if (result.length > 30000) throw Error("Oversized candidate");
      patch = { phase: report.status, result, attempt: job.attempt + 1 };
    } catch {
      patch = {
        phase: job.attempt >= 2 ? "failed" : "queued",
        attempt: job.attempt + 1,
        due: now() + 30000 * 2 ** job.attempt,
      };
    }
    let applied;
    try {
      applied = await runTransaction(db, async (tx) => {
        const latest = (await tx.get(item.ref)).data();
        if (
          !latest ||
          latest.phase !== "queued" ||
          latest.token !== job.token ||
          latest.attempt !== job.attempt ||
          latest.name !== job.name ||
          latest.barcode !== job.barcode
        )
          return false;
        tx.update(item.ref, patch);
        return true;
      });
    } catch (error) {
      // A second writer can lose the attempt-number precondition at the
      // rules check, before Firestore returns a retryable transaction abort.
      // Require an authorized re-read and positive proof of advancement.
      // Denied reads, unchanged attempts and revoked grants still fail closed.
      if (error.code !== "permission-denied") throw error;
      const saved = (await getDoc(item.ref)).data();
      if (
        !saved ||
        saved.token !== job.token ||
        saved.name !== job.name ||
        saved.barcode !== job.barcode ||
        !(saved.attempt > job.attempt)
      )
        throw error;
      continue;
    }
    if (applied) completed++;
  }
  return completed;
}

export function configuration(env) {
  const demo = env.RESEARCH_TARGET === "emulator";
  if (
    !demo &&
    (env.RESEARCH_TARGET !== "development" ||
      !/^covert-dev-[a-z0-9-]{4,18}$/.test(env.RESEARCH_PROJECT || "") ||
      !env.RESEARCH_API_KEY)
  )
    throw Error("An isolated development project is required");
  const projectId = demo ? "demo-covert-social" : env.RESEARCH_PROJECT;
  const owner = env.RESEARCH_OWNER;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(owner || ""))
    throw Error("Missing owner scope");
  return {
    demo,
    owner,
    config: { apiKey: demo ? "demo-only" : env.RESEARCH_API_KEY, projectId },
  };
}
export async function startWorker(env, { once = false, signal } = {}) {
  const { config, owner, demo } = configuration(env);
  verifyCatalog();
  const app = initializeApp(config, "research-" + crypto.randomUUID());
  const auth = getAuth(app),
    db = getFirestore(app);
  if (demo) {
    connectAuthEmulator(auth, "http://127.0.0.1:9198", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 8198);
  }
  try {
    const pass = readFileSync(env.RESEARCH_PASSWORD_FILE, "utf8").trimEnd();
    const { user } = await signInWithEmailAndPassword(
      auth,
      env.RESEARCH_EMAIL,
      pass,
    );
    if (user.uid === owner || user.uid !== env.RESEARCH_WORKER_UID)
      throw Error("Invalid research identity");
    let failures = 0;
    do {
      try {
        const completed = await processBatch(db, owner);
        if (once) return completed;
        failures = 0;
      } catch (e) {
        if (once || e.code === "permission-denied" || ++failures > 4) throw e;
        console.warn("Transient research error");
      }
      // At most 720 polling queries and 7,200 candidate jobs daily per process.
      await pause(120000 * 2 ** failures, undefined, { signal });
    } while (!signal?.aborted);
  } finally {
    await signOut(auth).catch(() => {});
    await deleteApp(app);
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const stop = new AbortController();
  for (const name of ["SIGINT", "SIGTERM"])
    process.once(name, () => stop.abort());
  try {
    await startWorker(process.env, {
      once: process.argv.includes("--once"),
      signal: stop.signal,
    });
  } catch {
    if (!stop.signal.aborted) {
      console.error(
        "Research worker stopped. Check development credentials, scope, catalog and connectivity.",
      );
      process.exitCode = 1;
    }
  }
}
