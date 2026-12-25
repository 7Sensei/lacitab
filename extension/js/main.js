import {
  addLink,
  deleteLink,
  getActiveGroup,
  isSafeRasterDataUrl,
  loadState,
  normalizeHttpUrl,
  resizeIconFile,
  restoreLink,
  updateLink,
} from "./store.js";
import { getInitialLetter, renderGrid } from "./grid.js";

const SNACKBAR_DURATION_MS = 8000;

const elements = {
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  retryBtn: document.getElementById("retryBtn"),
  loadingState: document.getElementById("loadingState"),
  errorState: document.getElementById("errorState"),
  errorMessage: document.getElementById("errorMessage"),
  emptyState: document.getElementById("emptyState"),
  shortcutGrid: document.getElementById("shortcutGrid"),

  tileMenu: document.getElementById("tileMenu"),
  menuEditBtn: document.getElementById("menuEditBtn"),
  menuDeleteBtn: document.getElementById("menuDeleteBtn"),

  dialog: document.getElementById("shortcutDialog"),
  dialogTitle: document.getElementById("dialogTitle"),
  form: document.getElementById("shortcutForm"),
  titleInput: document.getElementById("shortcutTitleInput"),
  urlInput: document.getElementById("shortcutUrlInput"),
  iconInput: document.getElementById("shortcutIconInput"),
  iconPreview: document.getElementById("iconPreview"),
  clearIconBtn: document.getElementById("clearIconBtn"),
  titleError: document.getElementById("titleError"),
  urlError: document.getElementById("urlError"),
  iconError: document.getElementById("iconError"),
  formError: document.getElementById("formError"),
  cancelDialogBtn: document.getElementById("cancelDialogBtn"),
  saveDialogBtn: document.getElementById("saveDialogBtn"),

  snackbar: document.getElementById("snackbar"),
  snackbarMessage: document.getElementById("snackbarMessage"),
  snackbarUndoBtn: document.getElementById("snackbarUndoBtn"),
};

let appState = null;
let activeMenuItem = null;
let activeMenuTrigger = null;
let editingItemId = null;
let draftIconDataUrl = null;
let dialogReturnFocus = null;
let lastRemoved = null;
let snackbarTimerId = null;
let snackbarPaused = false;
let isSaving = false;

function setFieldError(inputEl, errorEl, message) {
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (inputEl) {
      inputEl.setAttribute("aria-invalid", "true");
    }
    return;
  }
  errorEl.textContent = "";
  errorEl.hidden = true;
  if (inputEl) {
    inputEl.removeAttribute("aria-invalid");
  }
}

function clearAllErrors() {
  setFieldError(elements.titleInput, elements.titleError, "");
  setFieldError(elements.urlInput, elements.urlError, "");
  setFieldError(elements.iconInput, elements.iconError, "");
  setFieldError(null, elements.formError, "");
}

function renderIconPreview() {
  elements.iconPreview.replaceChildren();
  if (isSafeRasterDataUrl(draftIconDataUrl)) {
    const img = document.createElement("img");
    img.className = "icon-preview__img";
    img.src = draftIconDataUrl;
    img.alt = "";
    img.width = 48;
    img.height = 48;
    elements.iconPreview.appendChild(img);
    elements.clearIconBtn.hidden = false;
    return;
  }

  const letter = document.createElement("span");
  letter.className = "icon-preview__letter";
  letter.textContent = getInitialLetter(elements.titleInput.value, elements.urlInput.value);
  elements.iconPreview.appendChild(letter);
  elements.clearIconBtn.hidden = true;
}

function renderView() {
  const group = getActiveGroup(appState);
  const linkItems = group.items.filter((item) => item.type === "link");

  elements.loadingState.hidden = true;
  elements.errorState.hidden = true;

  if (linkItems.length === 0) {
    elements.shortcutGrid.hidden = true;
    elements.shortcutGrid.replaceChildren();
    elements.emptyState.hidden = false;
    return;
  }

  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = false;
  renderGrid(elements.shortcutGrid, linkItems, {
    onAdd: (triggerEl) => openAddDialog(triggerEl || elements.emptyAddBtn),
    onOpenMenu: openTileMenu,
  });
}

function showErrorState(message) {
  elements.loadingState.hidden = true;
  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = true;
  elements.errorMessage.textContent = message;
  elements.errorState.hidden = false;
}

function getMenuItems() {
  return [elements.menuEditBtn, elements.menuDeleteBtn];
}

function closeTileMenu(restoreFocus = false) {
  if (elements.tileMenu.hidden) {
    return;
  }
  elements.tileMenu.hidden = true;
  if (activeMenuTrigger) {
    activeMenuTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && activeMenuTrigger.isConnected) {
      activeMenuTrigger.focus();
    }
  }
  activeMenuItem = null;
  activeMenuTrigger = null;
}

