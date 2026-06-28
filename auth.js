// ============================================================
//  auth.js — Firebase Authentication (Email/Password)
// ============================================================
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { auth } from "./firebase.js";
// Auth state subscribers
let _authChangeCallbacks = [];
export function onAuthChange(cb) {
  _authChangeCallbacks.push(cb);
}
onAuthStateChanged(auth, (user) => {
  _authChangeCallbacks.forEach(cb => cb(user));
});
export function getCurrentUser() {
  return auth.currentUser;
}
export async function signUp(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName });
  return cred.user;
}
export async function logIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}
export async function logOut() {
  await signOut(auth);
}
