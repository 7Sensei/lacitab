import {
  addGroup,
  addLink,
  addLinksBatch,
  createFolderFromLinks,
  deleteGroup,
  deleteItem,
  dissolveFolder,
  extractLinkFromFolder,
  findItemLocation,
  getActiveGroup,
  getFolders,
  isSafeRasterDataUrl,
  loadState,
  moveItemToGroup,
  moveLinkToFolder,
  normalizeHttpUrl,
  renameFolder,
  renameGroup,
  reorderInFolder,
  reorderItem,
  replaceAllState,
  resizeIconFile,
  restoreStateSnapshot,
  searchAllLinks,
  setActiveGroup,
  updateLink,
} from "./store.js";
import { createMiniIcon, getInitialLetter, renderGrid } from "./grid.js";
import { createFolderController } from "./folder.js";
import { attachDragController } from "./drag.js";
import {
  downloadBackupJson,
  fetchFirefoxBookmarks,
  fetchFirefoxTopSites,
  parseAndValidateBackupFile,
} from "./import.js";
import {
  DEFAULT_APPEARANCE,
  applyAppearance,
  applyWallpaper,
  loadAppearance,
  loadWallpaper,
  removeWallpaper,
  resizeWallpaperFile,
  saveAppearance,
  saveWallpaper,
} from "./theme.js";
import {
  animateOverlayEnter,
  animateOverlayExit,
  captureTileRects,
  closeDialogAnimated,
  openDialogAnimated,
  playFlip,
} from "./motion.js";

const SNACKBAR_DURATION_MS = 8000;

const elements = {
  wallpaperLayer: document.getElementById("wallpaperLayer"),
  wallpaperImage: document.getElementById("wallpaperImage"),
  searchForm: document.getElementById("searchForm"),
  searchInput: document.getElementById("searchInput"),
  searchResults: document.getElementById("searchResults"),
  panelScroll: document.getElementById("panelScroll"),
  groupBar: document.getElementById("groupBar"),
  groupChips: document.getElementById("groupChips"),
  addGroupBtn: document.getElementById("addGroupBtn"),
  appMenuBtn: document.getElementById("appMenuBtn"),

  emptyAddBtn: document.getElementById("emptyAddBtn"),
  emptyImportBtn: document.getElementById("emptyImportBtn"),
  retryBtn: document.getElementById("retryBtn"),
  loadingState: document.getElementById("loadingState"),
  errorState: document.getElementById("errorState"),
  errorMessage: document.getElementById("errorMessage"),
  emptyState: document.getElementById("emptyState"),
  shortcutGrid: document.getElementById("shortcutGrid"),

  appMenu: document.getElementById("appMenu"),
  appAppearanceBtn: document.getElementById("appAppearanceBtn"),
  appRenameGroupBtn: document.getElementById("appRenameGroupBtn"),
  appDeleteGroupBtn: document.getElementById("appDeleteGroupBtn"),
  appImportTopSitesBtn: document.getElementById("appImportTopSitesBtn"),
  appImportBookmarksBtn: document.getElementById("appImportBookmarksBtn"),
  appExportJsonBtn: document.getElementById("appExportJsonBtn"),
  appImportJsonBtn: document.getElementById("appImportJsonBtn"),

  groupMenu: document.getElementById("groupMenu"),
  groupMenuRenameBtn: document.getElementById("groupMenuRenameBtn"),
  groupMenuDeleteBtn: document.getElementById("groupMenuDeleteBtn"),

  tileMenu: document.getElementById("tileMenu"),
  menuOpenFolderBtn: document.getElementById("menuOpenFolderBtn"),
  menuRenameFolderBtn: document.getElementById("menuRenameFolderBtn"),
  menuEditBtn: document.getElementById("menuEditBtn"),
  menuMoveLeftBtn: document.getElementById("menuMoveLeftBtn"),
  menuMoveRightBtn: document.getElementById("menuMoveRightBtn"),
  menuCreateFolderBtn: document.getElementById("menuCreateFolderBtn"),
  menuMoveToFolderBtn: document.getElementById("menuMoveToFolderBtn"),
  menuMoveToGroupBtn: document.getElementById("menuMoveToGroupBtn"),
  menuExtractBtn: document.getElementById("menuExtractBtn"),
  menuDissolveFolderBtn: document.getElementById("menuDissolveFolderBtn"),
  menuDeleteBtn: document.getElementById("menuDeleteBtn"),

  folderDialog: document.getElementById("folderDialog"),
  folderTitleInput: document.getElementById("folderTitleInput"),
  folderGrid: document.getElementById("folderGrid"),
  closeFolderBtn: document.getElementById("closeFolderBtn"),

  appearanceDialog: document.getElementById("appearanceDialog"),
  wallpaperFileInput: document.getElementById("wallpaperFileInput"),
  removeWallpaperBtn: document.getElementById("removeWallpaperBtn"),
  wallpaperError: document.getElementById("wallpaperError"),
  wallpaperDimInput: document.getElementById("wallpaperDimInput"),
  wallpaperDimValue: document.getElementById("wallpaperDimValue"),
  wallpaperBlurInput: document.getElementById("wallpaperBlurInput"),
  wallpaperBlurValue: document.getElementById("wallpaperBlurValue"),
  closeAppearanceBtn: document.getElementById("closeAppearanceBtn"),

  groupDialog: document.getElementById("groupDialog"),
  groupDialogTitle: document.getElementById("groupDialogTitle"),
  groupForm: document.getElementById("groupForm"),
  groupNameInput: document.getElementById("groupNameInput"),
  groupNameError: document.getElementById("groupNameError"),
  cancelGroupBtn: document.getElementById("cancelGroupBtn"),
  saveGroupBtn: document.getElementById("saveGroupBtn"),

  confirmImportDialog: document.getElementById("confirmImportDialog"),
  confirmImportMessage: document.getElementById("confirmImportMessage"),
  cancelImportBtn: document.getElementById("cancelImportBtn"),
  applyImportBtn: document.getElementById("applyImportBtn"),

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

  backupFileInput: document.getElementById("backupFileInput"),

  snackbar: document.getElementById("snackbar"),
  snackbarMessage: document.getElementById("snackbarMessage"),
  snackbarUndoBtn: document.getElementById("snackbarUndoBtn"),
};