function openTileMenu(item, point, triggerEl) {
  if (activeMenuTrigger === triggerEl && !elements.tileMenu.hidden) {
    closeTileMenu(false);
    return;
  }
  closeTileMenu(false);

  activeMenuItem = item;
  activeMenuTrigger = triggerEl;
  if (activeMenuTrigger) {
    activeMenuTrigger.setAttribute("aria-expanded", "true");
  }

  const menu = elements.tileMenu;
  menu.hidden = false;
  menu.style.left = "0px";
  menu.style.top = "0px";

  const rect = menu.getBoundingClientRect();
  const margin = 8;
  const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
  const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
  const left = Math.min(Math.max(margin, point.x - rect.width), maxLeft);
  const top = Math.min(Math.max(margin, point.y), maxTop);

  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  elements.menuEditBtn.focus();
}

function openAddDialog(triggerEl) {
  closeTileMenu(false);
  editingItemId = null;
  draftIconDataUrl = null;
  dialogReturnFocus = triggerEl || document.activeElement;
  elements.dialogTitle.textContent = "Tambah pintasan";
  elements.titleInput.value = "";
  elements.urlInput.value = "";
  elements.iconInput.value = "";
  clearAllErrors();
  renderIconPreview();
  elements.dialog.showModal();
  elements.titleInput.focus();
}

function openEditDialog(item, triggerEl) {
  closeTileMenu(false);
  editingItemId = item.id;
  draftIconDataUrl = isSafeRasterDataUrl(item.icon) ? item.icon : null;
  dialogReturnFocus = triggerEl || document.activeElement;
  elements.dialogTitle.textContent = "Ubah pintasan";
  elements.titleInput.value = item.title;
  elements.urlInput.value = item.url;
  elements.iconInput.value = "";
  clearAllErrors();
  renderIconPreview();
  elements.dialog.showModal();
  elements.titleInput.focus();
}

function closeDialog() {
  if (elements.dialog.open) {
    elements.dialog.close();
  }
}

function clearSnackbarTimer() {
  if (snackbarTimerId !== null) {
    window.clearTimeout(snackbarTimerId);
    snackbarTimerId = null;
  }
}

function hideSnackbar() {
  clearSnackbarTimer();
  elements.snackbar.hidden = true;
  lastRemoved = null;
}

function scheduleSnackbarHide() {
  clearSnackbarTimer();
  if (snackbarPaused) {
    return;
  }
  snackbarTimerId = window.setTimeout(() => {
    hideSnackbar();
  }, SNACKBAR_DURATION_MS);
}

function showUndoSnackbar(message, removed) {
  lastRemoved = removed;
  elements.snackbarMessage.textContent = message;
  elements.snackbar.hidden = false;
  scheduleSnackbarHide();
}

