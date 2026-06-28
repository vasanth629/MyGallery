// ============================================================
//  firestore.js — Firestore CRUD for albums & media metadata
// ============================================================
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  where,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firestoreDb } from "./firebase.js";
import { getCurrentUser } from "./auth.js";

const db = firestoreDb;

// ── Albums ────────────────────────────────────────────────
export async function createAlbum(name) {
  const user = getCurrentUser();
  const ref = await addDoc(collection(db, "albums"), {
    name,
    createdBy: user.uid,
    createdByName: user.displayName || user.email,
    createdAt: serverTimestamp(),
    mediaCount: 0,
  });
  return ref.id;
}

export function listenAlbums(callback) {
  const q = query(collection(db, "albums"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snap) => {
    const albums = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(albums);
  });
}

export async function getAlbum(albumId) {
  const snap = await getDoc(doc(db, "albums", albumId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function deleteAlbum(albumId) {
  const mediaSnap = await getDocs(
    query(collection(db, "media"), where("albumId", "==", albumId))
  );
  const deletes = mediaSnap.docs.map((d) => deleteDoc(d.ref));
  await Promise.all(deletes);
  await deleteDoc(doc(db, "albums", albumId));
}

// ── Media ─────────────────────────────────────────────────
export async function saveMedia(data) {
  const user = getCurrentUser();
  const ref = await addDoc(collection(db, "media"), {
    ...data,
    uploadedBy: user.uid,
    uploadedByName: user.displayName || user.email,
    uploadedAt: serverTimestamp(),
  });

  const albumRef = doc(db, "albums", data.albumId);
  const albumSnap = await getDoc(albumRef);
  if (albumSnap.exists()) {
    const current = albumSnap.data().mediaCount || 0;
    await setDoc(albumRef, { mediaCount: current + 1 }, { merge: true });
    const thumbs = albumSnap.data().thumbs || [];
    if (thumbs.length < 4 && data.type === "image") {
      await setDoc(albumRef, { thumbs: [...thumbs, data.url] }, { merge: true });
    }
  }

  return ref.id;
}

export function listenAllMedia(callback) {
  const q = query(collection(db, "media"), orderBy("uploadedAt", "desc"));
  return onSnapshot(q, (snap) => {
    const media = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(media);
  });
}

export function listenAlbumMedia(albumId, callback) {
  const q = query(
    collection(db, "media"),
    where("albumId", "==", albumId),
    orderBy("uploadedAt", "desc")
  );
  return onSnapshot(q, (snap) => {
    const media = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(media);
  });
}

export async function deleteMedia(mediaId, albumId) {
  await deleteDoc(doc(db, "media", mediaId));
  const albumRef = doc(db, "albums", albumId);
  const albumSnap = await getDoc(albumRef);
  if (albumSnap.exists()) {
    const current = albumSnap.data().mediaCount || 1;
    await setDoc(albumRef, { mediaCount: Math.max(0, current - 1) }, { merge: true });
  }
}