let appState = null;
let appearanceState = { ...DEFAULT_APPEARANCE };
let hasWallpaper = false;
let activeMenuContext = null;
let activeMenuTrigger = null;
let activeGroupMenuId = null;
let activeGroupMenuTrigger = null;
let editingItemId = null;
let editingGroupId = null;
let draftIconDataUrl = null;
let dialogReturnFocus = null;
let groupDialogReturnFocus = null;
let pickerReturnFocus = null;
let pendingImportPayload = null;
let lastUndoSnapshot = null;
let snackbarTimerId = null;
let snackbarPaused = false;
let isSaving = false;
let searchMatches = [];
let activeSearchIndex = -1;

const folderController = createFolderController(
  {
    dialog: elements.folderDialog,
    titleInput: elements.folderTitleInput,
    grid: elements.folderGrid,
    closeBtn: elements.closeFolderBtn,
  },
  {
    onOpenMenu: openTileMenu,
    getFolderTileEl: (folderId) => {
      const escaped = CSS.escape(folderId);
      return elements.shortcutGrid.querySelector(`.tile-item[data-id="${escaped}"]`);
    },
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

function positionMenu(menuEl, point) {
  menuEl.hidden = false;
  menuEl.style.left = "0px";
  menuEl.style.top = "0px";

  const rect = menuEl.getBoundingClientRect();
  const margin = 8;
  const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
  const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
  const left = Math.min(Math.max(margin, point.x - rect.width), maxLeft);
  const top = Math.min(Math.max(margin, point.y), maxTop);

  menuEl.style.left = `${left}px`;
  menuEl.style.top = `${top}px`;
  animateOverlayEnter(menuEl);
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

function renderGroupChips() {
  const fragment = document.createDocumentFragment();
  for (const group of appState.groups) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "group-chip";
    btn.dataset.groupId = group.id;
    btn.setAttribute("aria-pressed", String(group.id === appState.activeGroupId));
    btn.textContent = group.name;

    btn.addEventListener("click", async () => {
      if (group.id === appState.activeGroupId) {
        return;
      }
      try {
        appState = await setActiveGroup(appState, group.id);
        renderView();
      } catch {
        showMessageSnackbar("Gagal berpindah grup.");
      }
    });

    btn.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      openGroupMenu(group.id, { x: event.clientX, y: event.clientY }, btn);
    });

    fragment.appendChild(btn);
  }
  elements.groupChips.replaceChildren(fragment);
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
  renderGroupChips();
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

function getNavigableButtons(menuEl) {
  return Array.from(menuEl.querySelectorAll('[role="menuitem"]')).filter(
    (btn) => !btn.hidden && !btn.disabled
  );
}

function closeAllMenus(restoreFocus = false) {
  closeTileMenu(restoreFocus);
  closeAppMenu(restoreFocus);
  closeGroupMenu(restoreFocus);
}

function closeAppMenu(restoreFocus = false) {
  if (elements.appMenu.hidden) {
    return;
  }
  elements.appMenuBtn.setAttribute("aria-expanded", "false");
  animateOverlayExit(elements.appMenu, () => {
    if (restoreFocus && elements.appMenuBtn.isConnected) {
      elements.appMenuBtn.focus();
    }
  });
}

function openAppMenu() {
  const wasOpen = !elements.appMenu.hidden;
  closeAllMenus(false);
  if (wasOpen) {
    return;
  }
  elements.appDeleteGroupBtn.disabled = appState.groups.length <= 1;
  elements.appMenuBtn.setAttribute("aria-expanded", "true");
  const rect = elements.appMenuBtn.getBoundingClientRect();
  positionMenu(elements.appMenu, { x: rect.right, y: rect.bottom + 4 });
  const first = getNavigableButtons(elements.appMenu)[0];
  if (first) {
    first.focus();
  }
}

function closeGroupMenu(restoreFocus = false) {
  if (elements.groupMenu.hidden) {
    return;
  }
  const trigger = activeGroupMenuTrigger;
  activeGroupMenuId = null;
  activeGroupMenuTrigger = null;
  animateOverlayExit(elements.groupMenu, () => {
    if (restoreFocus && trigger && trigger.isConnected) {
      trigger.focus();
    }
  });
}

function openGroupMenu(groupId, point, triggerEl) {
  closeAllMenus(false);
  activeGroupMenuId = groupId;
  activeGroupMenuTrigger = triggerEl;
  elements.groupMenuDeleteBtn.disabled = appState.groups.length <= 1;
  positionMenu(elements.groupMenu, point);
  const first = getNavigableButtons(elements.groupMenu)[0];
  if (first) {
    first.focus();
  }
}

function closeTileMenu(restoreFocus = false) {
  if (elements.tileMenu.hidden) {
    return;
  }
  const trigger = activeMenuTrigger;
  activeMenuContext = null;
  activeMenuTrigger = null;
  if (trigger) {
    trigger.setAttribute("aria-expanded", "false");
  }
  animateOverlayExit(elements.tileMenu, () => {
    if (elements.tileMenu.parentNode !== document.body) {
      document.body.appendChild(elements.tileMenu);
    }
    if (restoreFocus && trigger && trigger.isConnected) {
      trigger.focus();
    }
  });
}

function configureMenuItems(item, folderId) {
  const location = findItemLocation(appState, item.id);
  const isFolder = item.type === "folder";
  const inFolder = folderId !== null;
  const listLength =
    inFolder && location && location.folder
      ? location.folder.items.length
      : getActiveGroup(appState).items.length;
  const index = location ? location.index : 0;

  const otherTopLinks = getActiveGroup(appState).items.filter(
    (entry) => entry.type === "link" && entry.id !== item.id
  );
  const availableFolders = getFolders(appState).filter((folder) => folder.id !== folderId);
  const hasOtherGroups = appState.groups.length > 1;

  elements.menuOpenFolderBtn.hidden = !isFolder;
  elements.menuRenameFolderBtn.hidden = !isFolder;
  elements.menuEditBtn.hidden = isFolder;
  elements.menuMoveLeftBtn.hidden = false;
  elements.menuMoveRightBtn.hidden = false;
  elements.menuMoveLeftBtn.disabled = index <= 0;
  elements.menuMoveRightBtn.disabled = index >= listLength - 1;
  elements.menuCreateFolderBtn.hidden = isFolder || inFolder || otherTopLinks.length === 0;
  elements.menuMoveToFolderBtn.hidden = isFolder || availableFolders.length === 0;
  elements.menuMoveToGroupBtn.hidden = !hasOtherGroups;
  elements.menuExtractBtn.hidden = isFolder || !inFolder;
  elements.menuDissolveFolderBtn.hidden = !isFolder;
  elements.menuDeleteBtn.hidden = false;
  elements.menuDeleteBtn.querySelector("span").textContent = isFolder ? "Hapus folder" : "Hapus";
  elements.tileMenu.setAttribute(
    "aria-label",
    isFolder ? `Opsi folder ${item.title}` : `Opsi pintasan ${item.title}`
  );
}

function openTileMenu(item, point, triggerEl, folderId = null) {
  if (activeMenuTrigger === triggerEl && !elements.tileMenu.hidden) {
    closeTileMenu(false);
    return;
  }
  closeAllMenus(false);

  activeMenuContext = { item, folderId };
  activeMenuTrigger = triggerEl;
  if (activeMenuTrigger) {
    activeMenuTrigger.setAttribute("aria-expanded", "true");
  }

  configureMenuItems(item, folderId);
  mountInTopLayer(elements.tileMenu);
  positionMenu(elements.tileMenu, point);

  const first = getNavigableButtons(elements.tileMenu)[0];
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

    if (entry.type === "folder" || entry.isGroup) {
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
      closeDialogAnimated(elements.pickerDialog, {
        onClosed: () => onSelect(entry),
      });
    });

    li.appendChild(btn);
    fragment.appendChild(li);
  }

  elements.pickerList.replaceChildren(fragment);
  openDialogAnimated(elements.pickerDialog);
  const firstBtn = elements.pickerList.querySelector(".picker-item");
  if (firstBtn) {
    firstBtn.focus();
  }
}

