import {
  addLink,
  createFolderFromLinks,
  deleteItem,
  dissolveFolder,
  extractLinkFromFolder,
  findItemLocation,
  getActiveGroup,
  getFolders,
  isSafeRasterDataUrl,
  loadState,
  moveLinkToFolder,
  normalizeHttpUrl,
  renameFolder,
  reorderInFolder,
  reorderItem,
  resizeIconFile,
  restoreGroupItems,
  updateLink,
} from "./store.js";
import { createMiniIcon, getInitialLetter, renderGrid } from "./grid.js";
import { createFolderController } from "./folder.js";
import { attachDragController } from "./drag.js";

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
  menuOpenFolderBtn: document.getElementById("menuOpenFolderBtn"),
  menuRenameFolderBtn: document.getElementById("menuRenameFolderBtn"),
  menuEditBtn: document.getElementById("menuEditBtn"),
  menuMoveLeftBtn: document.getElementById("menuMoveLeftBtn"),
  menuMoveRightBtn: document.getElementById("menuMoveRightBtn"),
  menuCreateFolderBtn: document.getElementById("menuCreateFolderBtn"),
  menuMoveToFolderBtn: document.getElementById("menuMoveToFolderBtn"),
  menuExtractBtn: document.getElementById("menuExtractBtn"),
  menuDissolveFolderBtn: document.getElementById("menuDissolveFolderBtn"),
  menuDeleteBtn: document.getElementById("menuDeleteBtn"),

  folderDialog: document.getElementById("folderDialog"),
  folderTitleInput: document.getElementById("folderTitleInput"),
  folderGrid: document.getElementById("folderGrid"),
  closeFolderBtn: document.getElementById("closeFolderBtn"),

  pickerDialog: document.getElementById("pickerDialog"),
  pickerTitle: document.getElementById("pickerTitle"),
  pickerList: document.getElementById("pickerList"),
  cancelPickerBtn: document.getElementById("cancelPickerBtn"),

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
let activeMenuContext = null;
let activeMenuTrigger = null;
let editingItemId = null;
let draftIconDataUrl = null;
let dialogReturnFocus = null;
let pickerReturnFocus = null;
let lastUndoSnapshot = null;
let snackbarTimerId = null;
let snackbarPaused = false;
let isSaving = false;

const folderController = createFolderController(
  {
    dialog: elements.folderDialog,
    titleInput: elements.folderTitleInput,
    grid: elements.folderGrid,
    closeBtn: elements.closeFolderBtn,
  },
  {
    onOpenMenu: openTileMenu,
    onRename: async (folderId, newTitle) => {
      try {
        const result = await renameFolder(appState, folderId, newTitle);
        appState = result.state;
        renderView();
        return result.title;
      } catch (error) {
        showErrorState(
          `Tidak bisa mengganti nama folder. ${error instanceof Error ? error.message : ""}`.trim()
        );
        return null;
      }
    },
  }
);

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

