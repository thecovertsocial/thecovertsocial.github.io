// Static collection client. Never import the preview backend or research queue.
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  getDocFromServer as getDoc,
  getDocsFromServer as getDocs,
  runTransaction,
  onSnapshot,
} from "firebase/firestore";
import { byId, canonical } from "./merge.js";
import { validPassword, validInventory } from "./validation.js";
import { project } from "./projection.js";
import {
  newCode,
  scopeFor,
  assertJoin,
  invitePattern,
} from "../shared-core.mjs";
import { legacyCopy } from "./legacy-recovery.js";
import { stagingConfig } from "./gift-config.js";

function fail(message, status = 400) {
  throw Object.assign(Error(message), { status });
}
const projectId = __GIFT_PROJECT__;
if (
  __GIFT_MODE__ === "pages"
    ? location.origin !== "https://thecovertsocial.github.io" ||
      !["/", "/index.html", "/guest.html"].includes(location.pathname) ||
      window.top !== window.self
    : __GIFT_MODE__ === "emulator"
      ? !["127.0.0.1", "localhost"].includes(location.hostname)
      : location.protocol !== "https:" ||
        ![projectId + ".web.app", projectId + ".firebaseapp.com"].includes(
          location.hostname,
        )
)
  fail("Wrong environment", 403);
const config =
  __GIFT_MODE__ === "pages"
    ? __PAGES_CONFIG__
    : __GIFT_MODE__ === "emulator"
      ? {
          projectId: "demo-covert-gift",
          appId: "demo-covert-gift",
          apiKey: "demo-gift-only",
        }
      : stagingConfig(
          await (async () => {
            const r = await fetch("./firebase-web.json", {
              credentials: "omit",
              cache: "no-store",
              redirect: "error",
            });
            if (!r.ok) fail("Staging configuration unavailable");
            return r.json();
          })(),
        );
if (config.projectId !== projectId) fail("Wrong project", 403);
const app = initializeApp({
  ...config,
  authDomain: projectId + ".firebaseapp.com",
});
// Password-only client. No popup resolver, redirect iframe or federated login.
const auth = initializeAuth(app, {
    // Match the linked 1.3 session store across cutover and rollback.
    persistence:
      __GIFT_MODE__ === "staging"
        ? [
            indexedDBLocalPersistence,
            browserLocalPersistence,
            browserSessionPersistence,
          ]
        : [
            browserLocalPersistence,
            indexedDBLocalPersistence,
            browserSessionPersistence,
          ],
  }),
  db = getFirestore(app);
if (__GIFT_MODE__ === "emulator") {
  connectAuthEmulator(auth, "http://127.0.0.1:9298", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8398);
}
const ref = (...s) => doc(db, ...s);
const bottles = (uid) => collection(db, "users", uid, "bottles");
const members = (uid) => collection(db, "users", uid, "members");
const pointer = (uid) => ref("users", uid, "shared", "current");
const publication = (uid) => ref("users", uid, "guest", "current");
const bytes = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
const validateCode = (code) => {
  if (typeof code !== "string" || !invitePattern.test(code))
    fail("Check the complete code.");
};
const denied = () => fail("This collection is no longer shared with you.", 403);
const sameUser = (uid) => {
  if (auth.currentUser?.uid !== uid) fail("Sign in again.", 401);
};
let actor,
  unwatch = [];