function syncAppearanceControls() {
  for (const input of elements.appearanceDialog.querySelectorAll('input[name="appearanceMode"]')) {
    input.checked = input.value === appearanceState.mode;
  }
  for (const input of elements.appearanceDialog.querySelectorAll('input[name="appearanceLayout"]')) {
    input.checked = input.value === appearanceState.layout;
  }
  for (const input of elements.appearanceDialog.querySelectorAll('input[name="appearanceColor"]')) {
    input.checked = input.value === appearanceState.color;
  }
  elements.wallpaperDimInput.value = String(appearanceState.dim);
  elements.wallpaperDimValue.textContent = `${appearanceState.dim}%`;
  elements.wallpaperDimInput.disabled = !hasWallpaper;

  elements.wallpaperBlurInput.value = String(appearanceState.blur);
  elements.wallpaperBlurValue.textContent = `${appearanceState.blur}px`;
  elements.wallpaperBlurInput.disabled = !hasWallpaper;

  elements.removeWallpaperBtn.hidden = !hasWallpaper;
}

function openAppearanceDialog() {
  closeAllMenus(false);
  setFieldError(elements.wallpaperFileInput, elements.wallpaperError, "");
  syncAppearanceControls();
  openDialogAnimated(elements.appearanceDialog);
  const checkedMode = elements.appearanceDialog.querySelector('input[name="appearanceMode"]:checked');
  if (checkedMode) {
    checkedMode.focus();
  }
}