function mountInTopLayer(element) {
  const host = folderController.isOpen() ? elements.folderDialog : document.body;
  if (element.parentNode !== host) {
    host.appendChild(element);
  }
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

function syncOpenFolder() {
  if (!folderController.isOpen()) {
    return;
  }
  const openId = folderController.getOpenFolderId();
  const folder = getActiveGroup(appState).items.find(
    (item) => item.type === "folder" && item.id === openId
  );
  if (!folder) {
    folderController.close();
    return;
  }
  folderController.render(folder);
}

function renderView() {
  const group = getActiveGroup(appState);

  elements.loadingState.hidden = true;
  elements.errorState.hidden = true;

  if (group.items.length === 0) {
    elements.shortcutGrid.hidden = true;
    elements.shortcutGrid.replaceChildren();
    elements.emptyState.hidden = false;
    if (folderController.isOpen()) {
      folderController.close();
    }
    return;
  }

  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = false;
  renderGrid(elements.shortcutGrid, group.items, {
    onAdd: (triggerEl) => openAddDialog(triggerEl || elements.emptyAddBtn),
    onOpenFolder: (folder, triggerEl) => folderController.open(folder, triggerEl, false),
    onOpenMenu: openTileMenu,
  });
  syncOpenFolder();
}

function showErrorState(message) {
  elements.loadingState.hidden = true;
  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = true;
  elements.errorMessage.textContent = message;
  elements.errorState.hidden = false;
}

function focusTileById(itemId, selector = ".tile-menu-btn") {
  const scope = folderController.isOpen() ? elements.folderGrid : elements.shortcutGrid;
  const escapedId = CSS.escape(itemId);
  const el =
    scope.querySelector(`.tile-item[data-id="${escapedId}"] ${selector}`) ||
    elements.shortcutGrid.querySelector(`.tile-item[data-id="${escapedId}"] ${selector}`) ||
    elements.shortcutGrid.querySelector(".tile-link, .tile-folder, .tile-add") ||
    elements.emptyAddBtn;
  if (el && el.isConnected) {
    el.focus();
  }
}

function getAllMenuButtons() {
  return [
    elements.menuOpenFolderBtn,
    elements.menuRenameFolderBtn,
    elements.menuEditBtn,
    elements.menuMoveLeftBtn,
    elements.menuMoveRightBtn,
    elements.menuCreateFolderBtn,
    elements.menuMoveToFolderBtn,
    elements.menuExtractBtn,
    elements.menuDissolveFolderBtn,
    elements.menuDeleteBtn,
  ];
}

function getNavigableMenuButtons() {
  return getAllMenuButtons().filter((btn) => !btn.hidden && !btn.disabled);
}

function closeTileMenu(restoreFocus = false) {
  if (elements.tileMenu.hidden) {
    return;
  }
  elements.tileMenu.hidden = true;
  if (elements.tileMenu.parentNode !== document.body) {
    document.body.appendChild(elements.tileMenu);
  }
  if (activeMenuTrigger) {
    activeMenuTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && activeMenuTrigger.isConnected) {
      activeMenuTrigger.focus();
    }
  }
  activeMenuContext = null;
  activeMenuTrigger = null;
}

function configureMenuItems(item, folderId) {
  const location = findItemLocation(appState, item.id);
  const isFolder = item.type === "folder";
  const inFolder = folderId !== null;
  const listLength = inFolder && location && location.folder
    ? location.folder.items.length
    : getActiveGroup(appState).items.length;
  const index = location ? location.index : 0;

  const otherTopLinks = getActiveGroup(appState).items.filter(
    (entry) => entry.type === "link" && entry.id !== item.id
  );
  const availableFolders = getFolders(appState).filter((folder) => folder.id !== folderId);

  elements.menuOpenFolderBtn.hidden = !isFolder;
  elements.menuRenameFolderBtn.hidden = !isFolder;
  elements.menuEditBtn.hidden = isFolder;
  elements.menuMoveLeftBtn.hidden = false;
  elements.menuMoveRightBtn.hidden = false;
  elements.menuMoveLeftBtn.disabled = index <= 0;
  elements.menuMoveRightBtn.disabled = index >= listLength - 1;
  elements.menuCreateFolderBtn.hidden = isFolder || inFolder || otherTopLinks.length === 0;
  elements.menuMoveToFolderBtn.hidden = isFolder || availableFolders.length === 0;
  elements.menuExtractBtn.hidden = isFolder || !inFolder;
  elements.menuDissolveFolderBtn.hidden = !isFolder;
  elements.menuDeleteBtn.hidden = false;
  elements.menuDeleteBtn.querySelector("span").textContent = isFolder ? "Hapus folder" : "Hapus";
  elements.tileMenu.setAttribute("aria-label", isFolder ? `Opsi folder ${item.title}` : `Opsi pintasan ${item.title}`);
}

