// Verify the independent V1 compatibility fixture only, never production.
import {
  initializeTestEnvironment,
  assertFails as no,
  assertSucceeds as yes,
} from "@firebase/rules-unit-testing";
import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8398")
  throw Error("Requires the isolated gift emulator.");
const env = await initializeTestEnvironment({
  projectId: "demo-covert-gift",
  firestore: {
    host: "127.0.0.1",
    port: 8398,
    rules: readFileSync("gift-compat.rules", "utf8"),
  },
});
try {
  const [owner, manager, other] = ["owner", "manager", "other"].map((uid) =>
    env.authenticatedContext(uid).firestore(),
  );
  const guest = env.unauthenticatedContext().firestore();
  const bottle = (db) => doc(db, "users/owner/bottles/a");
  const inv = (db, c) => doc(db, "invites", c);
  const ptr = (db) => doc(db, "users/owner/guest/current");
  const code = "1".repeat(48),
    token = "a".repeat(48);
  const view = (db) => doc(db, "guestViews", token);
  const member = (db, id) => doc(db, "users/owner/members", id);
  const join = (db, uid, c) => {
    const tx = writeBatch(db);
    tx.set(doc(db, "users", uid, "shared", "current"), {
      owner: "owner",
      code: c,
    });
    tx.set(member(db, uid), { role: "manager", code: c });
    tx.update(inv(db, c), { usedBy: uid });
    return tx.commit();
  };
  const record = {
    record: {
      id: "a",
      name: "Test",
      brand: "Synthetic",
      extension: { shelf: "3" },
    },
  };
  await yes(setDoc(bottle(owner), record));
  await no(
    setDoc(bottle(owner), { record: { id: "a", brand: "", name: "X" } }),
  );
  for (const db of [guest, other, manager]) {
    await no(getDoc(bottle(db)));
    await no(setDoc(bottle(db), record));
  }
  for (const p of ["users/owner/research/a", "users/owner/sharing/invite"]) {
    await no(getDoc(doc(owner, p)));
    await no(setDoc(doc(owner, p), {}));
  }
  const invite = {
    owner: "owner",
    expires: Date.now() + 7 * 86400000,
    usedBy: "",
  };
  await yes(setDoc(inv(owner, code), invite));
  await yes(setDoc(inv(owner, "2".repeat(48)), invite));
  await no(
    setDoc(inv(owner, "3".repeat(48)), {
      ...invite,
      expires: Date.now() + 8 * 86400000,
    }),
  );
  await no(updateDoc(inv(manager, code), { usedBy: "manager" }));
  await no(setDoc(member(manager, "manager"), { role: "manager", code }));
  await no(getDocs(collection(other, "invites")));
  await yes(join(manager, "manager", code));
  await no(join(other, "other", code));
  await yes(setDoc(bottle(manager), record));
  await no(deleteDoc(member(manager, "manager")));
  await no(getDocs(collection(manager, "users/owner/members")));
  const publish = (db, extra = {}) => {
    const tx = writeBatch(db);
    tx.set(view(db), {
      owner: "owner",
      rows: [{ name: "Synthetic" }],
      updated: Date.now(),
      ...extra,
    });
    tx.set(ptr(db), { token });
    return tx.commit();
  };
  await yes(publish(owner));
  await yes(publish(manager));
  await no(publish(manager, { expires: Date.now() }));
  await no(publish(other));
  await yes(getDoc(view(guest)));
  await no(getDoc(ptr(guest)));
  await no(getDocs(collection(guest, "guestViews")));
  await no(deleteDoc(view(guest)));
  await no(getDoc(ptr(other)));
  await yes(deleteDoc(member(owner, "manager")));
  await no(getDoc(bottle(manager)));
  await no(getDoc(ptr(manager)));
  await no(publish(manager));
  await no(join(manager, "manager", "2".repeat(48)));
  await yes(deleteDoc(view(owner)));
  await yes(deleteDoc(ptr(owner)));
  await yes(setDoc(bottle(owner), { record: { id: "a", deleted: true } }));
  await no(setDoc(bottle(owner), record));
  await no(deleteDoc(bottle(owner)));
  console.log(
    "PASS fixture rules for V1 wrappers, atomic join, seven-day limits, guest privacy, manager rights, revocation and tombstones",
  );
} finally {
  await env.cleanup();
}
