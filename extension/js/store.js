import { validateAppearancePayload } from "./theme.js";

const STORAGE_KEY = "lacitab_data";
const SCHEMA_VERSION = 1;
const DEFAULT_GROUP_ID = "default";
const DEFAULT_GROUP_NAME = "Utama";
const MAX_ICON_PX = 128;
const MAX_ICON_FILE_BYTES = 5 * 1024 * 1024;
const SAFE_DATA_IMAGE_PREFIXES = [
  "data:image/png;base64,",
  "data:image/webp;base64,",
  "data:image/jpeg;base64,",
  "data:image/gif;base64,",
  "data:image/x-icon;base64,",
  "data:image/vnd.microsoft.icon;base64,",
];

function createId(prefix) {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultState() {
  return {
    version: SCHEMA_VERSION,
    activeGroupId: DEFAULT_GROUP_ID,
    groups: [
      {
        id: DEFAULT_GROUP_ID,
        name: DEFAULT_GROUP_NAME,
        items: [],
      },
    ],
  };
}

export function isSafeRasterDataUrl(value) {
  if (typeof value !== "string") {
    return false;
  }
  return SAFE_DATA_IMAGE_PREFIXES.some((prefix) => value.startsWith(prefix));
}

export function normalizeHttpUrl(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    return { ok: false, error: "URL wajib diisi." };
  }
  if (/[\u0000-\u001F\u007F\s]/.test(trimmed)) {
    return { ok: false, error: "URL tidak boleh mengandung spasi." };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  let candidate = trimmed;
  if (!hasScheme) {
    if (!trimmed.includes(".") && !/^localhost(:\d+)?(\/|$)/i.test(trimmed)) {
      return { ok: false, error: "Masukkan URL lengkap dengan http:// atau https://." };
    }
    candidate = `https://${trimmed}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "Format URL tidak valid." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "URL harus memakai http:// atau https://." };
  }
  if (!parsed.hostname) {
    return { ok: false, error: "Alamat situs tidak valid." };
  }

  return { ok: true, url: parsed.toString() };
}

function sanitizeLink(raw) {
  if (!raw || typeof raw !== "object" || raw.type !== "link") {
    return null;
  }
  const urlCheck = normalizeHttpUrl(raw.url);
  if (!urlCheck.ok) {
    return null;
  }
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "";
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id : createId("lnk");
  const link = {
    type: "link",
    id,
    title: title || new URL(urlCheck.url).hostname.replace(/^www\./, ""),
    url: urlCheck.url,
  };
  if (isSafeRasterDataUrl(raw.icon)) {
    link.icon = raw.icon;
  }
  return link;
}

function sanitizeGroupItem(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  if (raw.type === "link") {
    return sanitizeLink(raw);
  }
  // Folders only accept links; nested folders are dropped.
  if (raw.type === "folder" && Array.isArray(raw.items)) {
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id : createId("fld");
    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "Folder";
    const items = raw.items.map(sanitizeLink).filter(Boolean);
    if (items.length === 0) {
      return null;
    }
    if (items.length === 1) {
      return items[0];
    }
    return {
      type: "folder",
      id,
      title: title || "Folder",
      items,
    };
  }
  return null;
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.groups) || raw.groups.length === 0) {
    return createDefaultState();
  }

  const seenGroupIds = new Set();
  const groups = raw.groups
    .filter((group) => group && typeof group === "object")
    .map((group) => {
      let id = typeof group.id === "string" && group.id.trim() ? group.id.trim() : createId("grp");
      if (seenGroupIds.has(id)) {
        id = createId("grp");
      }
      seenGroupIds.add(id);
      const name = typeof group.name === "string" ? group.name.trim().slice(0, 40) : DEFAULT_GROUP_NAME;
      const items = Array.isArray(group.items) ? group.items.map(sanitizeGroupItem).filter(Boolean) : [];
      return {
        id,
        name: name || DEFAULT_GROUP_NAME,
        items,
      };
    });

  if (groups.length === 0) {
    return createDefaultState();
  }

  const hasActive = groups.some((group) => group.id === raw.activeGroupId);
  return {
    version: SCHEMA_VERSION,
    activeGroupId: hasActive ? raw.activeGroupId : groups[0].id,
    groups,
  };
}

// Strict validator for JSON backup import; rejects malformed data before overwriting storage.
export function validateBackupPayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Format file bukan objek JSON LaciTab." };
  }
  if (raw.version !== SCHEMA_VERSION) {
    return { ok: false, error: `Versi cadangan tidak didukung (harus versi ${SCHEMA_VERSION}).` };
  }
  if (!Array.isArray(raw.groups) || raw.groups.length === 0) {
    return { ok: false, error: "Cadangan harus memiliki minimal satu grup." };
  }

  const seenGroupIds = new Set();
  const seenItemIds = new Set();
  const groups = [];
  let linkCount = 0;
  let folderCount = 0;

  for (let gIndex = 0; gIndex < raw.groups.length; gIndex += 1) {
    const rawGroup = raw.groups[gIndex];
    if (!rawGroup || typeof rawGroup !== "object" || Array.isArray(rawGroup)) {
      return { ok: false, error: `Grup ke-${gIndex + 1} tidak valid.` };
    }
    const name = typeof rawGroup.name === "string" ? rawGroup.name.trim().slice(0, 40) : "";
    if (!name) {
      return { ok: false, error: `Grup ke-${gIndex + 1} tidak memiliki nama.` };
    }
    if (!Array.isArray(rawGroup.items)) {
      return { ok: false, error: `Daftar item pada grup "${name}" tidak valid.` };
    }

    let groupId =
      typeof rawGroup.id === "string" && rawGroup.id.trim() ? rawGroup.id.trim() : createId("grp");
    if (seenGroupIds.has(groupId)) {
      groupId = createId("grp");
    }
    seenGroupIds.add(groupId);

    const items = [];
    for (let iIndex = 0; iIndex < rawGroup.items.length; iIndex += 1) {
      const entry = rawGroup.items[iIndex];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return { ok: false, error: `Item ke-${iIndex + 1} di grup "${name}" tidak valid.` };
      }

      if (entry.type === "link") {
        const urlCheck = normalizeHttpUrl(entry.url);
        if (!urlCheck.ok) {
          return {
            ok: false,
            error: `URL tidak valid di grup "${name}" (item ke-${iIndex + 1}): ${urlCheck.error}`,
          };
        }
        let itemId =
          typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : createId("lnk");
        if (seenItemIds.has(itemId)) {
          itemId = createId("lnk");
        }
        seenItemIds.add(itemId);
        const title = typeof entry.title === "string" ? entry.title.trim().slice(0, 80) : "";
        const link = {
          type: "link",
          id: itemId,
          title: title || new URL(urlCheck.url).hostname.replace(/^www\./, ""),
          url: urlCheck.url,
        };
        if (isSafeRasterDataUrl(entry.icon)) {
          link.icon = entry.icon;
        }
        items.push(link);
        linkCount += 1;
        continue;
      }

      if (entry.type === "folder") {
        if (!Array.isArray(entry.items)) {
          return { ok: false, error: `Isi folder ke-${iIndex + 1} di grup "${name}" tidak valid.` };
        }
        const children = [];
        for (let cIndex = 0; cIndex < entry.items.length; cIndex += 1) {
          const child = entry.items[cIndex];
          if (!child || typeof child !== "object" || child.type !== "link") {
            return {
              ok: false,
              error: `Folder di grup "${name}" hanya boleh berisi pintasan tautan (tidak boleh folder bersarang).`,
            };
          }
          const urlCheck = normalizeHttpUrl(child.url);
          if (!urlCheck.ok) {
            return {
              ok: false,
              error: `URL tidak valid dalam folder di grup "${name}": ${urlCheck.error}`,
            };
          }
          let childId =
            typeof child.id === "string" && child.id.trim() ? child.id.trim() : createId("lnk");
          if (seenItemIds.has(childId)) {
            childId = createId("lnk");
          }
          seenItemIds.add(childId);
          const childTitle = typeof child.title === "string" ? child.title.trim().slice(0, 80) : "";
          const link = {
            type: "link",
            id: childId,
            title: childTitle || new URL(urlCheck.url).hostname.replace(/^www\./, ""),
            url: urlCheck.url,
          };
          if (isSafeRasterDataUrl(child.icon)) {
            link.icon = child.icon;
          }
          children.push(link);
          linkCount += 1;
        }

        if (children.length === 1) {
          items.push(children[0]);
        } else if (children.length >= 2) {
          let folderId =
            typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : createId("fld");
          if (seenItemIds.has(folderId)) {
            folderId = createId("fld");
          }
          seenItemIds.add(folderId);
          const folderTitle = typeof entry.title === "string" ? entry.title.trim().slice(0, 80) : "";
          items.push({
            type: "folder",
            id: folderId,
            title: folderTitle || "Folder",
            items: children,
          });
          folderCount += 1;
        }
        continue;
      }

      return { ok: false, error: `Tipe item "${String(entry.type)}" di grup "${name}" tidak dikenal.` };
    }

    groups.push({ id: groupId, name, items });
  }

  let appearance = null;
  if (raw.appearance !== undefined) {
    const check = validateAppearancePayload(raw.appearance);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    appearance = check.appearance;
  }

  const hasActive = groups.some((group) => group.id === raw.activeGroupId);
  return {
    ok: true,
    state: {
      version: SCHEMA_VERSION,
      activeGroupId: hasActive ? raw.activeGroupId : groups[0].id,
      groups,
    },
    appearance,
    stats: {
      groups: groups.length,
      folders: folderCount,
      links: linkCount,
    },
  };
}

function cloneItems(items) {
  return items.map((item) =>
    item.type === "folder"
      ? { ...item, items: item.items.map((child) => ({ ...child })) }
      : { ...item }
  );
}

function cloneGroups(groups) {
  return groups.map((group) => ({ ...group, items: cloneItems(group.items) }));
}

export function createStateSnapshot(state) {
  return {
    version: state.version,
    activeGroupId: state.activeGroupId,
    groups: cloneGroups(state.groups),
  };
}

function replaceActiveGroupItems(state, nextItems) {
  const active = getActiveGroup(state);
  return {
    ...state,
    groups: state.groups.map((group) =>
      group.id === active.id ? { ...group, items: nextItems } : group
    ),
  };
}

function normalizeFolders(items) {
  const normalized = [];
  for (const item of items) {
    if (item.type !== "folder") {
      normalized.push(item);
      continue;
    }
    const links = item.items.filter((child) => child.type === "link");
    if (links.length === 0) {
      continue;
    }
    if (links.length === 1) {
      normalized.push(links[0]);
      continue;
    }
    normalized.push({ ...item, items: links });
  }
  return normalized;
}

export function getActiveGroup(state) {
  return state.groups.find((group) => group.id === state.activeGroupId) || state.groups[0];
}

export function getFolders(state) {
  return getActiveGroup(state).items.filter((item) => item.type === "folder");
}

export function searchAllLinks(state, rawQuery, limit = 6) {
  const query = typeof rawQuery === "string" ? rawQuery.trim().toLowerCase() : "";
  if (!query || !state || !Array.isArray(state.groups)) {
    return [];
  }

  const scored = [];
  for (const group of state.groups) {
    const isActiveGroup = group.id === state.activeGroupId;
    for (const entry of group.items) {
      if (entry.type === "link") {
        const titleLower = entry.title.toLowerCase();
        const urlLower = entry.url.toLowerCase();
        if (titleLower.includes(query) || urlLower.includes(query)) {
          let score = 4;
          if (titleLower.startsWith(query)) score = 0;
          else if (titleLower.includes(query)) score = 1;
          else if (urlLower.includes(query)) score = 2;
          scored.push({
            score,
            activeBonus: isActiveGroup ? 0 : 1,
            item: entry,
            groupId: group.id,
            groupName: group.name,
            folderId: null,
            folderTitle: null,
            locationLabel: group.name,
          });
        }
      } else if (entry.type === "folder" && Array.isArray(entry.items)) {
        for (const child of entry.items) {
          const titleLower = child.title.toLowerCase();
          const urlLower = child.url.toLowerCase();
          if (titleLower.includes(query) || urlLower.includes(query)) {
            let score = 4;
            if (titleLower.startsWith(query)) score = 0;
            else if (titleLower.includes(query)) score = 1;
            else if (urlLower.includes(query)) score = 2;
            scored.push({
              score,
              activeBonus: isActiveGroup ? 0 : 1,
              item: child,
              groupId: group.id,
              groupName: group.name,
              folderId: entry.id,
              folderTitle: entry.title,
              locationLabel: `${group.name} / ${entry.title}`,
            });
          }
        }
      }
    }
  }

  scored.sort((a, b) => a.score - b.score || a.activeBonus - b.activeBonus);
  return scored.slice(0, limit).map(({ score, activeBonus, ...result }) => result);
}

export function findItemLocation(state, itemId) {
  const group = getActiveGroup(state);
  for (let i = 0; i < group.items.length; i += 1) {
    const item = group.items[i];
    if (item.id === itemId) {
      return { group, folderId: null, folderIndex: -1, index: i, item };
    }
    if (item.type === "folder") {
      const childIndex = item.items.findIndex((child) => child.id === itemId);
      if (childIndex !== -1) {
        return {
          group,
          folderId: item.id,
          folderIndex: i,
          folder: item,
          index: childIndex,
          item: item.items[childIndex],
        };
      }
    }
  }
  return null;
}

export async function loadState() {
  const result = await browser.storage.local.get(STORAGE_KEY);
  return sanitizeState(result[STORAGE_KEY]);
}

export async function saveState(state) {
  await browser.storage.local.set({ [STORAGE_KEY]: state });
}

export async function replaceAllState(nextState) {
  const clean = createStateSnapshot(nextState);
  await saveState(clean);
  return clean;
}

export async function setActiveGroup(state, groupId) {
  if (!state.groups.some((group) => group.id === groupId) || state.activeGroupId === groupId) {
    return state;
  }
  const nextState = { ...state, activeGroupId: groupId };
  await saveState(nextState);
  return nextState;
}

export async function addGroup(state, rawName) {
  const name = (typeof rawName === "string" ? rawName.trim().slice(0, 40) : "");
  if (!name) {
    throw new Error("Nama grup wajib diisi.");
  }
  const group = { id: createId("grp"), name, items: [] };
  const nextState = {
    ...state,
    activeGroupId: group.id,
    groups: [...cloneGroups(state.groups), group],
  };
  await saveState(nextState);
  return { state: nextState, group };
}

export async function renameGroup(state, groupId, rawName) {
  const name = (typeof rawName === "string" ? rawName.trim().slice(0, 40) : "");
  if (!name) {
    throw new Error("Nama grup wajib diisi.");
  }
  const nextState = {
    ...state,
    groups: state.groups.map((group) =>
      group.id === groupId ? { ...group, name } : group
    ),
  };
  await saveState(nextState);
  return { state: nextState, name };
}

export async function deleteGroup(state, groupId) {
  if (state.groups.length <= 1) {
    return { state, snapshot: null, deletedGroup: null };
  }
  const index = state.groups.findIndex((group) => group.id === groupId);
  if (index === -1) {
    return { state, snapshot: null, deletedGroup: null };
  }

  const snapshot = createStateSnapshot(state);
  const deletedGroup = state.groups[index];
  const remaining = cloneGroups(state.groups.filter((group) => group.id !== groupId));
  const nextActiveId =
    state.activeGroupId === groupId
      ? remaining[Math.max(0, Math.min(index, remaining.length - 1))].id
      : state.activeGroupId;

  const nextState = {
    ...state,
    activeGroupId: nextActiveId,
    groups: remaining,
  };
  await saveState(nextState);
  return { state: nextState, snapshot, deletedGroup };
}

export async function moveItemToGroup(state, itemId, targetGroupId) {
  const active = getActiveGroup(state);
  if (active.id === targetGroupId) {
    return { state, moved: false };
  }
  const targetGroup = state.groups.find((group) => group.id === targetGroupId);
  const location = findItemLocation(state, itemId);
  if (!targetGroup || !location) {
    return { state, moved: false };
  }

  const itemCopy =
    location.item.type === "folder"
      ? { ...location.item, items: location.item.items.map((child) => ({ ...child })) }
      : { ...location.item };

  const groups = cloneGroups(state.groups).map((group) => {
    if (group.id === active.id) {
      if (location.folderId === null) {
        return { ...group, items: group.items.filter((entry) => entry.id !== itemId) };
      }
      const nextItems = group.items.map((entry) =>
        entry.id === location.folderId
          ? { ...entry, items: entry.items.filter((child) => child.id !== itemId) }
          : entry
      );
      return { ...group, items: normalizeFolders(nextItems) };
    }
    if (group.id === targetGroupId) {
      return { ...group, items: [...group.items, itemCopy] };
    }
    return group;
  });

  const nextState = { ...state, groups };
  await saveState(nextState);
  return { state: nextState, moved: true, item: itemCopy, targetGroupName: targetGroup.name };
}

export async function addLinksBatch(state, rawEntries) {
  const group = getActiveGroup(state);
  const existingUrls = new Set();
  for (const item of group.items) {
    if (item.type === "link") {
      existingUrls.add(item.url);
    } else if (item.type === "folder") {
      for (const child of item.items) {
        existingUrls.add(child.url);
      }
    }
  }

  const snapshot = createStateSnapshot(state);
  const added = [];
  let skipped = 0;

  for (const entry of rawEntries) {
    const urlCheck = normalizeHttpUrl(entry.url);
    if (!urlCheck.ok) {
      skipped += 1;
      continue;
    }
    if (existingUrls.has(urlCheck.url)) {
      skipped += 1;
      continue;
    }
    existingUrls.add(urlCheck.url);

    const title = typeof entry.title === "string" ? entry.title.trim().slice(0, 80) : "";
    const link = {
      type: "link",
      id: createId("lnk"),
      title: title || new URL(urlCheck.url).hostname.replace(/^www\./, ""),
      url: urlCheck.url,
    };
    if (isSafeRasterDataUrl(entry.icon)) {
      link.icon = entry.icon;
    }
    added.push(link);
  }

  if (added.length === 0) {
    return { state, addedCount: 0, skippedCount: skipped, snapshot: null };
  }

  const nextState = replaceActiveGroupItems(state, [...cloneItems(group.items), ...added]);
  await saveState(nextState);
  return { state: nextState, addedCount: added.length, skippedCount: skipped, snapshot };
}

export async function addLink(state, input) {
  const group = getActiveGroup(state);
  const item = {
    type: "link",
    id: createId("lnk"),
    title: input.title.trim().slice(0, 80),
    url: input.url,
  };
  if (isSafeRasterDataUrl(input.icon)) {
    item.icon = input.icon;
  }

  const nextState = replaceActiveGroupItems(state, [...group.items, item]);
  await saveState(nextState);
  return { state: nextState, item };
}

export async function updateLink(state, linkId, input) {
  const group = getActiveGroup(state);
  const nextItems = cloneItems(group.items).map((item) => {
    if (item.type === "link" && item.id === linkId) {
      const updated = {
        type: "link",
        id: item.id,
        title: input.title.trim().slice(0, 80),
        url: input.url,
      };
      if (isSafeRasterDataUrl(input.icon)) {
        updated.icon = input.icon;
      }
      return updated;
    }
    if (item.type === "folder") {
      return {
        ...item,
        items: item.items.map((child) => {
          if (child.id !== linkId) {
            return child;
          }
          const updated = {
            type: "link",
            id: child.id,
            title: input.title.trim().slice(0, 80),
            url: input.url,
          };
          if (isSafeRasterDataUrl(input.icon)) {
            updated.icon = input.icon;
          }
          return updated;
        }),
      };
    }
    return item;
  });

  const nextState = replaceActiveGroupItems(state, nextItems);
  await saveState(nextState);
  return { state: nextState };
}

export async function deleteItem(state, itemId) {
  const group = getActiveGroup(state);
  const location = findItemLocation(state, itemId);
  if (!location) {
    return { state, snapshot: null, removedItem: null, dissolvedFolderId: null };
  }

  const snapshot = createStateSnapshot(state);

  let rawNext;
  let dissolvedFolderId = null;

  if (location.folderId === null) {
    rawNext = cloneItems(group.items).filter((item) => item.id !== itemId);
  } else {
    rawNext = cloneItems(group.items).map((item) => {
      if (item.id !== location.folderId) {
        return item;
      }
      const remaining = item.items.filter((child) => child.id !== itemId);
      if (remaining.length <= 1) {
        dissolvedFolderId = item.id;
      }
      return { ...item, items: remaining };
    });
  }

  const nextState = replaceActiveGroupItems(state, normalizeFolders(rawNext));
  await saveState(nextState);
  return {
    state: nextState,
    snapshot,
    removedItem: location.item,
    dissolvedFolderId,
  };
}

export async function restoreStateSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.groups)) {
    return null;
  }
  const restored = createStateSnapshot(snapshot);
  await saveState(restored);
  return restored;
}

export async function reorderItem(state, draggedId, targetIndex) {
  const group = getActiveGroup(state);
  const items = cloneItems(group.items);
  const fromIndex = items.findIndex((item) => item.id === draggedId);
  if (fromIndex === -1) {
    return state;
  }

  const clampedRaw = Math.max(0, Math.min(targetIndex, items.length));
  const insertAt = clampedRaw > fromIndex ? clampedRaw - 1 : clampedRaw;
  if (insertAt === fromIndex) {
    return state;
  }

  const [moved] = items.splice(fromIndex, 1);
  items.splice(insertAt, 0, moved);

  const nextState = replaceActiveGroupItems(state, items);
  await saveState(nextState);
  return nextState;
}

export async function reorderInFolder(state, folderId, draggedLinkId, targetIndex) {
  const group = getActiveGroup(state);
  let changed = false;

  const items = cloneItems(group.items).map((item) => {
    if (item.type !== "folder" || item.id !== folderId) {
      return item;
    }
    const children = [...item.items];
    const fromIndex = children.findIndex((child) => child.id === draggedLinkId);
    if (fromIndex === -1) {
      return item;
    }
    const clampedRaw = Math.max(0, Math.min(targetIndex, children.length));
    const insertAt = clampedRaw > fromIndex ? clampedRaw - 1 : clampedRaw;
    if (insertAt === fromIndex) {
      return item;
    }
    const [moved] = children.splice(fromIndex, 1);
    children.splice(insertAt, 0, moved);
    changed = true;
    return { ...item, items: children };
  });

  if (!changed) {
    return state;
  }

  const nextState = replaceActiveGroupItems(state, items);
  await saveState(nextState);
  return nextState;
}

export async function createFolderFromLinks(state, sourceLinkId, targetLinkId, title = "Folder") {
  if (sourceLinkId === targetLinkId) {
    return { state, folder: null };
  }

  const group = getActiveGroup(state);
  const sourceLoc = findItemLocation(state, sourceLinkId);
  const targetLoc = findItemLocation(state, targetLinkId);
  if (
    !sourceLoc ||
    !targetLoc ||
    sourceLoc.item.type !== "link" ||
    targetLoc.item.type !== "link" ||
    targetLoc.folderId !== null
  ) {
    return { state, folder: null };
  }

  const items = cloneItems(group.items);
  const sourceLink = { ...sourceLoc.item };
  const targetLink = { ...targetLoc.item };
  const cleanTitle = (typeof title === "string" ? title.trim().slice(0, 80) : "") || "Folder";
  const folder = {
    type: "folder",
    id: createId("fld"),
    title: cleanTitle,
    items: [targetLink, sourceLink],
  };

  let nextItems;
  if (sourceLoc.folderId === null) {
    nextItems = items
      .map((item) => (item.id === targetLinkId ? folder : item))
      .filter((item) => item.id !== sourceLinkId);
  } else {
    nextItems = items.map((item) => {
      if (item.id === targetLinkId) {
        return folder;
      }
      if (item.id === sourceLoc.folderId) {
        return {
          ...item,
          items: item.items.filter((child) => child.id !== sourceLinkId),
        };
      }
      return item;
    });
  }

  const nextState = replaceActiveGroupItems(state, normalizeFolders(nextItems));
  await saveState(nextState);
  return { state: nextState, folder };
}

export async function moveLinkToFolder(state, linkId, folderId) {
  const sourceLoc = findItemLocation(state, linkId);
  const targetLoc = findItemLocation(state, folderId);
  if (
    !sourceLoc ||
    !targetLoc ||
    sourceLoc.item.type !== "link" ||
    targetLoc.item.type !== "folder" ||
    sourceLoc.folderId === folderId
  ) {
    return state;
  }

  const linkToMove = { ...sourceLoc.item };
  const group = getActiveGroup(state);
  let nextItems = cloneItems(group.items);

  if (sourceLoc.folderId === null) {
    nextItems = nextItems.filter((item) => item.id !== linkId);
  } else {
    nextItems = nextItems.map((item) =>
      item.id === sourceLoc.folderId
        ? { ...item, items: item.items.filter((child) => child.id !== linkId) }
        : item
    );
  }

  nextItems = nextItems.map((item) =>
    item.id === folderId ? { ...item, items: [...item.items, linkToMove] } : item
  );

  const nextState = replaceActiveGroupItems(state, normalizeFolders(nextItems));
  await saveState(nextState);
  return nextState;
}

export async function extractLinkFromFolder(state, folderId, linkId, targetGridIndex) {
  const group = getActiveGroup(state);
  const folderIndex = group.items.findIndex((item) => item.type === "folder" && item.id === folderId);
  if (folderIndex === -1) {
    return { state, dissolved: false, remainingLink: null };
  }

  const folder = group.items[folderIndex];
  const link = folder.items.find((child) => child.type === "link" && child.id === linkId);
  if (!link) {
    return { state, dissolved: false, remainingLink: null };
  }

  const remaining = folder.items.filter((child) => child.id !== linkId);
  const dissolved = remaining.length <= 1;
  const remainingLink = remaining.length === 1 ? { ...remaining[0] } : null;

  const nextItems = cloneItems(group.items);
  if (remaining.length === 0) {
    nextItems.splice(folderIndex, 1);
  } else if (remaining.length === 1) {
    nextItems.splice(folderIndex, 1, { ...remaining[0] });
  } else {
    nextItems[folderIndex] = { ...folder, items: remaining.map((child) => ({ ...child })) };
  }

  const fallbackIndex = folderIndex + 1;
  const desired =
    typeof targetGridIndex === "number" && Number.isFinite(targetGridIndex)
      ? Math.max(0, Math.min(targetGridIndex, nextItems.length))
      : Math.min(fallbackIndex, nextItems.length);

  nextItems.splice(desired, 0, { ...link });

  const nextState = replaceActiveGroupItems(state, normalizeFolders(nextItems));
  await saveState(nextState);
  return { state: nextState, dissolved, remainingLink };
}

export async function renameFolder(state, folderId, rawTitle) {
  const group = getActiveGroup(state);
  const title = (typeof rawTitle === "string" ? rawTitle.trim().slice(0, 80) : "") || "Folder";
  const nextItems = cloneItems(group.items).map((item) =>
    item.type === "folder" && item.id === folderId ? { ...item, title } : item
  );
  const nextState = replaceActiveGroupItems(state, nextItems);
  await saveState(nextState);
  return { state: nextState, title };
}

export async function dissolveFolder(state, folderId) {
  const group = getActiveGroup(state);
  const index = group.items.findIndex((item) => item.type === "folder" && item.id === folderId);
  if (index === -1) {
    return state;
  }
  const nextItems = cloneItems(group.items);
  const [folder] = nextItems.splice(index, 1);
  nextItems.splice(index, 0, ...folder.items.map((child) => ({ ...child })));
  const nextState = replaceActiveGroupItems(state, nextItems);
  await saveState(nextState);
  return nextState;
}

export async function resizeIconFile(file) {
  if (!file || !(file instanceof File)) {
    throw new Error("File gambar tidak valid.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Pilih file gambar (PNG, JPG, WebP, GIF, atau SVG).");
  }
  if (file.size > MAX_ICON_FILE_BYTES) {
    throw new Error("Ukuran file maksimal 5 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Gambar tidak bisa dibaca."));
      element.src = objectUrl;
    });

    const sourceWidth = img.naturalWidth || MAX_ICON_PX;
    const sourceHeight = img.naturalHeight || MAX_ICON_PX;
    const scale = Math.min(1, MAX_ICON_PX / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Gagal memproses gambar.");
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Re-encoding through canvas strips scripts from uploaded SVG files.
    const dataUrl = canvas.toDataURL("image/png");
    if (!isSafeRasterDataUrl(dataUrl)) {
      throw new Error("Format hasil ikon tidak didukung.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