function openTileMenu(item, point, triggerEl, folderId = null) {
  if (activeMenuTrigger === triggerEl && !elements.tileMenu.hidden) {
    closeTileMenu(false);
    return;
  }
  closeTileMenu(false);

  activeMenuContext = { item, folderId };
  activeMenuTrigger = triggerEl;
  if (activeMenuTrigger) {
    activeMenuTrigger.setAttribute("aria-expanded", "true");
  }

  configureMenuItems(item, folderId);
  mountInTopLayer(elements.tileMenu);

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

  const first = getNavigableMenuButtons()[0];
  if (first) {
    first.focus();
  }
}

function openPickerDialog(title, entries, triggerEl, onSelect) {
  pickerReturnFocus = triggerEl || document.activeElement;
  elements.pickerTitle.textContent = title;
  const fragment = document.createDocumentFragment();

  for (const entry of entries) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "picker-item";

    if (entry.type === "folder") {
      const iconBox = document.createElement("span");
      iconBox.className = "folder-mini folder-mini--initial";
      iconBox.setAttribute("aria-hidden", "true");
      const letter = document.createElement("span");
      letter.className = "folder-mini__letter";
      letter.textContent = getInitialLetter(entry.title, "");
      iconBox.appendChild(letter);
      btn.appendChild(iconBox);
    } else {
      btn.appendChild(createMiniIcon(entry));
    }

    const label = document.createElement("span");
    label.className = "picker-item__label";
    label.textContent = entry.title;
    btn.appendChild(label);

    btn.addEventListener("click", async () => {
      pickerReturnFocus = null;
      elements.pickerDialog.close();
      await onSelect(entry);
    });

    li.appendChild(btn);
    fragment.appendChild(li);
  }

  elements.pickerList.replaceChildren(fragment);
  elements.pickerDialog.showModal();
  const firstBtn = elements.pickerList.querySelector(".picker-item");
  if (firstBtn) {
    firstBtn.focus();
  }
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
  if (elements.snackbar.parentNode !== document.body) {
    document.body.appendChild(elements.snackbar);
  }
  lastUndoSnapshot = null;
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

function showUndoSnackbar(message, snapshot) {
  lastUndoSnapshot = snapshot;
  elements.snackbarMessage.textContent = message;
  elements.snackbarUndoBtn.hidden = !snapshot;
  mountInTopLayer(elements.snackbar);
  elements.snackbar.hidden = false;
  scheduleSnackbarHide();
}

