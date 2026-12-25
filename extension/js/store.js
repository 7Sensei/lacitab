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
  // Keep folder entries intact so Stage 2 reads existing storage without data loss.
  if (raw.type === "folder" && Array.isArray(raw.items)) {
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id : createId("fld");
    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "Folder";
    return {
      type: "folder",
      id,
      title: title || "Folder",
      items: raw.items.map(sanitizeLink).filter(Boolean),
    };
  }
  return null;
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.groups) || raw.groups.length === 0) {
    return createDefaultState();
  }

  const groups = raw.groups
    .filter((group) => group && typeof group === "object")
    .map((group) => {
      const id = typeof group.id === "string" && group.id.trim() ? group.id : createId("grp");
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

export function getActiveGroup(state) {
  return state.groups.find((group) => group.id === state.activeGroupId) || state.groups[0];
}

export async function loadState() {
  const result = await browser.storage.local.get(STORAGE_KEY);
  return sanitizeState(result[STORAGE_KEY]);
}

export async function saveState(state) {
  await browser.storage.local.set({ [STORAGE_KEY]: state });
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

  const nextState = {
    ...state,
    groups: state.groups.map((current) =>
      current.id === group.id ? { ...current, items: [...current.items, item] } : current
    ),
  };

  await saveState(nextState);
  return { state: nextState, item };
}

export async function updateLink(state, linkId, input) {
  const group = getActiveGroup(state);
  const nextState = {
    ...state,
    groups: state.groups.map((current) => {
      if (current.id !== group.id) {
        return current;
      }
      return {
        ...current,
        items: current.items.map((item) => {
          if (item.type !== "link" || item.id !== linkId) {
            return item;
          }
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
        }),
      };
    }),
  };

  await saveState(nextState);
  return { state: nextState };
}

export async function deleteLink(state, linkId) {
  const group = getActiveGroup(state);
  const index = group.items.findIndex((item) => item.type === "link" && item.id === linkId);
  if (index === -1) {
    return { state, removed: null };
  }

  const item = group.items[index];
  const nextState = {
    ...state,
    groups: state.groups.map((current) => {
      if (current.id !== group.id) {
        return current;
      }
      return {
        ...current,
        items: current.items.filter((_, idx) => idx !== index),
      };
    }),
  };

  await saveState(nextState);
  return {
    state: nextState,
    removed: { groupId: group.id, index, item },
  };
}

export async function restoreLink(state, removed) {
  if (!removed || !removed.item) {
    return state;
  }

  const nextState = {
    ...state,
    groups: state.groups.map((group) => {
      if (group.id !== removed.groupId) {
        return group;
      }
      const nextItems = [...group.items];
      const targetIndex = Math.max(0, Math.min(removed.index, nextItems.length));
      nextItems.splice(targetIndex, 0, removed.item);
      return { ...group, items: nextItems };
    }),
  };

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
