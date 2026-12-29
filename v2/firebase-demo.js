import {
  queueChanges,
  collectResults,
  reportJobs,
  resolveJob,
} from "./intelligence/firestore-queue.js";
// Static, development-only build. No production configuration or remote fallback.
import { initializeApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  getDoc,
  getDocs,
  runTransaction,
  deleteDoc,
  setDoc,
} from "firebase/firestore/lite";
import { canonical, byId } from "./merge.js";
import {
  validInventory,
  passwordMin,
  passwordMax,
  validPassword,
} from "./validation.js";
import { project } from "./projection.js";
const fail = (message, status = 403) => {
  throw Object.assign(Error(message), { status });
};
if (!["localhost", "127.0.0.1"].includes(location.hostname))
  fail("The emulator build runs only on loopback.");
const app = initializeApp({
  projectId: "demo-covert-social",
  apiKey: "demo-only",
  appId: "demo-covert-social",
});
const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9198", { disableWarnings: true });
const db = getFirestore(app);
connectFirestoreEmulator(db, "127.0.0.1", 8198);
const ref = (...path) => doc(db, ...path);
const member = (owner, uid) => ref("users", owner, "members", uid);
const pointer = (uid) => ref("users", uid, "shared", "current");
const publication = (uid) => ref("users", uid, "guest", "current");
const bottles = (uid) => collection(db, "users", uid, "bottles");
const generate = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
const checkCode = (c) => {
  if (!/^[a-f0-9]{48}$/.test(c)) fail("Invalid code.");
};
async function read(owner) {
  const snapshots = await getDocs(bottles(owner));
  const rows = [];
  for (const d of snapshots.docs) {
    const record = d.data().record;
    if (record?.id !== d.id) fail("Invalid bottle identifier.", 400);
    if (!record.deleted) rows.push(record);
  }
  if (!validInventory(rows)) fail("Invalid remote inventory.", 400);
  return rows;
}
async function write(uid, owner, { base, rows }) {
  if (!validInventory(rows) || !validInventory(base))
    fail("Invalid data.", 400);
  const a = byId(base),
    b = byId(rows);
  const changes = [...new Set([...a.keys(), ...b.keys()])].filter(
    (k) => canonical(a.get(k)) !== canonical(b.get(k)),
  );
  if (
    changes.length > 400 ||
    changes.some((id) => id.includes("/") || bytes(b.get(id) || {}) > 850000) ||
    changes.reduce((sum, id) => sum + bytes(b.get(id) || {}), 0) > 8000000
  )
    fail("Use smaller photos or fewer changes in one sync.", 400);
  if (!changes.length) return;
  await runTransaction(db, async (tx) => {
    if (uid !== owner && !(await tx.get(member(owner, uid))).exists())
      fail("Access revoked");
    const refs = changes.map((id) => doc(bottles(owner), id));
    const current = await Promise.all(refs.map((d) => tx.get(d)));
    current.forEach((d, i) => {
      const remote = d.data()?.record;
      // Tombstones cannot be replaced by an old backup. Recovery needs a new ID.
      if (remote?.deleted && a.has(changes[i]))
        fail("Bottle removed on another device", 409);
      if (remote?.deleted)
        fail("Previously deleted bottle. Restore it as a new record.", 400);
      if (canonical(remote) !== canonical(a.get(changes[i])))
        fail("Concurrent edit", 409);
    });
    if (auth.currentUser?.uid !== uid) fail("Session changed", 401);
    // Keep large imports within the existing 400-write envelope. The owner
    // may request individual checks later from the detail view.
    if (uid === owner && changes.length <= 40)
      await queueChanges(db, tx, uid, changes, a, b);
    refs.forEach((d, i) =>
      tx.set(d, {
        record: b.get(changes[i]) || { id: changes[i], deleted: true },
      }),
    );
  });
}
async function run(path, b) {
  await auth.authStateReady();
  if (path === "guest") {
    checkCode(b.code);
    const guest = (await getDoc(ref("guestViews", b.code))).data();
    if (!guest || guest.expires <= Date.now()) fail("Showcase unavailable");
    return { rows: guest.rows };
  }
  if (path === "logout") {
    await signOut(auth);
    return {};
  }
  if (path === "register" || path === "login") {
    if (!validPassword(b.password))
      fail(
        `Use a password with ${passwordMin}–${passwordMax} characters.`,
        400,
      );
    const op =
      path === "login"
        ? signInWithEmailAndPassword
        : createUserWithEmailAndPassword;
    await op(auth, b.email, b.password);
    return {};
  }
  if (path === "reset") {
    try {
      await sendPasswordResetEmail(auth, b.email);
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
    }
    return {};
  }
  const me = auth.currentUser?.uid;
  if (!me || (b.actor && b.actor !== me)) fail("Sign in again", 401);
  const owner = b.owner || me;
  if (owner !== me && !(await getDoc(member(owner, me))).exists())
    fail("Access revoked");
  if (path === "intelligence" && me === owner) {
    const rows = await read(me);
    return reportJobs(db, me, rows, b.id);
  }
  if (path === "research" && me === owner) {
    if (
      typeof b.id !== "string" ||
      !b.id ||
      b.id.includes("/") ||
      !["retry", "choose", "dismiss"].includes(b.kind)
    )
      fail("Invalid research action.", 400);
    await resolveJob(db, me, b.id, b.token, b.kind, b.choice);
    return { ok: true };
  }
  if (path === "load") {
    const shared = (await getDoc(pointer(me))).data()?.owner;
    const owners =
      shared && (await getDoc(member(shared, me))).exists() ? [shared] : [];
    const links = [];
    if (me === owner) {
      for (const d of (await getDocs(collection(db, "users", me, "members")))
        .docs)
        links.push({ id: "member:" + d.id, kind: "manager", member: d.id });
      const active = (await getDoc(publication(me))).data();
      if (active) links.push({ id: "guest:" + active.token, kind: "guest" });
      const issued = (
        await getDoc(ref("users", me, "sharing", "invite"))
      ).data();
      if (
        issued &&
        issued.expires > Date.now() &&
        !(await getDoc(ref("invites", issued.code))).data()?.usedBy
      )
        links.push({ id: "invite:" + issued.code, kind: "invite" });
    }
    const rows = await read(owner);
    const intel =
      me === owner && rows.length
        ? await collectResults(db, me, rows)
        : undefined;
    return {
      me,
      owner,
      intel,
      rows,
      rev: Date.now(),
      owners,
      links,
    };
  }
  if (path === "save") {
    await write(me, owner, b);
    return {
      rev: Date.now(),
      intel: me === owner && b.rows.length ? { queued: 1 } : undefined,
    };
  }
  if (owner !== me) fail("Owner only");
  if (path === "join") {
    checkCode(b.code);
    const invite = ref("invites", b.code);
    const target = await runTransaction(db, async (tx) => {
      const x = (await tx.get(invite)).data();
      if (!x || x.usedBy || x.expires <= Date.now() || x.owner === me)
        fail("Invalid invitation");
      const old = (await tx.get(pointer(me))).data();
      if (old && (await tx.get(member(old.owner, me))).exists())
        fail("Already a manager");
      tx.set(pointer(me), { owner: x.owner, code: b.code });
      tx.set(member(x.owner, me), { role: "manager", code: b.code });
      tx.update(invite, { usedBy: me });
      return x.owner;
    });
    return { owner: target };
  }
  const issued = ref("users", me, "sharing", "invite");
  if (path === "link") {
    const code = generate();
    if (b.kind === "invite") {
      const expires = Date.now() + 86400000;
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(issued)).data();
        if (old) tx.delete(ref("invites", old.code));
        tx.set(ref("invites", code), { owner: me, expires, usedBy: "" });
        tx.set(issued, { code, expires });
      });
    } else {
      const rows = project(await read(me), b.options);
      if (bytes(rows) > 800000)
        fail("Showcase too large. Disable photos.", 400);
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(publication(me))).data();
        if (old) tx.delete(ref("guestViews", old.token));
        tx.set(ref("guestViews", code), {
          rows,
          owner: me,
          updated: Date.now(),
          expires: Date.now() + 2592000000,
        });
        tx.set(publication(me), { token: code });
      });
    }
    return { code };
  }
  if (path === "revoke") {
    const [kind, id] = b.id.split(":");
    if (kind === "member") await deleteDoc(member(me, id));
    else
      await runTransaction(db, async (tx) => {
        checkCode(id);
        const ptr = kind === "guest" ? publication(me) : issued;
        const current = (await tx.get(ptr)).data();
        if ((current?.token || current?.code) !== id) fail("Link changed");
        tx.delete(ref(kind === "guest" ? "guestViews" : "invites", id));
        tx.delete(ptr);
      });
    return {};
  }
  fail("Unavailable in emulator mode.", 400);
}
export async function request(path, b) {
  if (!navigator.onLine) throw new TypeError("Offline");
  try {
    return await run(path, b);
  } catch (e) {
    if (
      e.code === "auth/invalid-credential" ||
      e.code === "auth/wrong-password" ||
      e.code === "auth/user-not-found"
    )
      fail("Check the email and password.");
    if (e.code === "permission-denied") fail("Access denied.");
    throw e;
  }
}
