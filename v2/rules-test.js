// Requires Google's rules engine. Never run against a live database.
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  getDoc,
  setDoc,
  deleteDoc,
  getDocs,
  doc,
  collection,
  writeBatch,
} from "firebase/firestore";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8298")
  throw Error("Run npm run test:rules with the official emulator on loopback.");
const env = await initializeTestEnvironment({
  projectId: "demo-covert-social-rules",
  firestore: {
    host: "127.0.0.1",
    port: 8298,
    rules: readFileSync("firestore.rules", "utf8"),
  },
});
try {
  const [owner, manager, other] = ["owner", "manager", "other"].map((uid) =>
    env.authenticatedContext(uid).firestore(),
  );
  const guest = env.unauthenticatedContext().firestore();
  const bottle = (db) => doc(db, "users/owner/bottles/a");
  const record = { record: { id: "a", brand: "Synthetic", name: "Test" } };
  await assertSucceeds(setDoc(bottle(owner), record));
  await assertFails(
    setDoc(bottle(owner), { record: { ...record.record, id: "b" } }),
  );
  await assertFails(getDoc(bottle(guest)));
  await assertFails(getDoc(bottle(other)));
  await assertFails(setDoc(bottle(other), record));
  const code = "a".repeat(48);
  const invite = (db) => doc(db, "invites", code);
  const member = (db, uid) => doc(db, "users/owner/members", uid);
  const grant = { role: "manager", code };
  await assertSucceeds(
    setDoc(invite(owner), {
      owner: "owner",
      expires: Date.now() + 600000,
      usedBy: "",
    }),
  );
  await assertFails(setDoc(member(manager, "manager"), grant));
  const claim = (db, uid) => {
    const batch = writeBatch(db);
    batch.set(member(db, uid), grant);
    batch.set(doc(db, "users", uid, "shared", "current"), {
      owner: "owner",
      code,
    });
    batch.update(invite(db), { usedBy: uid });
    return batch.commit();
  };
  await assertSucceeds(claim(manager, "manager"));
  await assertSucceeds(setDoc(bottle(manager), record));
  await assertFails(claim(other, "other"));
  await assertSucceeds(deleteDoc(member(owner, "manager")));
  await assertFails(getDoc(bottle(manager)));
  await assertFails(setDoc(bottle(manager), record));
  await assertFails(claim(manager, "manager"));
  const token = "b".repeat(48),
    view = (db) => doc(db, "guestViews", token);
  const payload = {
    owner: "owner",
    updated: Date.now(),
    expires: Date.now() + 600000,
    rows: [{ name: "Test" }],
  };
  await assertFails(setDoc(view(other), payload));
  await assertSucceeds(setDoc(view(owner), payload));
  await assertSucceeds(getDoc(view(guest)));
  await assertFails(getDocs(collection(guest, "guestViews")));
  await assertFails(deleteDoc(view(guest)));
  await assertSucceeds(deleteDoc(view(owner)));
  await assertFails(getDoc(view(guest)));
  await assertFails(deleteDoc(bottle(owner)));
  await assertSucceeds(
    setDoc(bottle(owner), { record: { id: "a", deleted: true } }),
  );
  await assertFails(setDoc(bottle(owner), record));
  console.log("PASS official Firestore access rules");
} finally {
  await env.cleanup();
}