async function updateAppearance(patch) {
  const next = applyAppearance({ ...appearanceState, ...patch });
  appearanceState = next;
  syncAppearanceControls();
  try {
    await saveAppearance(next);
  } catch {
    showMessageSnackbar("Gagal menyimpan pengaturan tampilan.");
  }
}

async function handleWallpaperPicked() {
  setFieldError(elements.wallpaperFileInput, elements.wallpaperError, "");
  const file = elements.wallpaperFileInput.files && elements.wallpaperFileInput.files[0];
  elements.wallpaperFileInput.value = "";
  if (!file) {
    return;
  }

  try {
    const dataUrl = await resizeWallpaperFile(file);
    await saveWallpaper(dataUrl);
    hasWallpaper = applyWallpaper(dataUrl, elements.wallpaperLayer, elements.wallpaperImage);
    syncAppearanceControls();
  } catch (error) {
    setFieldError(
      elements.wallpaperFileInput,
      elements.wallpaperError,
      error instanceof Error ? error.message : "Gambar latar tidak bisa dipakai."
    );
  }
}

async function handleRemoveWallpaper() {
  setFieldError(elements.wallpaperFileInput, elements.wallpaperError, "");
  try {
    await removeWallpaper();
    hasWallpaper = applyWallpaper(null, elements.wallpaperLayer, elements.wallpaperImage);
    syncAppearanceControls();
  } catch {
    showMessageSnackbar("Gagal menghapus gambar latar.");
  }
}

function openGroupDialog(group, triggerEl) {
  closeAllMenus(false);
  groupDialogReturnFocus = triggerEl || document.activeElement;
  editingGroupId = group ? group.id : null;
  elements.groupDialogTitle.textContent = group ? "Ganti nama grup" : "Tambah grup";
  elements.groupNameInput.value = group ? group.name : "";
  setFieldError(elements.groupNameInput, elements.groupNameError, "");
  openDialogAnimated(elements.groupDialog);
  elements.groupNameInput.focus();
  elements.groupNameInput.select();
}

function openAddDialog(triggerEl) {
  closeAllMenus(false);
  editingItemId = null;
  draftIconDataUrl = null;
  dialogReturnFocus = triggerEl || document.activeElement;
  elements.dialogTitle.textContent = "Tambah pintasan";
  elements.titleInput.value = "";
  elements.urlInput.value = "";
  elements.iconInput.value = "";
  clearAllErrors();
  renderIconPreview();
  openDialogAnimated(elements.dialog);
  elements.titleInput.focus();
}

function openEditDialog(item, triggerEl) {
  closeAllMenus(false);
  editingItemId = item.id;
  draftIconDataUrl = isSafeRasterDataUrl(item.icon) ? item.icon : null;
  dialogReturnFocus = triggerEl || document.activeElement;
  elements.dialogTitle.textContent = "Ubah pintasan";
  elements.titleInput.value = item.title;
  elements.urlInput.value = item.url;
  elements.iconInput.value = "";
  clearAllErrors();
  renderIconPreview();
  openDialogAnimated(elements.dialog);
  elements.titleInput.focus();
}

function closeDialog() {
  closeDialogAnimated(elements.dialog);
}

function clearSnackbarTimer() {
  if (snackbarTimerId !== null) {
    window.clearTimeout(snackbarTimerId);
    snackbarTimerId = null;
  }
}

function hideSnackbar() {
  clearSnackbarTimer();
  lastUndoSnapshot = null;
  animateOverlayExit(
    elements.snackbar,
    () => {
      if (elements.snackbar.parentNode !== document.body) {
        document.body.appendChild(elements.snackbar);
      }
    },
    "translateX(-50%)"
  );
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
  animateOverlayEnter(elements.snackbar, "translateX(-50%)");
  scheduleSnackbarHide();
}