async function handleDelete(item) {
  closeTileMenu(false);
  try {
    const result = await deleteItem(appState, item.id);
    appState = result.state;
    const dissolvedOpen =
      result.dissolvedFolderId &&
      folderController.isOpen() &&
      folderController.getOpenFolderId() === result.dissolvedFolderId;
    if (dissolvedOpen) {
      folderController.close();
    }
    renderView();
    if (result.snapshot) {
      const label = item.type === "folder" ? `Folder "${item.title}" dihapus.` : `"${item.title}" dihapus.`;
      showUndoSnackbar(label, result.snapshot);
    }
    const focusScope = folderController.isOpen() ? elements.folderGrid : elements.shortcutGrid;
    const nextFocus =
      focusScope.querySelector(".tile-link, .tile-folder, .tile-add") || elements.emptyAddBtn;
    nextFocus.focus();
  } catch (error) {
    showErrorState(
      `Tidak bisa menyimpan perubahan ke penyimpanan lokal. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleUndo() {
  if (!lastUndoSnapshot) {
    hideSnackbar();
    return;
  }
  const snapshot = lastUndoSnapshot;
  hideSnackbar();
  try {
    appState = await restoreGroupItems(appState, snapshot);
    renderView();
  } catch (error) {
    showErrorState(
      `Gagal mengurungkan penghapusan. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleShift(item, folderId, delta) {
  closeTileMenu(false);
  const location = findItemLocation(appState, item.id);
  if (!location) {
    return;
  }
  try {
    if (folderId) {
      const targetIndex = delta < 0 ? location.index - 1 : location.index + 2;
      appState = await reorderInFolder(appState, folderId, item.id, targetIndex);
    } else {
      const targetIndex = delta < 0 ? location.index - 1 : location.index + 2;
      appState = await reorderItem(appState, item.id, targetIndex);
    }
    renderView();
    focusTileById(item.id, ".tile-menu-btn");
  } catch (error) {
    showErrorState(
      `Gagal memindahkan posisi pintasan. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleCreateFolder(sourceId, targetId, openAfter = false) {
  try {
    const result = await createFolderFromLinks(appState, sourceId, targetId, "Folder");
    appState = result.state;
    renderView();
    if (result.folder && openAfter) {
      const escaped = CSS.escape(result.folder.id);
      const trigger = elements.shortcutGrid.querySelector(`.tile-item[data-id="${escaped}"] .tile-folder`);
      folderController.open(result.folder, trigger, true);
    } else if (result.folder) {
      focusTileById(result.folder.id, ".tile-folder");
    }
  } catch (error) {
    showErrorState(
      `Gagal membuat folder. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleMoveToFolder(linkId, folderId) {
  try {
    appState = await moveLinkToFolder(appState, linkId, folderId);
    renderView();
    focusTileById(folderId, ".tile-folder");
  } catch (error) {
    showErrorState(
      `Gagal memindahkan pintasan ke folder. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleExtractFromFolder(folderId, linkId, targetGridIndex) {
  try {
    const result = await extractLinkFromFolder(appState, folderId, linkId, targetGridIndex);
    appState = result.state;
    if (result.dissolved && folderController.getOpenFolderId() === folderId) {
      folderController.close();
    }
    renderView();
    if (result.dissolved) {
      focusTileById(linkId, ".tile-link");
    } else {
      const firstInFolder = elements.folderGrid.querySelector(".tile-link");
      if (firstInFolder) {
        firstInFolder.focus();
      }
    }
  } catch (error) {
    showErrorState(
      `Gagal mengeluarkan pintasan dari folder. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleDissolveFolder(folder) {
  closeTileMenu(false);
  const firstChildId = folder.items[0] ? folder.items[0].id : null;
  try {
    appState = await dissolveFolder(appState, folder.id);
    if (folderController.getOpenFolderId() === folder.id) {
      folderController.close();
    }
    renderView();
    if (firstChildId) {
      focusTileById(firstChildId, ".tile-link");
    }
  } catch (error) {
    showErrorState(
      `Gagal membubarkan folder. ${error instanceof Error ? error.message : ""}`.trim()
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

attachDragController({
  gridEl: elements.shortcutGrid,
  folderDialogEl: elements.folderDialog,
  folderGridEl: elements.folderGrid,
  onDragStart: () => closeTileMenu(false),
  onReorder: async (draggedId, targetIndex) => {
    try {
      appState = await reorderItem(appState, draggedId, targetIndex);
      renderView();
    } catch (error) {
      showErrorState(`Gagal mengurutkan pintasan. ${error instanceof Error ? error.message : ""}`.trim());
    }
  },
  onReorderInFolder: async (folderId, draggedId, targetIndex) => {
    try {
      appState = await reorderInFolder(appState, folderId, draggedId, targetIndex);
      renderView();
    } catch (error) {
      showErrorState(`Gagal mengurutkan isi folder. ${error instanceof Error ? error.message : ""}`.trim());
    }
  },
  onCreateFolder: (sourceId, targetId) => handleCreateFolder(sourceId, targetId, false),
  onMoveToFolder: handleMoveToFolder,
  onExtractFromFolder: handleExtractFromFolder,
});

elements.emptyAddBtn.addEventListener("click", () => openAddDialog(elements.emptyAddBtn));
elements.retryBtn.addEventListener("click", init);

elements.menuOpenFolderBtn.addEventListener("click", () => {
  if (activeMenuContext && activeMenuContext.item.type === "folder") {
    const { item } = activeMenuContext;
    const trigger = activeMenuTrigger;
    closeTileMenu(false);
    folderController.open(item, trigger, false);
  }
});

elements.menuRenameFolderBtn.addEventListener("click", () => {
  if (activeMenuContext && activeMenuContext.item.type === "folder") {
    const { item } = activeMenuContext;
    const trigger = activeMenuTrigger;
    closeTileMenu(false);
    folderController.open(item, trigger, true);
  }
});

elements.menuEditBtn.addEventListener("click", () => {
  if (activeMenuContext && activeMenuContext.item.type === "link") {
    openEditDialog(activeMenuContext.item, activeMenuTrigger);
  }
});

elements.menuMoveLeftBtn.addEventListener("click", () => {
  if (activeMenuContext) {
    handleShift(activeMenuContext.item, activeMenuContext.folderId, -1);
  }
});

elements.menuMoveRightBtn.addEventListener("click", () => {
  if (activeMenuContext) {
    handleShift(activeMenuContext.item, activeMenuContext.folderId, 1);
  }
});

elements.menuCreateFolderBtn.addEventListener("click", () => {
  if (!activeMenuContext || activeMenuContext.item.type !== "link") {
    return;
  }
  const source = activeMenuContext.item;
  const trigger = activeMenuTrigger;
  closeTileMenu(false);
  const candidates = getActiveGroup(appState).items.filter(
    (entry) => entry.type === "link" && entry.id !== source.id
  );
  openPickerDialog("Gabungkan ke folder dengan", candidates, trigger, (target) =>
    handleCreateFolder(source.id, target.id, true)
  );
});

elements.menuMoveToFolderBtn.addEventListener("click", () => {
  if (!activeMenuContext || activeMenuContext.item.type !== "link") {
    return;
  }
  const source = activeMenuContext.item;
  const trigger = activeMenuTrigger;
  const currentFolderId = activeMenuContext.folderId;
  closeTileMenu(false);
  const folders = getFolders(appState).filter((folder) => folder.id !== currentFolderId);
  openPickerDialog("Masukkan ke folder", folders, trigger, (folder) =>
    handleMoveToFolder(source.id, folder.id)
  );
});

elements.menuExtractBtn.addEventListener("click", () => {
  if (activeMenuContext && activeMenuContext.folderId) {
    const { item, folderId } = activeMenuContext;
    closeTileMenu(false);
    handleExtractFromFolder(folderId, item.id);
  }
});

elements.menuDissolveFolderBtn.addEventListener("click", () => {
  if (activeMenuContext && activeMenuContext.item.type === "folder") {
    handleDissolveFolder(activeMenuContext.item);
  }
});

elements.menuDeleteBtn.addEventListener("click", () => {
  if (activeMenuContext) {
    handleDelete(activeMenuContext.item);
  }
});

elements.tileMenu.addEventListener("keydown", (event) => {
  const items = getNavigableMenuButtons();
  if (items.length === 0) {
    return;
  }
  const currentIndex = items.indexOf(document.activeElement);

  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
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

elements.cancelPickerBtn.addEventListener("click", () => elements.pickerDialog.close());
elements.pickerDialog.addEventListener("click", (event) => {
  if (event.target === elements.pickerDialog) {
    elements.pickerDialog.close();
  }
});
elements.pickerDialog.addEventListener("close", () => {
  if (pickerReturnFocus && pickerReturnFocus.isConnected) {
    pickerReturnFocus.focus();
  }
  pickerReturnFocus = null;
});

elements.folderDialog.addEventListener("close", () => {
  closeTileMenu(false);
  if (elements.snackbar.parentNode !== document.body) {
    document.body.appendChild(elements.snackbar);
  }
});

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
