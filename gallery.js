// ============================================================
//  gallery.js — Gallery rendering, Lightbox, Video player
// ============================================================
import { getCurrentUser } from "./auth.js";
import { deleteFile } from "./storage.js";
import { deleteMedia } from "./firestore.js";
import { showToast, openUploadModal } from "./app.js";
// ── State ─────────────────────────────────────────────────
let _allMedia    = [];
let _filteredMedia = [];
let _lightboxIdx  = 0;
let _currentFilter = "all";
let _searchQuery   = "";
let _lightboxOpen  = false;
// ── DOM refs (populated by init) ─────────────────────────
let galleryGrid, lightbox, lbImage, lbVideo, lbTitle, lbCounter, lbPrev, lbNext;
// ── Init ──────────────────────────────────────────────────
export function initGallery() {
  galleryGrid = document.getElementById("gallery-grid");
  lightbox    = document.getElementById("lightbox");
  lbImage     = document.getElementById("lb-image");
  lbVideo     = document.getElementById("lb-video");
  lbTitle     = document.getElementById("lb-title");
  lbCounter   = document.getElementById("lb-counter");
  lbPrev      = document.getElementById("lb-prev");
  lbNext      = document.getElementById("lb-next");
  // Lightbox close on backdrop click
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  // Keyboard nav
  document.addEventListener("keydown", (e) => {
    if (!_lightboxOpen) return;
    if (e.key === "Escape")     closeLightbox();
    if (e.key === "ArrowRight") navigateLightbox(1);
    if (e.key === "ArrowLeft")  navigateLightbox(-1);
  });
  // Lightbox prev/next
  lbPrev.addEventListener("click", () => navigateLightbox(-1));
  lbNext.addEventListener("click", () => navigateLightbox(1));
  // Close button
  document.getElementById("lb-close").addEventListener("click", closeLightbox);
  // Download button
  document.getElementById("lb-download").addEventListener("click", () => {
    const item = _filteredMedia[_lightboxIdx];
    if (item) downloadMedia(item);
  });
  // Image zoom toggle
  lbImage.addEventListener("click", () => {
    lbImage.classList.toggle("zoomed");
  });
  // Filter pills
  document.querySelectorAll(".pill[data-filter]").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".pill[data-filter]").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      _currentFilter = pill.dataset.filter;
      applyFilters();
    });
  });
  // Search
  const searchInput = document.getElementById("gallery-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      _searchQuery = e.target.value.toLowerCase();
      applyFilters();
    });
  }
}
// ── Media update (called from app.js on Firestore snapshot) ──
export function updateGalleryMedia(media) {
  _allMedia = media;
  applyFilters();
}
function applyFilters() {
  _filteredMedia = _allMedia.filter(item => {
    const matchesFilter =
      _currentFilter === "all"    ? true :
      _currentFilter === "images" ? item.type === "image" :
      _currentFilter === "videos" ? item.type === "video" : true;
    const matchesSearch = _searchQuery
      ? item.name.toLowerCase().includes(_searchQuery)
      : true;
    return matchesFilter && matchesSearch;
  });
  renderGrid(_filteredMedia);
}
// ── Render masonry grid ───────────────────────────────────
export function renderGrid(media, container = galleryGrid) {
  if (!container) return;
  if (media.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1">
        <div class="empty-icon">🖼️</div>
        <h3>No media yet</h3>
        <p>Upload your first image or video to get started.</p>
        <button class="btn btn-primary btn-sm" id="empty-upload-btn" style="margin-top:8px; width:auto">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          Upload Media
        </button>
      </div>`;
    document.getElementById("empty-upload-btn")?.addEventListener("click", openUploadModal);
    return;
  }
  container.innerHTML = media.map((item, idx) => createCardHTML(item, idx)).join("");
  // Attach events
  container.querySelectorAll(".media-card").forEach((card, idx) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".action-btn")) return;
      openLightbox(idx);
    });
    card.querySelector(".btn-download")?.addEventListener("click", (e) => {
      e.stopPropagation();
      downloadMedia(media[idx]);
    });
    card.querySelector(".btn-delete")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      await handleDeleteMedia(media[idx], card);
    });
  });
}
function createCardHTML(item, idx) {
  const user = getCurrentUser();
  const isOwner = user && item.uploadedBy === user.uid;
  const actionBtns = `
    <div class="media-overlay-actions">
      <button class="action-btn btn-download" title="Download">
        <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      </button>
      ${isOwner ? `<button class="action-btn danger btn-delete" title="Delete">
        <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
      </button>` : ""}
    </div>`;
  const uploadedDate = item.uploadedAt?.toDate?.()
    ? new Date(item.uploadedAt.toDate()).toLocaleDateString()
    : "Just now";
  if (item.type === "video") {
    return `
      <div class="media-card" data-id="${item.id}" style="animation-delay:${idx * 40}ms">
        <div class="video-thumb-wrap">
          <video class="media-thumb" src="${item.url}" preload="metadata" muted></video>
          <div class="play-overlay">
            <div class="play-icon">
              <svg width="20" height="20" fill="white" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </div>
          </div>
        </div>
        <div class="media-info">
          <div class="media-name">${escHtml(item.name)}</div>
          <div class="media-meta">${uploadedDate} · By ${escHtml(item.uploadedByName || "Unknown")}</div>
        </div>
        ${actionBtns}
      </div>`;
  }
  return `
    <div class="media-card" data-id="${item.id}" style="animation-delay:${idx * 40}ms">
      <img class="media-thumb" src="${item.url}" alt="${escHtml(item.name)}" loading="lazy">
      <div class="media-info">
        <div class="media-name">${escHtml(item.name)}</div>
        <div class="media-meta">${uploadedDate} · By ${escHtml(item.uploadedByName || "Unknown")}</div>
      </div>
      ${actionBtns}
    </div>`;
}
// ── Lightbox ──────────────────────────────────────────────
export function openLightbox(idx, mediaArr = null) {
  if (mediaArr) _filteredMedia = mediaArr;
  _lightboxIdx = idx;
  _lightboxOpen = true;
  lightbox.classList.add("open");
  document.body.style.overflow = "hidden";
  showLightboxItem(_lightboxIdx);
}
function showLightboxItem(idx) {
  const item = _filteredMedia[idx];
  if (!item) return;
  lbTitle.textContent = item.name;
  lbCounter.textContent = `${idx + 1} / ${_filteredMedia.length}`;
  lbImage.classList.remove("zoomed");
  if (item.type === "video") {
    lbImage.style.display = "none";
    lbVideo.style.display = "block";
    lbVideo.src = item.url;
    lbVideo.load();
  } else {
    lbVideo.style.display = "none";
    lbVideo.pause?.();
    lbVideo.src = "";
    lbImage.style.display = "block";
    lbImage.src = item.url;
    lbImage.alt = item.name;
  }
  lbPrev.style.display = _filteredMedia.length > 1 ? "flex" : "none";
  lbNext.style.display = _filteredMedia.length > 1 ? "flex" : "none";
}
function navigateLightbox(dir) {
  _lightboxIdx = (_lightboxIdx + dir + _filteredMedia.length) % _filteredMedia.length;
  showLightboxItem(_lightboxIdx);
}
export function closeLightbox() {
  _lightboxOpen = false;
  lightbox.classList.remove("open");
  document.body.style.overflow = "";
  lbVideo.pause?.();
  lbVideo.src = "";
}
// ── Download ──────────────────────────────────────────────
function downloadMedia(item) {
  const a = document.createElement("a");
  a.href = item.url;
  a.download = item.name;
  a.target = "_blank";
  a.click();
  showToast("Download started!", "success");
}
// ── Delete ────────────────────────────────────────────────
async function handleDeleteMedia(item, cardEl) {
  if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
  cardEl.style.opacity = "0.4";
  cardEl.style.pointerEvents = "none";
  try {
    await deleteFile(item.storagePath);
    await deleteMedia(item.id, item.albumId);
    showToast("Media deleted.", "success");
  } catch (err) {
    cardEl.style.opacity = "";
    cardEl.style.pointerEvents = "";
    showToast("Delete failed: " + err.message, "error");
  }
}
// ── Skeleton loaders ──────────────────────────────────────
export function showSkeletons(container, count = 8) {
  if (!container) return;
  container.innerHTML = Array.from({ length: count }, () =>
    `<div class="skeleton skeleton-card"></div>`
  ).join("");
}
// ── Albums grid ───────────────────────────────────────────
export function renderAlbums(albums, container, onAlbumClick, onNewAlbum) {
  if (!container) return;
  container.innerHTML = `
    <div class="album-new-card album-card glass" id="new-album-btn">
      <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      <span>New Album</span>
    </div>
    ${albums.map(a => createAlbumCardHTML(a)).join("")}
  `;
  document.getElementById("new-album-btn")?.addEventListener("click", onNewAlbum);
  container.querySelectorAll(".album-card[data-id]").forEach(card => {
    card.addEventListener("click", () => onAlbumClick(card.dataset.id));
  });
}
function createAlbumCardHTML(album) {
  const thumbs = album.thumbs || [];
  let thumbHTML;
  if (thumbs.length >= 4) {
    thumbHTML = `<div class="album-thumb-grid">${thumbs.slice(0,4).map(url =>
      `<img class="album-thumb-img" src="${url}" loading="lazy">`).join("")}</div>`;
  } else if (thumbs.length > 0) {
    thumbHTML = `<img class="media-thumb" src="${thumbs[0]}" loading="lazy" style="height:160px;object-fit:cover">`;
  } else {
    thumbHTML = `<div class="album-thumb-placeholder">
      <svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="1" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
    </div>`;
  }
  return `
    <div class="album-card glass" data-id="${album.id}">
      ${thumbHTML}
      <div class="album-body">
        <div class="album-name">${escHtml(album.name)}</div>
        <div class="album-count">${album.mediaCount || 0} item${album.mediaCount === 1 ? "" : "s"}</div>
      </div>
    </div>`;
}
// ── Utility ───────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}