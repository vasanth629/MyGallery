// ============================================================
//  app.js — SPA Router, State, Upload Modal, Toast, Theme
// ============================================================
import { onAuthChange, logOut, getCurrentUser, signUp, logIn } from "./auth.js";
import { uploadFile, isVideoFile, formatFileSize } from "./storage.js";
import {
  createAlbum, listenAlbums, getAlbum,
  listenAllMedia, listenAlbumMedia, saveMedia
} from "./firestore.js";
import {
  initGallery, updateGalleryMedia, renderGrid,
  renderAlbums, openLightbox, showSkeletons
} from "./gallery.js";
// ── State ─────────────────────────────────────────────────
let _unsubMedia  = null;
let _unsubAlbums = null;
let _currentPage = "gallery";
let _currentAlbumId = null;
let _albums = [];
let _uploadFiles = [];
let _uploadAlbumId = null;
// ── DOM helpers ───────────────────────────────────────────
const $ = (id) => document.getElementById(id);
// ── Boot ──────────────────────────────────────────────────
onAuthChange((user) => {
  if (user) {
    $("auth-page").style.display  = "none";
    $("app-shell").style.display  = "block";
    updateUserAvatar(user);
    initApp();
  } else {
    $("auth-page").style.display  = "flex";
    $("app-shell").style.display  = "none";
    cleanupListeners();
  }
});
// ── Init App (post-login) ─────────────────────────────────
function initApp() {
  initGallery();
  setupRouter();
  setupUploadModal();
  setupAlbumModal();
  setupHeader();
  navigateTo("gallery");
  // Hero / album-detail upload buttons (dispatched from inline script)
  window.addEventListener("mv:open-upload", openUploadModal);
}
// ── SPA Router ────────────────────────────────────────────
function setupRouter() {
  window.addEventListener("hashchange", () => {
    const hash = location.hash.slice(1) || "gallery";
    if (hash.startsWith("album/")) {
      navigateTo("album", hash.split("/")[1]);
    } else {
      navigateTo(hash);
    }
  });
}
export function navigateTo(page, albumId = null) {
  _currentPage = page;
  _currentAlbumId = albumId;
  // Update nav
  document.querySelectorAll(".nav-btn[data-page]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });
  // Show/hide pages
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  $(`page-${page === "album" ? "album-detail" : page}`)?.classList.add("active");
  cleanupListeners();
  if (page === "gallery") loadGalleryPage();
  if (page === "albums")  loadAlbumsPage();
  if (page === "album")   loadAlbumDetailPage(albumId);
}
// ── Gallery Page ──────────────────────────────────────────
function loadGalleryPage() {
  const grid = $("gallery-grid");
  showSkeletons(grid, 8);
  _unsubMedia = listenAllMedia((media) => {
    updateGalleryMedia(media);
  });
}
// ── Albums Page ───────────────────────────────────────────
function loadAlbumsPage() {
  _unsubAlbums = listenAlbums((albums) => {
    _albums = albums;
    const container = $("albums-grid");
    renderAlbums(
      albums,
      container,
      (albumId) => {
        location.hash = `album/${albumId}`;
      },
      openAlbumModal
    );
  });
}
// ── Album Detail Page ─────────────────────────────────────
async function loadAlbumDetailPage(albumId) {
  const album = await getAlbum(albumId);
  $("album-detail-name").textContent = album ? album.name : "Album";
  const grid = $("album-detail-grid");
  showSkeletons(grid, 6);
  _unsubMedia = listenAlbumMedia(albumId, (media) => {
    renderGrid(media, grid);
    // Attach lightbox for album items
    grid.querySelectorAll(".media-card").forEach((card, idx) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest(".action-btn")) return;
        openLightbox(idx, media);
      });
    });
  });
}
function cleanupListeners() {
  _unsubMedia?.();
  _unsubAlbums?.();
  _unsubMedia = null;
  _unsubAlbums = null;
}
// ── Header ────────────────────────────────────────────────
function setupHeader() {
  // Nav buttons
  document.querySelectorAll(".nav-btn[data-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      const page = btn.dataset.page;
      location.hash = page;
    });
  });
  // Upload button
  $("header-upload-btn")?.addEventListener("click", openUploadModal);
  // Theme toggle
  $("theme-toggle")?.addEventListener("click", toggleTheme);
  // Avatar dropdown
  $("user-avatar")?.addEventListener("click", () => {
    $("user-dropdown").classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#user-avatar") && !e.target.closest("#user-dropdown")) {
      $("user-dropdown")?.classList.remove("open");
    }
  });
  // Logout
  $("logout-btn")?.addEventListener("click", async () => {
    await logOut();
    showToast("Signed out successfully.", "info");
  });
  // Load saved theme
  const saved = localStorage.getItem("mv-theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  updateThemeIcon(saved);
}
function updateUserAvatar(user) {
  const initials = (user.displayName || user.email || "U")
    .split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
  const avatar = $("user-avatar");
  if (avatar) avatar.textContent = initials;
  const ddName  = $("dd-user-name");
  const ddEmail = $("dd-user-email");
  if (ddName)  ddName.textContent  = user.displayName || "User";
  if (ddEmail) ddEmail.textContent = user.email;
}
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("mv-theme", next);
  updateThemeIcon(next);
}
function updateThemeIcon(theme) {
  const btn = $("theme-toggle");
  if (!btn) return;
  btn.innerHTML = theme === "dark"
    ? `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
    : `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
}
// ── Auth Page ─────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  // Auth tabs
  const tabs   = document.querySelectorAll(".auth-tab");
  const loginForm  = $("login-form");
  const signupForm = $("signup-form");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const mode = tab.dataset.tab;
      loginForm.style.display  = mode === "login"  ? "block" : "none";
      signupForm.style.display = mode === "signup" ? "block" : "none";
    });
  });
  // Login form
  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = loginForm.querySelector(".btn-primary");
    btn.disabled = true;
    btn.textContent = "Signing in…";
    try {
      await logIn(
        $("login-email").value.trim(),
        $("login-password").value
      );
    } catch (err) {
      showToast(friendlyAuthError(err.code), "error");
      btn.disabled = false;
      btn.textContent = "Sign In";
    }
  });
  // Signup form
  signupForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = signupForm.querySelector(".btn-primary");
    btn.disabled = true;
    btn.textContent = "Creating account…";
    try {
      await signUp(
        $("signup-email").value.trim(),
        $("signup-password").value,
        $("signup-name").value.trim()
      );
      showToast("Welcome! Account created 🎉", "success");
    } catch (err) {
      showToast(friendlyAuthError(err.code), "error");
      btn.disabled = false;
      btn.textContent = "Create Account";
    }
  });
});
function friendlyAuthError(code) {
  const map = {
    "auth/email-already-in-use":    "That email is already in use.",
    "auth/invalid-email":           "Invalid email address.",
    "auth/weak-password":           "Password must be at least 6 characters.",
    "auth/user-not-found":          "No account found for this email.",
    "auth/wrong-password":          "Incorrect password.",
    "auth/invalid-credential":      "Incorrect email or password.",
    "auth/too-many-requests":       "Too many attempts. Try again later.",
  };
  return map[code] || "Something went wrong. Please try again.";
}
function getFriendlyUploadErrorMessage(errorCount) {
  const lastError = _uploadFiles.find((item) => item.status === "error");
  const error = lastError?.error;
  if (!error) return `${errorCount} file(s) failed.`;

  if (error.code === "storage/unauthorized") {
    return "Upload blocked by Firebase Storage rules. Please allow authenticated users to write to Storage.";
  }
  if (error.code === "storage/canceled") {
    return "Upload was canceled.";
  }
  if (error.code === "storage/unknown") {
    return "Upload failed. Check your network connection and Firebase Storage setup.";
  }
  if (error.message?.includes("Not authenticated")) {
    return "Please sign in again before uploading.";
  }
  return `${errorCount} file(s) failed. ${error.message || ""}`.trim();
}
// ── Upload Modal ──────────────────────────────────────────
export function openUploadModal() {
  // Populate album selector
  const select = $("upload-album-select");
  if (select) {
    select.innerHTML = _albums.length
      ? _albums.map(a => `<option value="${a.id}">${a.name}</option>`).join("")
      : `<option value="">— Create an album first —</option>`;
  }
  _uploadFiles = [];
  renderUploadQueue();
  $("upload-modal-overlay").classList.add("open");
}
function closeUploadModal() {
  $("upload-modal-overlay").classList.remove("open");
  _uploadFiles = [];
  renderUploadQueue();
}
function setupUploadModal() {
  const dropZone  = $("upload-drop-zone");
  const fileInput = $("upload-file-input");
  const overlay   = $("upload-modal-overlay");
  dropZone?.addEventListener("click", () => fileInput.click());
  dropZone?.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
  dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
  dropZone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    addFiles(Array.from(e.dataTransfer.files));
  });
  fileInput?.addEventListener("change", () => {
    addFiles(Array.from(fileInput.files));
    fileInput.value = "";
  });
  $("upload-close-btn")?.addEventListener("click", closeUploadModal);
  overlay?.addEventListener("click", (e) => { if (e.target === overlay) closeUploadModal(); });
  $("upload-submit-btn")?.addEventListener("click", startUpload);
}
function addFiles(files) {
  const allowed = files.filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
  if (allowed.length !== files.length) {
    showToast("Only images and videos are allowed.", "error");
  }
  _uploadFiles = [..._uploadFiles, ...allowed.map(f => ({ file: f, progress: 0, status: "pending" }))];
  renderUploadQueue();
}
function renderUploadQueue() {
  const queue = $("upload-queue");
  const btn   = $("upload-submit-btn");
  if (!queue) return;
  if (_uploadFiles.length === 0) {
    queue.innerHTML = "";
    if (btn) { btn.disabled = true; btn.textContent = "Upload"; }
    return;
  }
  if (btn) { btn.disabled = false; }
  queue.innerHTML = _uploadFiles.map((item, i) => {
    const thumb = item.file.type.startsWith("image/")
      ? `<img class="upload-item-thumb" src="${URL.createObjectURL(item.file)}" alt="">`
      : `<div class="upload-item-thumb" style="display:flex;align-items:center;justify-content:center;background:var(--bg-elevated)">
           <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M15 10l4.553-2.069A1 1 0 0 1 21 8.87v6.26a1 1 0 0 1-1.447.894L15 14"/><rect x="1" y="6" width="14" height="12" rx="2"/></svg>
         </div>`;
    return `
      <div class="upload-item">
        ${thumb}
        <div class="upload-item-info">
          <div class="upload-item-name">${item.file.name}</div>
          <div class="upload-item-size">${formatFileSize(item.file.size)}</div>
          <div class="upload-progress-bar">
            <div class="upload-progress-fill" style="width:${item.progress}%" id="prog-${i}"></div>
          </div>
        </div>
        <span class="upload-status ${item.status === "done" ? "done" : item.status === "error" ? "error" : ""}">
          ${item.status === "done" ? "✓" : item.status === "error" ? "✗" : item.progress > 0 ? item.progress + "%" : ""}
        </span>
      </div>`;
  }).join("");
}
async function startUpload() {
  const albumId = $("upload-album-select")?.value;
  if (!albumId) {
    showToast("Please create an album first.", "error");
    return;
  }
  const btn = $("upload-submit-btn");
  btn.disabled = true;
  btn.textContent = "Uploading…";
  let successCount = 0;
  let errorCount   = 0;
  for (let i = 0; i < _uploadFiles.length; i++) {
    const item = _uploadFiles[i];
    if (item.status === "done") continue;
    try {
      const { url, storagePath } = await uploadFile(
        item.file, albumId,
        (pct) => {
          item.progress = pct;
          const fill = document.getElementById(`prog-${i}`);
          if (fill) fill.style.width = pct + "%";
          const statusEl = document.querySelectorAll(".upload-status")[i];
          if (statusEl) statusEl.textContent = pct + "%";
        }
      );
      await saveMedia({
        name:        item.file.name,
        url,
        storagePath,
        type:        isVideoFile(item.file) ? "video" : "image",
        albumId,
        size:        item.file.size,
      });
      item.status = "done";
      item.progress = 100;
      successCount++;
    } catch (err) {
      item.status = "error";
      item.error = err;
      errorCount++;
    }
    renderUploadQueue();
  }
  btn.disabled = false;
  btn.textContent = "Upload";
  if (successCount > 0) showToast(`${successCount} file(s) uploaded! 🎉`, "success");
  if (errorCount > 0) {
    const msg = getFriendlyUploadErrorMessage(errorCount);
    showToast(msg, "error");
  }
  if (successCount > 0) {
    setTimeout(closeUploadModal, 800);
  }
}
// ── Album Modal ───────────────────────────────────────────
function openAlbumModal() {
  $("album-modal-overlay").classList.add("open");
  $("album-name-input").focus();
}
function setupAlbumModal() {
  $("album-modal-overlay")?.addEventListener("click", (e) => {
    if (e.target === $("album-modal-overlay")) $("album-modal-overlay").classList.remove("open");
  });
  $("album-cancel-btn")?.addEventListener("click", () => $("album-modal-overlay").classList.remove("open"));
  $("album-create-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("album-name-input").value.trim();
    if (!name) return;
    const btn = $("album-create-btn");
    btn.disabled = true; btn.textContent = "Creating…";
    try {
      const id = await createAlbum(name);
      $("album-modal-overlay").classList.remove("open");
      $("album-name-input").value = "";
      showToast(`Album "${name}" created!`, "success");
      location.hash = `album/${id}`;
    } catch (err) {
      showToast("Error: " + err.message, "error");
    }
    btn.disabled = false; btn.textContent = "Create";
  });
}
// ── Toast ─────────────────────────────────────────────────
export function showToast(message, type = "info") {
  const container = $("toast-container");
  if (!container) return;
  const icons = {
    success: `<svg width="16" height="16" fill="none" stroke="#36d399" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="16" height="16" fill="none" stroke="#f0476c" stroke-width="2.5" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    info:    `<svg width="16" height="16" fill="none" stroke="#a99eff" stroke-width="2.5" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `${icons[type] || icons.info}<span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("toast-out");
    toast.addEventListener("animationend", () => toast.remove());
  }, 3500);
}