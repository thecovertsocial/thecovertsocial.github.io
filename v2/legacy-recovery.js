// Read-only handoff from Version 1.3. Never assign a device collection to
// whichever account happens to sign in. Never infer a cloud delete or upload.
import { canonical } from "./merge.js";

async function snapshot(key) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("covert-social");
    open.onupgradeneeded = () => {
      // This browser has no 1.3 database. Do not create even an empty one.
      open.transaction.abort();
      resolve({});
    };
    open.onerror = open.onblocked = () =>
      reject(Error("Device storage unavailable"));
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("inventory", "readonly");
        const store = tx.objectStore("inventory");
        const keys = store.getAllKeys();
        const rows = store.get("collection");
        const base = key ? store.get(key) : null;
        tx.oncomplete = () =>
          resolve({ keys: keys.result, rows: rows.result, base: base?.result });
        tx.onabort = () => reject(Error("Device inventory unavailable"));
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}

// Called for a linked account only after a server-confirmed access check.
// For an unlinked collection the only recovery surface is the signed-out form.
export async function legacyCopy(projectId, uid, owner) {
  const linked = localStorage.getItem("covert-sync-owner");
  const subject = uid ? projectId + ":" + uid : null;
  if (linked !== subject) return null;
  const shared = localStorage.getItem("covert-shared-scope:" + subject);
  if (subject && (shared || uid) !== owner) return null;
  const key =
    subject &&
    "covert-sync-base:" + subject + (shared ? ":shared:" + shared : "");
  const data = await snapshot(key);
  if (
    localStorage.getItem("covert-sync-owner") !== linked ||
    localStorage.getItem("covert-shared-scope:" + subject) !== shared
  )
    return null;
  // Orphaned sync metadata can belong to another user.
  if (
    !subject &&
    [...(data.keys || []), ...Object.keys(localStorage)].some((k) =>
      String(k).startsWith("covert-sync-base:"),
    )
  )
    return null;
  const rows =
    data.rows === undefined
      ? JSON.parse(
          localStorage.getItem("vault-v2") ??
            localStorage.getItem("vault-v1") ??
            "[]",
        )
      : data.rows;
  if (!Array.isArray(rows)) throw Error("Unreadable legacy collection");
  const base = new Map(
    key ? (data.base ?? JSON.parse(localStorage.getItem(key) || "[]")) : [],
  );
  const active = [...base.values()].filter((r) => !r.deleted);
  if (
    active.length === rows.length &&
    rows.every((r) => canonical(base.get(r.id)) === canonical(r))
  )
    return null;
  return rows;
}