function stop() {
  actor = null;
  unwatch.splice(0).forEach((fn) => fn());
}
const notify = (type) => window.dispatchEvent(new Event("gift:" + type));
onAuthStateChanged(auth, (user) => {
  if (actor && actor.uid !== user?.uid) {
    stop();
    notify("lock");
  }
});
function watch(uid, owner, code) {
  if (actor?.uid === uid && actor.owner === owner && actor.code === code)
    return;
  stop();
  const current = (actor = { uid, owner, code });
  const lock = () => {
    if (current === actor) {
      stop();
      notify("lock");
    }
  };
  const error = (e) => {
    if (e.code === "permission-denied" || e.code === "unauthenticated") lock();
    else notify("stale");
  };
  const listen = (path, cb) =>
    unwatch.push(
      onSnapshot(
        path,
        { includeMetadataChanges: true },
        (snap) => {
          if (
            current === actor &&
            !snap.metadata.fromCache &&
            !snap.metadata.hasPendingWrites
          )
            cb(snap);
        },
        error,
      ),
    );
  listen(pointer(uid), (snapshot) => {
    const p = snapshot.data();
    if ((p?.owner || uid) !== owner || p?.code !== code) lock();
  });
  if (owner !== uid)
    listen(doc(members(owner), uid), (s) => {
      if (s.data()?.role !== "manager" || s.data()?.code !== code) lock();
    });
  // The SDK multiplexes explicit getDocsFromServer reads on this active
  // subscription. Only accepted server changes invalidate the rendered list.
  for (const path of [
    bottles(owner),
    ...(owner === uid ? [members(owner)] : []),
  ]) {
    let initial = true;
    listen(path, (snap) => {
      if (!initial && snap.docChanges().length) notify("sync");
      initial = false;
    });
  }
  let prior;
  listen(publication(owner), (snap) => {
    const token = snap.data()?.token ?? null;
    if (prior !== undefined && token !== prior) notify("sync");
    prior = token;
  });
}
async function access(uid, wanted) {
  const p = (await getDoc(pointer(uid))).data();
  const owner = scopeFor(uid, p);
  if (wanted && wanted !== owner) denied();
  if (owner !== uid) {
    const m = (await getDoc(doc(members(owner), uid))).data();
    if (m?.role !== "manager" || m.code !== p.code) denied();
  }
  sameUser(uid);
  return { owner, code: p?.code };
}
async function checkScope(tx, uid, owner) {
  const link = (await tx.get(pointer(uid))).data();
  if (scopeFor(uid, link) !== owner) denied();
  if (uid !== owner) {
    const m = (await tx.get(doc(members(owner), uid))).data();
    if (m?.role !== "manager" || m.code !== link.code) denied();
  }
  sameUser(uid);
}
async function read(owner) {
  const result = await getDocs(bottles(owner)),
    rows = [];
  for (const d of result.docs) {
    const record = d.data().record;
    if (record?.id !== d.id)
      fail("Invalid cloud record. No changes were made.");
    if (!record.deleted) rows.push(record);
  }
  if (!validInventory(rows))
    fail("Unsupported collection format. Existing records are safe.");
  return rows;
}
async function save(uid, owner, { base, rows }) {
  if (!validInventory(base) || !validInventory(rows))
    fail("Check bottle details.");
  const before = byId(base),
    after = byId(rows);
  const ids = [...new Set([...before.keys(), ...after.keys()])].filter(
    (id) => canonical(before.get(id)) !== canonical(after.get(id)),
  );
  if (
    ids.length > 400 ||
    ids.some((id) => id.includes("/") || bytes(after.get(id) || {}) > 850000) ||
    ids.reduce((total, id) => total + bytes(after.get(id) || {}), 0) > 8000000
  )
    fail("Use smaller photos or fewer changes in one sync.");
  if (ids.some((id) => after.has(id) && !after.get(id).brand?.trim()))
    fail("Include a brand for every bottle so older devices can open it.");
  if (!ids.length) return;
  await runTransaction(db, async (tx) => {
    await checkScope(tx, uid, owner);
    const refs = ids.map((id) => doc(bottles(owner), id));
    const docs = await Promise.all(refs.map((ref) => tx.get(ref)));
    sameUser(uid);
    ids.forEach((id, i) => {
      const remote = docs[i].data()?.record;
      if (remote?.deleted && !before.has(id))
        fail(
          "This backup contains a deleted bottle. Restore it with a new ID.",
        );
      if (docs[i].exists() && !remote) fail("Invalid cloud record.");
      if (canonical(remote) !== canonical(before.get(id)))
        fail("Collection changed.", 409);
      tx.set(refs[i], { record: after.get(id) || { id, deleted: true } });
    });
  });
}
async function join(uid, code, local) {
  validateCode(code);
  if (!Array.isArray(local) || local.length)
    fail("Join from an empty, unlinked personal collection.");
  const personal = await read(uid);
  assertJoin(local, personal, false);
  const invite = ref("invites", code);
  const target = await runTransaction(db, async (tx) => {
    const [issued, link] = await Promise.all([
      tx.get(invite),
      tx.get(pointer(uid)),
    ]);
    assertJoin(local, personal, link.exists());
    const x = issued.data();
    if (
      !x ||
      x.usedBy !== "" ||
      !Number.isSafeInteger(x.expires) ||
      x.expires <= Date.now() ||
      x.owner === uid
    )
      fail("Invitation unavailable or expired.");
    sameUser(uid);
    tx.set(pointer(uid), { owner: x.owner, code });
    tx.set(doc(members(x.owner), uid), { role: "manager", code });
    tx.update(invite, { usedBy: uid });
    return x.owner;
  });
  return { owner: target };
}
// Each guest tab uses one legacy token. Never persist a guest snapshot.
// Refresh only when a server-confirmed publication changes, and immediately
// clear the view when the publication is revoked or access is lost.
let guestListener;
function watchGuest(path, data) {
  if (guestListener) return;
  let last = data.updated;
  guestListener = onSnapshot(
    path,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const next = snap.data();
      if (!next) {
        guestListener();
        guestListener = null;
        notify("unavailable");
      } else if (next.updated !== last) {
        last = next.updated;
        notify("guest");
      }
    },
    () => {
      guestListener = null;
      notify("unavailable");
    },
  );
}
async function run(path, b) {
  await auth.authStateReady();
  if (path === "logout") {
    stop();
    await signOut(auth);
    return {};
  }
  if (path === "unlinked" && !auth.currentUser) {
    const rows = await legacyCopy(projectId);
    return auth.currentUser || !rows ? null : rows;
  }
  if (!navigator.onLine) {
    if (path === "load" && auth.currentUser?.uid !== b.trusted)
      fail("Sign in again.", 401);
    throw new TypeError("Offline");
  }
  if (path === "guest") {
    validateCode(b.code);
    const view = ref("guestViews", b.code);
    const data = (await getDoc(view)).data();
    if (
      !Array.isArray(data?.rows) ||
      (data.expires != null && data.expires <= Date.now())
    )
      fail("Showcase unavailable");
    watchGuest(view, data);
    // Even legacy snapshots are projected again. Ignore unexpected keys.
    const rows = project(data.rows, {
      photo: true,
      notes: true,
      qty: true,
      value: true,
      price: true,
      finished: true,
    });
    return { rows };
  }
  if (path === "register" || path === "login") {
    if (path === "register" && !validPassword(b.password))
      fail("Use 6–256 characters.");
    const op =
      path === "register"
        ? createUserWithEmailAndPassword
        : signInWithEmailAndPassword;
    await op(auth, b.email.trim(), b.password);
    return {};
  }
  if (path === "reset") {
    try {
      await sendPasswordResetEmail(auth, b.email.trim());
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
    }
    return {};
  }
  const uid = auth.currentUser?.uid;
  if (!uid || (b.actor && b.actor !== uid)) fail("Sign in again.", 401);
  const { owner, code } = await access(uid, b.owner);
  if (path === "legacy" || path === "legacyStatus") {
    const rows = await legacyCopy(projectId, uid, owner);
    sameUser(uid);
    return path === "legacyStatus" ? !!rows : rows;
  }
  if (path === "load") {
    watch(uid, owner, code);
    const [rows, active, managers] = await Promise.all([
      read(owner),
      getDoc(publication(owner)),
      uid === owner ? getDocs(members(uid)) : null,
    ]);
    sameUser(uid);
    const links = (managers?.docs || []).map((d) => ({
      id: "member:" + d.id,
      member: d.id,
      kind: "member",
    }));
    const token = active.data()?.token;
    if (token) {
      validateCode(token);
      links.push({ id: "guest:" + token, kind: "guest" });
    }
    return {
      rows,
      links,
      me: uid,
      email: auth.currentUser.email,
      owner,
      rev: Date.now(),
      owners: owner === uid ? [] : [owner],
    };
  }
  if (path === "save") {
    await save(uid, owner, b);
    return { rev: Date.now() };
  }
  if (path === "join") {
    if (owner !== uid) fail("Already linked.");
    stop();
    try {
      return await join(uid, b.code, b.local);
    } catch (e) {
      watch(uid, owner, code);
      throw e;
    }
  }
  if (path === "link" && b.kind === "invite" && uid === owner) {
    const code = newCode();
    await runTransaction(db, async (tx) => {
      await checkScope(tx, uid, owner);
      tx.set(ref("invites", code), {
        owner,
        expires: Date.now() + 7 * 86400000,
        usedBy: "",
      });
    });
    return { code };
  }
  const ptr = publication(owner);
  if (path === "link" && b.kind === "guest") {
    const rows = project(await read(owner), b.options);
    const payload = { owner, rows, updated: Date.now() };
    if (bytes(payload) > 800000)
      fail("Showcase too large. Turn off photos or reduce the collection.");
    const code = await runTransaction(db, async (tx) => {
      await checkScope(tx, uid, owner);
      const current = await tx.get(ptr);
      const token = current.exists() ? current.data().token : newCode();
      validateCode(token);
      tx.set(ref("guestViews", token), payload);
      tx.set(ptr, { token });
      return token;
    });
    return { code };
  }
  if (path === "revoke") {
    const [kind, id, ...extra] = b.id.split(":");
    if (!id || extra.length || id.includes("/")) fail("Invalid link.");
    await runTransaction(db, async (tx) => {
      await checkScope(tx, uid, owner);
      if (kind === "member" && owner === uid) {
        tx.delete(doc(members(uid), id));
        return;
      }
      if (kind !== "guest") denied();
      validateCode(id);
      if ((await tx.get(ptr)).data()?.token !== id)
        fail("Link changed. Refresh first.");
      tx.delete(ref("guestViews", id));
      tx.delete(ptr);
    });
    return {};
  }
  fail("Unavailable in this build.");
}
export async function request(path, b) {
  try {
    return await run(path, b);
  } catch (e) {
    if (
      path === "load" &&
      b.trusted &&
      auth.currentUser?.uid === b.trusted &&
      (e.code === "unavailable" ||
        e.code === "auth/network-request-failed" ||
        e instanceof TypeError)
    )
      e.trusted = b.trusted;
    if (e.status || e instanceof TypeError) throw e;
    if (e.code === "permission-denied")
      fail("Access denied. Check collection permissions.", 403);
    if (e.code === "unauthenticated") fail("Sign in again.", 401);
    if (["unavailable", "auth/network-request-failed"].includes(e.code))
      throw e;
    if (e.code?.startsWith("auth/"))
      fail(
        e.code === "auth/too-many-requests"
          ? "Too many attempts. Try again later."
          : "Check the email and password or reset your password.",
      );
    if (e.code) fail("Could not reach your collection. Try again.");
    throw e;
  }
}
