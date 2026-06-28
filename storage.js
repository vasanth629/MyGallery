// ============================================================
//  storage.js — Firebase Storage (upload, delete, URL)
// ============================================================
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { storage } from "./firebase.js";
import { getCurrentUser } from "./auth.js";
/**
 * Upload a file to Firebase Storage.
 * @param {File} file
 * @param {string} albumId
 * @param {function(number)} onProgress - called with 0-100 progress
 * @returns {Promise<{url: string, storagePath: string}>}
 */
export function uploadFile(file, albumId, onProgress) {
  return new Promise((resolve, reject) => {
    const user = getCurrentUser();
    if (!user) return reject(new Error("Not authenticated"));
    const ext = file.name.split(".").pop();
    const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const storagePath = `media/${user.uid}/${albumId}/${uniqueName}`;
    const storageRef = ref(storage, storagePath);
    const uploadTask = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
    });
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const pct = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress && onProgress(Math.round(pct));
      },
      (error) => reject(error),
      async () => {
        const url = await getDownloadURL(uploadTask.snapshot.ref);
        resolve({ url, storagePath });
      }
    );
  });
}
/**
 * Delete a file from Firebase Storage by its storage path.
 * @param {string} storagePath
 */
export async function deleteFile(storagePath) {
  const fileRef = ref(storage, storagePath);
  await deleteObject(fileRef);
}
/**
 * Determine if a file is a video based on MIME type.
 * @param {File} file
 * @returns {boolean}
 */
export function isVideoFile(file) {
  return file.type.startsWith("video/");
}
/**
 * Format file size to human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}