function showMessageSnackbar(message) {
  showUndoSnackbar(message, null);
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
      const label =
        item.type === "folder" ? `Folder "${item.title}" dihapus.` : `"${item.title}" dihapus.`;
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

async function handleDeleteGroup(groupId) {
  closeAllMenus(false);
  try {
    const result = await deleteGroup(appState, groupId);
    if (!result.deletedGroup) {
      return;
    }
    appState = result.state;
    if (folderController.isOpen()) {
      folderController.close();
    }
    renderView();
    showUndoSnackbar(`Grup "${result.deletedGroup.name}" dihapus.`, result.snapshot);
    const activeChip = elements.groupChips.querySelector('.group-chip[aria-pressed="true"]');
    if (activeChip) {
      activeChip.focus();
    }
  } catch (error) {
    showErrorState(
      `Gagal menghapus grup. ${error instanceof Error ? error.message : ""}`.trim()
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
    const restored = await restoreStateSnapshot(snapshot);
    if (restored) {
      appState = restored;
      renderView();
    }
  } catch (error) {
    showErrorState(
      `Gagal mengurungkan perubahan. ${error instanceof Error ? error.message : ""}`.trim()
    );
  }
}

async function handleShift(item, folderId, delta) {
  closeTileMenu(false);
  const location = findItemLocation(appState, item.id);
  if (!location) {
    return;
  }
  const containerEl = folderId ? elements.folderGrid : elements.shortcutGrid;
  const prevRects = captureTileRects(containerEl);
  try {
    if (folderId) {
      const targetIndex = delta < 0 ? location.index - 1 : location.index + 2;
      appState = await reorderInFolder(appState, folderId, item.id, targetIndex);
    } else {
      const targetIndex = delta < 0 ? location.index - 1 : location.index + 2;
      appState = await reorderItem(appState, item.id, targetIndex);
    }
    renderView();
    playFlip(containerEl, prevRects);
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
      const trigger = elements.shortcutGrid.querySelector(
        `.tile-item[data-id="${escaped}"] .tile-folder`
      );
      folderController.open(result.folder, trigger, true);
    } else if (result.folder) {
      focusTileById(result.folder.id, ".tile-folder");
    }
  } catch (error) {
    showErrorState(`Gagal membuat folder. ${error instanceof Error ? error.message : ""}`.trim());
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

async function handleMoveToGroup(itemId, targetGroupId) {
  try {
    const result = await moveItemToGroup(appState, itemId, targetGroupId);
    if (!result.moved) {
      return;
    }
    appState = result.state;
    if (folderController.isOpen()) {
      syncOpenFolder();
    }
    renderView();
    showMessageSnackbar(`Dipindahkan ke grup "${result.targetGroupName}".`);
  } catch (error) {
    showErrorState(
      `Gagal memindahkan ke grup. ${error instanceof Error ? error.message : ""}`.trim()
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
    showErrorState(`Gagal membubarkan folder. ${error instanceof Error ? error.message : ""}`.trim());
  }
}

async function handleImportTopSites() {
  closeAllMenus(false);
  try {
    const entries = await fetchFirefoxTopSites();
    if (entries.length === 0) {
      showMessageSnackbar("Tidak ada pintasan Firefox yang ditemukan.");
      return;
    }
    const result = await addLinksBatch(appState, entries);
    if (result.addedCount === 0) {
      showMessageSnackbar("Semua pintasan Firefox sudah ada di grup ini.");
      return;
    }
    appState = result.state;
    renderView();
    showUndoSnackbar(`${result.addedCount} pintasan diimpor dari Firefox.`, result.snapshot);
  } catch {
    showMessageSnackbar("Gagal membaca pintasan dari Firefox.");
  }
}

async function handleImportBookmarksAfterPermission() {
  try {
    const entries = await fetchFirefoxBookmarks();
    if (entries.length === 0) {
      showMessageSnackbar("Tidak ada bookmark http/https yang ditemukan.");
      return;
    }
    const result = await addLinksBatch(appState, entries);
    if (result.addedCount === 0) {
      showMessageSnackbar("Semua bookmark sudah ada di grup ini.");
      return;
    }
    appState = result.state;
    renderView();
    showUndoSnackbar(`${result.addedCount} pintasan diimpor dari bookmark.`, result.snapshot);
  } catch {
    showMessageSnackbar("Gagal membaca bookmark Firefox.");
  }
}

async function handleBackupFilePicked() {
  const file = elements.backupFileInput.files && elements.backupFileInput.files[0];
  elements.backupFileInput.value = "";
  if (!file) {
    return;
  }

  const check = await parseAndValidateBackupFile(file);
  if (!check.ok) {
    showMessageSnackbar(`Impor batal: ${check.error}`);
    return;
  }

  pendingImportPayload = { state: check.state, appearance: check.appearance };
  const { groups, folders, links } = check.stats;
  const appearanceNote = check.appearance ? " Pengaturan tampilan ikut diterapkan." : "";
  elements.confirmImportMessage.textContent = `Cadangan berisi ${groups} grup, ${folders} folder, dan ${links} pintasan.${appearanceNote} Data saat ini akan diganti seluruhnya.`;
  openDialogAnimated(elements.confirmImportDialog);
  elements.cancelImportBtn.focus();
}

async function handleApplyImport() {
  if (!pendingImportPayload) {
    closeDialogAnimated(elements.confirmImportDialog);
    return;
  }
  const toApply = pendingImportPayload;
  pendingImportPayload = null;
  closeDialogAnimated(elements.confirmImportDialog);

  try {
    appState = await replaceAllState(toApply.state);
    if (toApply.appearance) {
      appearanceState = await saveAppearance(toApply.appearance);
      applyAppearance(appearanceState);
      syncAppearanceControls();
    }
    if (folderController.isOpen()) {
      folderController.close();
    }
    renderView();
    showMessageSnackbar("Cadangan berhasil diimpor.");
  } catch {
    showMessageSnackbar("Gagal menyimpan data hasil impor.");
  }
}

async function handleGroupFormSubmit(event) {
  event.preventDefault();
  setFieldError(elements.groupNameInput, elements.groupNameError, "");
  const name = elements.groupNameInput.value.trim();
  if (!name) {
    setFieldError(elements.groupNameInput, elements.groupNameError, "Nama grup wajib diisi.");
    elements.groupNameInput.focus();
    return;
  }

  try {
    if (editingGroupId) {
      const result = await renameGroup(appState, editingGroupId, name);
      appState = result.state;
    } else {
      const result = await addGroup(appState, name);
      appState = result.state;
    }
    closeDialogAnimated(elements.groupDialog);
    renderView();
  } catch {
    setFieldError(elements.groupNameInput, elements.groupNameError, "Gagal menyimpan grup.");
  }
}

function closeSearchResults() {
  searchMatches = [];
  activeSearchIndex = -1;
  elements.searchResults.hidden = true;
  elements.searchResults.replaceChildren();
  elements.searchInput.setAttribute("aria-expanded", "false");
  elements.searchInput.removeAttribute("aria-activedescendant");
}

function setActiveSearchIndex(nextIndex) {
  activeSearchIndex = nextIndex;
  const links = elements.searchResults.querySelectorAll('[role="option"]');
  links.forEach((link, idx) => {
    const selected = idx === activeSearchIndex;
    link.setAttribute("aria-selected", String(selected));
    if (selected) {
      elements.searchInput.setAttribute("aria-activedescendant", link.id);
    }
  });
  if (activeSearchIndex === -1) {
    elements.searchInput.removeAttribute("aria-activedescendant");
  }
}

function formatSearchUrl(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    return `${parsed.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return url;
  }
}

function renderSearchResults() {
  const query = elements.searchInput.value.trim();
  if (!query || !appState) {
    closeSearchResults();
    return;
  }

  const matches = searchAllLinks(appState, query, 6);
  if (matches.length === 0) {
    closeSearchResults();
    return;
  }

  searchMatches = matches;
  activeSearchIndex = -1;
  const fragment = document.createDocumentFragment();

  matches.forEach((match, index) => {
    const li = document.createElement("li");
    li.className = "search-results__item";
    li.setAttribute("role", "none");

    const anchor = document.createElement("a");
    anchor.id = `searchOption_${index}`;
    anchor.className = "search-results__link";
    anchor.href = match.item.url;
    anchor.setAttribute("role", "option");
    anchor.setAttribute("aria-selected", "false");

    anchor.appendChild(createMiniIcon(match.item));

    const textWrap = document.createElement("span");
    textWrap.className = "search-results__text";

    const title = document.createElement("span");
    title.className = "search-results__title";
    title.textContent = match.item.title;

    const meta = document.createElement("span");
    meta.className = "search-results__meta";
    meta.textContent = formatSearchUrl(match.item.url);

    textWrap.appendChild(title);
    textWrap.appendChild(meta);
    anchor.appendChild(textWrap);

    const loc = document.createElement("span");
    loc.className = "search-results__location";
    loc.textContent = match.locationLabel;
    anchor.appendChild(loc);

    anchor.addEventListener("mouseenter", () => setActiveSearchIndex(index));
    li.appendChild(anchor);
    fragment.appendChild(li);
  });

  elements.searchResults.replaceChildren(fragment);
  elements.searchResults.hidden = false;
  elements.searchInput.setAttribute("aria-expanded", "true");
  elements.searchInput.removeAttribute("aria-activedescendant");
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  if (activeSearchIndex >= 0 && activeSearchIndex < searchMatches.length) {
    const selected = searchMatches[activeSearchIndex];
    closeSearchResults();
    window.location.assign(selected.item.url);
    return;
  }

  const query = elements.searchInput.value.trim();
  if (!query) {
    elements.searchInput.focus();
    return;
  }
  closeSearchResults();
  try {
    await browser.search.search({ query, disposition: "CURRENT_TAB" });
  } catch {
    showMessageSnackbar("Gagal membuka pencarian dengan mesin pencari default.");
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

function attachMenuKeyHandlers(menuEl, onClose) {
  menuEl.addEventListener("keydown", (event) => {
    const items = getNavigableButtons(menuEl);
    if (items.length === 0) {
      return;
    }
    const currentIndex = items.indexOf(document.activeElement);

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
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
      onClose(false);
    }
  });
}

async function init() {
  elements.loadingState.hidden = false;
  elements.errorState.hidden = true;
  elements.emptyState.hidden = true;
  elements.shortcutGrid.hidden = true;

  try {
    const [loadedState, loadedAppearance, loadedWallpaper] = await Promise.all([
      loadState(),
      loadAppearance(),
      loadWallpaper(),
    ]);
    appearanceState = applyAppearance(loadedAppearance);
    hasWallpaper = applyWallpaper(loadedWallpaper, elements.wallpaperLayer, elements.wallpaperImage);
    syncAppearanceControls();
    appState = loadedState;
    renderView();
  } catch {
    showErrorState("Penyimpanan lokal tidak bisa dibaca. Coba muat ulang halaman.");
  }
}

attachDragController({
  gridEl: elements.shortcutGrid,
  scrollEl: elements.panelScroll,
  groupBarEl: elements.groupBar,
  folderDialogEl: elements.folderDialog,
  folderGridEl: elements.folderGrid,
  onDragStart: () => closeAllMenus(false),
  onReorder: async (draggedId, targetIndex) => {
    const prevRects = captureTileRects(elements.shortcutGrid);
    try {
      appState = await reorderItem(appState, draggedId, targetIndex);
      renderView();
      playFlip(elements.shortcutGrid, prevRects);
    } catch (error) {
      showErrorState(
        `Gagal mengurutkan pintasan. ${error instanceof Error ? error.message : ""}`.trim()
      );
    }
  },
  onReorderInFolder: async (folderId, draggedId, targetIndex) => {
    const prevRects = captureTileRects(elements.folderGrid);
    try {
      appState = await reorderInFolder(appState, folderId, draggedId, targetIndex);
      renderView();
      playFlip(elements.folderGrid, prevRects);
    } catch (error) {
      showErrorState(
        `Gagal mengurutkan isi folder. ${error instanceof Error ? error.message : ""}`.trim()
      );
    }
  },
  onCreateFolder: (sourceId, targetId) => handleCreateFolder(sourceId, targetId, false),
  onMoveToFolder: handleMoveToFolder,
  onMoveToGroup: handleMoveToGroup,
  onExtractFromFolder: handleExtractFromFolder,
});

elements.searchForm.addEventListener("submit", handleSearchSubmit);
elements.searchInput.addEventListener("input", renderSearchResults);
elements.searchInput.addEventListener("focus", renderSearchResults);
elements.searchInput.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    if (searchMatches.length === 0) {
      return;
    }
    event.preventDefault();
    const next = activeSearchIndex < searchMatches.length - 1 ? activeSearchIndex + 1 : 0;
    setActiveSearchIndex(next);
    return;
  }
  if (event.key === "ArrowUp") {
    if (searchMatches.length === 0) {
      return;
    }
    event.preventDefault();
    const prev = activeSearchIndex > 0 ? activeSearchIndex - 1 : searchMatches.length - 1;
    setActiveSearchIndex(prev);
    return;
  }
  if (event.key === "Escape" && !elements.searchResults.hidden) {
    event.preventDefault();
    closeSearchResults();
  }
});
elements.addGroupBtn.addEventListener("click", () => openGroupDialog(null, elements.addGroupBtn));
elements.appMenuBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  openAppMenu();
});

elements.emptyAddBtn.addEventListener("click", () => openAddDialog(elements.emptyAddBtn));
elements.emptyImportBtn.addEventListener("click", handleImportTopSites);
elements.retryBtn.addEventListener("click", init);

elements.appAppearanceBtn.addEventListener("click", openAppearanceDialog);
elements.appRenameGroupBtn.addEventListener("click", () => {
  openGroupDialog(getActiveGroup(appState), elements.appMenuBtn);
});
elements.appDeleteGroupBtn.addEventListener("click", () => {
  handleDeleteGroup(getActiveGroup(appState).id);
});
elements.appImportTopSitesBtn.addEventListener("click", handleImportTopSites);
elements.appImportBookmarksBtn.addEventListener("click", () => {
  // Request permission synchronously inside the click handler to keep the user gesture.
  const request = browser.permissions.request({ permissions: ["bookmarks"] });
  closeAppMenu(false);
  request
    .then((granted) => {
      if (!granted) {
        showMessageSnackbar("Izin bookmark tidak diberikan.");
        return;
      }
      return handleImportBookmarksAfterPermission();
    })
    .catch(() => {
      showMessageSnackbar("Gagal meminta izin bookmark.");
    });
});
elements.appExportJsonBtn.addEventListener("click", () => {
  closeAppMenu(false);
  try {
    const filename = downloadBackupJson(appState, appearanceState);
    showMessageSnackbar(`Cadangan diekspor: ${filename}.`);
  } catch {
    showMessageSnackbar("Gagal mengekspor cadangan JSON.");
  }
});
elements.appImportJsonBtn.addEventListener("click", () => {
  closeAppMenu(false);
  elements.backupFileInput.click();
});
elements.backupFileInput.addEventListener("change", handleBackupFilePicked);

elements.groupMenuRenameBtn.addEventListener("click", () => {
  const group = appState.groups.find((g) => g.id === activeGroupMenuId);
  if (group) {
    openGroupDialog(group, activeGroupMenuTrigger);
  }
});
elements.groupMenuDeleteBtn.addEventListener("click", () => {
  if (activeGroupMenuId) {
    handleDeleteGroup(activeGroupMenuId);
  }
});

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

elements.menuMoveToGroupBtn.addEventListener("click", () => {
  if (!activeMenuContext) {
    return;
  }
  const targetItem = activeMenuContext.item;
  const trigger = activeMenuTrigger;
  closeTileMenu(false);
  const otherGroups = appState.groups
    .filter((group) => group.id !== appState.activeGroupId)
    .map((group) => ({ id: group.id, title: group.name, isGroup: true }));
  openPickerDialog("Pindahkan ke grup", otherGroups, trigger, (group) =>
    handleMoveToGroup(targetItem.id, group.id)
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

attachMenuKeyHandlers(elements.tileMenu, closeTileMenu);
attachMenuKeyHandlers(elements.appMenu, closeAppMenu);
attachMenuKeyHandlers(elements.groupMenu, closeGroupMenu);

document.addEventListener("click", (event) => {
  if (!elements.tileMenu.hidden && !elements.tileMenu.contains(event.target)) {
    closeTileMenu(false);
  }
  if (
    !elements.appMenu.hidden &&
    !elements.appMenu.contains(event.target) &&
    !elements.appMenuBtn.contains(event.target)
  ) {
    closeAppMenu(false);
  }
  if (!elements.groupMenu.hidden && !elements.groupMenu.contains(event.target)) {
    closeGroupMenu(false);
  }
  if (
    !elements.searchResults.hidden &&
    !elements.searchResults.contains(event.target) &&
    !elements.searchForm.contains(event.target)
  ) {
    closeSearchResults();
  }
});

window.addEventListener("resize", () => closeAllMenus(false));
window.addEventListener("scroll", () => closeAllMenus(false), { passive: true });

elements.groupForm.addEventListener("submit", handleGroupFormSubmit);
elements.groupNameInput.addEventListener("input", () => {
  setFieldError(elements.groupNameInput, elements.groupNameError, "");
});
elements.cancelGroupBtn.addEventListener("click", () => closeDialogAnimated(elements.groupDialog));
elements.groupDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDialogAnimated(elements.groupDialog);
});
elements.groupDialog.addEventListener("click", (event) => {
  if (event.target === elements.groupDialog) {
    closeDialogAnimated(elements.groupDialog);
  }
});
elements.groupDialog.addEventListener("close", () => {
  if (groupDialogReturnFocus && groupDialogReturnFocus.isConnected) {
    groupDialogReturnFocus.focus();
  }
  groupDialogReturnFocus = null;
});

elements.appearanceDialog.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }
  if (target.name === "appearanceMode") {
    updateAppearance({ mode: target.value });
  } else if (target.name === "appearanceLayout") {
    updateAppearance({ layout: target.value });
  } else if (target.name === "appearanceColor") {
    updateAppearance({ color: target.value });
  }
});
elements.wallpaperFileInput.addEventListener("change", handleWallpaperPicked);
elements.removeWallpaperBtn.addEventListener("click", handleRemoveWallpaper);
elements.wallpaperDimInput.addEventListener("input", () => {
  const dim = Number(elements.wallpaperDimInput.value);
  elements.wallpaperDimValue.textContent = `${dim}%`;
  document.documentElement.style.setProperty("--lacitab-wallpaper-dim", String(dim / 100));
});
elements.wallpaperDimInput.addEventListener("change", () => {
  updateAppearance({ dim: Number(elements.wallpaperDimInput.value) });
});
elements.wallpaperBlurInput.addEventListener("input", () => {
  const blur = Number(elements.wallpaperBlurInput.value);
  elements.wallpaperBlurValue.textContent = `${blur}px`;
  document.documentElement.style.setProperty("--lacitab-wallpaper-blur", `${blur}px`);
});
elements.wallpaperBlurInput.addEventListener("change", () => {
  updateAppearance({ blur: Number(elements.wallpaperBlurInput.value) });
});
elements.closeAppearanceBtn.addEventListener("click", () => closeDialogAnimated(elements.appearanceDialog));
elements.appearanceDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDialogAnimated(elements.appearanceDialog);
});
elements.appearanceDialog.addEventListener("click", (event) => {
  if (event.target === elements.appearanceDialog) {
    closeDialogAnimated(elements.appearanceDialog);
  }
});
elements.appearanceDialog.addEventListener("close", () => {
  if (elements.appMenuBtn.isConnected) {
    elements.appMenuBtn.focus();
  }
});

if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (appearanceState.mode === "auto") {
      applyAppearance(appearanceState);
    }
  });
}

elements.cancelImportBtn.addEventListener("click", () => {
  pendingImportPayload = null;
  closeDialogAnimated(elements.confirmImportDialog);
});
elements.applyImportBtn.addEventListener("click", handleApplyImport);
elements.confirmImportDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  pendingImportPayload = null;
  closeDialogAnimated(elements.confirmImportDialog);
});
elements.confirmImportDialog.addEventListener("click", (event) => {
  if (event.target === elements.confirmImportDialog) {
    pendingImportPayload = null;
    closeDialogAnimated(elements.confirmImportDialog);
  }
});

elements.cancelPickerBtn.addEventListener("click", () => closeDialogAnimated(elements.pickerDialog));
elements.pickerDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDialogAnimated(elements.pickerDialog);
});
elements.pickerDialog.addEventListener("click", (event) => {
  if (event.target === elements.pickerDialog) {
    closeDialogAnimated(elements.pickerDialog);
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
elements.dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDialog();
});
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