async function handleDelete(item) {
  closeTileMenu(false);
  try {
    const result = await deleteLink(appState, item.id);
    appState = result.state;
    renderView();
    if (result.removed) {
      showUndoSnackbar(`"${item.title}" dihapus.`, result.removed);
    }
    const nextFocus =
      elements.shortcutGrid.querySelector(".tile-link, .tile-add") || elements.emptyAddBtn;
    nextFocus.focus();
  } catch (error) {
    showErrorState(
      `Tidak bisa menyimpan perubahan ke penyimpanan lokal. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleUndo() {
  if (!lastRemoved) {
    hideSnackbar();
    return;
  }
  const toRestore = lastRemoved;
  hideSnackbar();
  try {
    appState = await restoreLink(appState, toRestore);
    renderView();
  } catch (error) {
    showErrorState(
      `Gagal mengurungkan penghapusan. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleIconChange() {
  setFieldError(elements.iconInput, elements.iconError, "");
  const file = elements.iconInput.files && elements.iconInput.files[0];
  if (!file) {
    return;
  }

  try {
    draftIconDataUrl = await resizeIconFile(file);
    renderIconPreview();
  } catch (error) {
    elements.iconInput.value = "";
    setFieldError(
      elements.iconInput,
      elements.iconError,
      error instanceof Error ? error.message : "Gambar tidak bisa dipakai."
    );
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  if (isSaving) {
    return;
  }

  clearAllErrors();
  const title = elements.titleInput.value.trim();
  const urlResult = normalizeHttpUrl(elements.urlInput.value);

  let hasError = false;
  if (!title) {
    setFieldError(elements.titleInput, elements.titleError, "Nama pintasan wajib diisi.");
    hasError = true;
  }
  if (!urlResult.ok) {
    setFieldError(elements.urlInput, elements.urlError, urlResult.error);
    hasError = true;
  }
  if (hasError) {
    if (!title) {
      elements.titleInput.focus();
    } else {
      elements.urlInput.focus();
    }
    return;
  }

  isSaving = true;
  elements.saveDialogBtn.disabled = true;
  elements.saveDialogBtn.textContent = "Menyimpan...";

  try {
    const payload = {
      title,
      url: urlResult.url,
      icon: draftIconDataUrl,
    };
    if (editingItemId) {
      const result = await updateLink(appState, editingItemId, payload);
      appState = result.state;
    } else {
      const result = await addLink(appState, payload);
      appState = result.state;
    }
    closeDialog();
    renderView();
  } catch {
    setFieldError(null, elements.formError, "Gagal menyimpan pintasan. Coba lagi.");
  } finally {
    isSaving = false;
    elements.saveDialogBtn.disabled = false;
    elements.saveDialogBtn.textContent = "Simpan";
  }
}

async function init() {
  elements.loadingState.hidden = false;
  elements.errorState.hidden = true;
  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = true;

  try {
    appState = await loadState();
    renderView();
  } catch {
    showErrorState("Penyimpanan lokal tidak bisa dibaca. Coba muat ulang halaman.");
  }
}

elements.emptyAddBtn.addEventListener("click", () => openAddDialog(elements.emptyAddBtn));
elements.retryBtn.addEventListener("click", init);

elements.menuEditBtn.addEventListener("click", () => {
  if (activeMenuItem) {
    openEditDialog(activeMenuItem, activeMenuTrigger);
  }
});

elements.menuDeleteBtn.addEventListener("click", () => {
  if (activeMenuItem) {
    handleDelete(activeMenuItem);
  }
});

elements.tileMenu.addEventListener("keydown", (event) => {
  const items = getMenuItems();
  const currentIndex = items.indexOf(document.activeElement);

  if (event.key === "Escape") {
    event.preventDefault();
    closeTileMenu(true);
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    items[(currentIndex + 1 + items.length) % items.length].focus();
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    items[(currentIndex - 1 + items.length) % items.length].focus();
    return;
  }
  if (event.key === "Home") {
    event.preventDefault();
    items[0].focus();
    return;
  }
  if (event.key === "End") {
    event.preventDefault();
    items[items.length - 1].focus();
    return;
  }
  if (event.key === "Tab") {
    closeTileMenu(false);
  }
});

document.addEventListener("click", (event) => {
  if (!elements.tileMenu.hidden && !elements.tileMenu.contains(event.target)) {
    closeTileMenu(false);
  }
});

window.addEventListener("resize", () => closeTileMenu(false));
window.addEventListener("scroll", () => closeTileMenu(false), { passive: true });

elements.form.addEventListener("submit", handleFormSubmit);
elements.titleInput.addEventListener("input", () => {
  setFieldError(elements.titleInput, elements.titleError, "");
  if (!draftIconDataUrl) {
    renderIconPreview();
  }
});
elements.urlInput.addEventListener("input", () => {
  setFieldError(elements.urlInput, elements.urlError, "");
  if (!draftIconDataUrl) {
    renderIconPreview();
  }
});
elements.iconInput.addEventListener("change", handleIconChange);
elements.clearIconBtn.addEventListener("click", () => {
  draftIconDataUrl = null;
  elements.iconInput.value = "";
  setFieldError(elements.iconInput, elements.iconError, "");
  renderIconPreview();
});

elements.cancelDialogBtn.addEventListener("click", closeDialog);
elements.dialog.addEventListener("click", (event) => {
  if (event.target === elements.dialog) {
    closeDialog();
  }
});
elements.dialog.addEventListener("close", () => {
  if (dialogReturnFocus && dialogReturnFocus.isConnected) {
    dialogReturnFocus.focus();
  }
  dialogReturnFocus = null;
});

elements.snackbarUndoBtn.addEventListener("click", handleUndo);
elements.snackbar.addEventListener("mouseenter", () => {
  snackbarPaused = true;
  clearSnackbarTimer();
});
elements.snackbar.addEventListener("mouseleave", () => {
  snackbarPaused = false;
  if (!elements.snackbar.hidden) {
    scheduleSnackbarHide();
  }
});
elements.snackbar.addEventListener("focusin", () => {
  snackbarPaused = true;
  clearSnackbarTimer();
});
elements.snackbar.addEventListener("focusout", () => {
  snackbarPaused = false;
  if (!elements.snackbar.hidden) {
    scheduleSnackbarHide();
  }
});

init();
