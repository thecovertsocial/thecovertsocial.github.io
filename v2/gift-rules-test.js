// Loopback only. Exercise the legacy fixture, the reviewed staging
// policy, and the gallery candidate without changing any remote rules.
const gallery = process.argv.includes("--gallery");
const staging = gallery || process.argv.includes("--staging");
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
import assert from "node:assert/strict";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8398")
  throw Error("Requires the isolated gift emulator.");
const env = await initializeTestEnvironment({
  projectId: "demo-covert-gift",
  firestore: {
    host: "127.0.0.1",
    port: 8398,
    rules: readFileSync(
      gallery
        ? "gift-gallery.rules"
        : staging
          ? "gift-staging.rules"
          : "gift-compat.rules",
      "utf8",
    ),
  },
});
try {
  await env.clearFirestore();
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
  if (staging) {
    const sample = record.record;
    const viewPhoto = {
      role: "Back",
      photo: "data:image/jpeg;base64,YWJj",
      credit: "",
    };
    const photos = {
      record: {
        ...sample,
        photo: viewPhoto.photo,
        photoRole: "Front",
        extraPhotos: [viewPhoto, { ...viewPhoto, role: "Close-up" }],
      },
    };
    if (gallery) {
      await yes(setDoc(bottle(owner), photos));
      const snapshot = await getDoc(bottle(owner));
      assert.deepEqual(snapshot.data(), photos);
      for (const db of [guest, other, manager]) {
        await no(getDoc(bottle(db)));
        await no(setDoc(bottle(db), photos));
      }
      await yes(setDoc(bottle(owner), record));
    } else {
      // The deployed rehearsal contract still accepts only one image.
      await no(setDoc(bottle(owner), photos));
    }
    for (const invalid of [
      { id: "other" },
      { name: "  " },
      { brand: "a".repeat(181) },
      { qty: "1.5" },
      { qty: -1 },
      { extraPhotos: [viewPhoto] },
      { photoRole: "Front" },
      { photo: viewPhoto.photo, photoRole: "Unknown" },
      { photo: viewPhoto.photo, extraPhotos: "invalid" },
      ...[
        { ...viewPhoto, role: "Unknown" },
        { ...viewPhoto, credit: "x".repeat(2001) },
        { ...viewPhoto, private: true },
        { ...viewPhoto, photo: "" },
      ].map((view) => ({ photo: viewPhoto.photo, extraPhotos: [view] })),
      {
        photo: viewPhoto.photo,
        extraPhotos: [viewPhoto, viewPhoto, viewPhoto],
      },
      {
        photo: viewPhoto.photo,
        extraPhotos: [{ ...viewPhoto, photo: "https://example.invalid" }],
      },
      { abv: "101" },
      { proof: 201 },
      { rating: 6 },
      { age: "two" },
      { photo: "https://example.invalid/image" },
      { notes: "x".repeat(20001) },
      { price: false },
      { custom: [] },
      { favorite: "no" },
      { history: "none" },
      { history: Array(501).fill({}) },
      { owner: "other" },
      { extension: { rack: "changed" } },
      { deleted: true, name: "retained" },
    ]) {
      await no(setDoc(bottle(owner), { record: { ...sample, ...invalid } }));
    }
    await no(setDoc(bottle(owner), { record: sample, admin: true }));
    await no(
      setDoc(doc(owner, "users/owner/bottles/ghost"), {
        record: { id: "ghost", deleted: true },
      }),
    );
    await yes(
      setDoc(bottle(owner), {
        record: {
          ...sample,
          qty: "2",
          proof: "100.5",
          abv: "50.25",
          photo: "data:image/jpeg;base64,YWJj",
          history: [],
        },
      }),
    );
    await no(getDocs(collection(other, "users/owner/bottles")));
    await no(getDocs(collection(guest, "users/owner/bottles")));
    await no(
      setDoc(view(owner), { owner: "owner", rows: [], updated: Date.now() }),
    );
    await no(setDoc(inv(owner, "not-a-code"), invite));
    await no(setDoc(inv(other, code), invite));
    const expired = "e".repeat(48);
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(inv(db, expired), {
        ...invite,
        expires: Date.now() - 60000,
      });
      await setDoc(member(db, "other"), { role: "manager", code });
    });
    await no(getDoc(bottle(other)));
    await no(join(manager, "manager", expired));
    await no(getDoc(inv(manager, expired)));
  }
  await no(setDoc(ptr(owner), { token }));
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
  // Both test contracts require a complete join in one transaction.
  {
    const link = doc(manager, "users/manager/shared/current");
    const part = writeBatch(manager);
    part.set(link, { owner: "owner", code });
    part.update(inv(manager, code), { usedBy: "manager" });
    await no(part.commit());
    const wrong = writeBatch(manager);
    wrong.set(link, { owner: "owner", code });
    wrong.set(member(manager, "manager"), { role: "owner", code });
    wrong.update(inv(manager, code), { usedBy: "manager" });
    await no(wrong.commit());
    await no(updateDoc(inv(owner, code), { expires: Date.now() + 86400000 }));
    await no(getDoc(inv(guest, code)));
  }
  await yes(join(manager, "manager", code));
  if (staging) await no(getDoc(inv(other, code)));
  await no(updateDoc(member(manager, "manager"), { role: "owner" }));
  await no(
    setDoc(inv(manager, "9".repeat(48)), { ...invite, owner: "manager" }),
  );
  if (staging) {
    await no(
      setDoc(doc(manager, "users/owner/bottles/new"), {
        record: { ...record.record, id: "new" },
      }),
    );
    await no(deleteDoc(doc(manager, "users/manager/shared/current")));
  }
  await no(join(other, "other", code));
  await yes(setDoc(bottle(manager), record));
  if (gallery) {
    const shared = {
      record: {
        ...record.record,
        photo: "data:image/jpeg;base64,YWJj",
        photoRole: "Back",
        extraPhotos: [
          {
            role: "Front",
            photo: "data:image/jpeg;base64,ZGVm",
            credit: "Test",
          },
          {
            role: "Close-up",
            photo: "data:image/jpeg;base64,Z2hp",
            credit: "",
          },
        ],
      },
    };
    await yes(setDoc(bottle(owner), shared));
    const fromOwner = (await getDoc(bottle(manager))).data();
    assert.deepEqual(fromOwner, shared);
    fromOwner.record.qty = "2";
    await yes(setDoc(bottle(manager), fromOwner));
    const fromManager = (await getDoc(bottle(owner))).data();
    assert.deepEqual(fromManager, fromOwner);
    await no(getDoc(bottle(guest)));
    await no(getDoc(bottle(other)));
  }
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
  if (staging) {
    await no(deleteDoc(ptr(owner)));
    await no(deleteDoc(view(owner)));
    await no(setDoc(ptr(owner), { token: "b".repeat(48) }));
    await no(publish(owner, { owner: "other" }));
    await no(publish(manager, { updated: 0 }));
    await no(publish(owner, { rows: "no" }));
    await no(publish(owner, { rows: Array(20001).fill(0) }));
    await no(publish(owner, { private: true }));
    await no(getDoc(doc(guest, "guestViews/short")));
  }
  await yes(deleteDoc(member(owner, "manager")));
  await no(getDoc(bottle(manager)));
  await no(getDoc(ptr(manager)));
  await no(publish(manager));
  await no(join(manager, "manager", "2".repeat(48)));
  await no(setDoc(bottle(manager), record));
  await no(deleteDoc(view(manager)));
  if (staging) {
    const revoke = writeBatch(owner);
    revoke.delete(view(owner));
    revoke.delete(ptr(owner));
    await yes(revoke.commit());
    await no(getDoc(view(guest)));
  } else {
    await yes(deleteDoc(view(owner)));
    await yes(deleteDoc(ptr(owner)));
  }
  await yes(setDoc(bottle(owner), { record: { id: "a", deleted: true } }));
  await no(setDoc(bottle(owner), record));
  await no(deleteDoc(bottle(owner)));
  console.log(
    "PASS " +
      (gallery ? "gallery candidate" : staging ? "staging" : "fixture") +
      " rules for V1 wrappers, atomic join, seven-day limits, guest privacy, manager rights, revocation and tombstones",
  );
} finally {
  await env.cleanup();
}
