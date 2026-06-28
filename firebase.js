// ============================================================
//  🔥 MEDIAVAULT — Firebase Configuration
//  
//  👉 SETUP INSTRUCTIONS:
//  1. Go to https://console.firebase.google.com
//  2. Create a new project (or use an existing one)
//  3. Click ⚙️ Project Settings → General → "Your apps" → Web app (</>)
//  4. Register the app and copy the firebaseConfig object below
//  5. Enable these services in the Firebase Console:
//     - Authentication → Sign-in method → Email/Password ✅
//     - Firestore Database → Create database (start in test mode) ✅
//     - Storage → Get started ✅
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
// ⬇️ PASTE YOUR FIREBASE CONFIG HERE ⬇️
const firebaseConfig = {
  apiKey: "AIzaSyAameUClLkpyYteUB3bkl8qKFPEzmK1bfI",
  authDomain: "mygellery-19001.firebaseapp.com",
  projectId: "mygellery-19001",
  storageBucket: "mygellery-19001.appspot.com",
  messagingSenderId: "903932862449",
  appId: "1:903932862449:web:925f2ddcd0425074f52e50",
  measurementId: "G-67H0V73706"
};
// ⬆️ PASTE YOUR FIREBASE CONFIG HERE ⬆️
const app     = initializeApp(firebaseConfig);
export const auth         = getAuth(app);
export const firestoreDb  = getFirestore(app);
export const storage      = getStorage(app);