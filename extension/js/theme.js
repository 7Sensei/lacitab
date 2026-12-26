const APPEARANCE_KEY = "lacitab_appearance";
const WALLPAPER_KEY = "lacitab_wallpaper";
const BOOT_CACHE_KEY = "lacitab_theme_boot";

export const VALID_MODES = ["auto", "light", "dark"];
export const VALID_COLORS = ["teal", "purple", "blue", "green", "pink", "orange"];
export const VALID_LAYOUTS = ["floating", "full", "half"];
export const MAX_WALLPAPER_WIDTH = 2560;
const MAX_WALLPAPER_FILE_BYTES = 20 * 1024 * 1024;
const MAX_DIM = 85;
const MAX_BLUR = 24;

const SAFE_WALLPAPER_PREFIXES = [
  "data:image/webp;base64,",
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
];

export const DEFAULT_APPEARANCE = {
  mode: "auto",
  color: "teal",
  layout: "floating",
  dim: 30,
  blur: 0,
};

export function isSafeWallpaperDataUrl(value) {
  if (typeof value !== "string") {
    return false;
  }
  return SAFE_WALLPAPER_PREFIXES.some((prefix) => value.startsWith(prefix));
}

function clampInt(value, min, max, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeAppearance(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_APPEARANCE };
  }
  const mode = VALID_MODES.includes(raw.mode) ? raw.mode : DEFAULT_APPEARANCE.mode;
  const color = VALID_COLORS.includes(raw.color) ? raw.color : DEFAULT_APPEARANCE.color;
  const layout = VALID_LAYOUTS.includes(raw.layout) ? raw.layout : DEFAULT_APPEARANCE.layout;
  const dim = clampInt(raw.dim, 0, MAX_DIM, DEFAULT_APPEARANCE.dim);
  const blur = clampInt(raw.blur, 0, MAX_BLUR, DEFAULT_APPEARANCE.blur);
  return { mode, color, layout, dim, blur };
}

export function validateAppearancePayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Pengaturan tampilan tidak valid." };
  }
  if (!VALID_MODES.includes(raw.mode)) {
    return { ok: false, error: `Mode tampilan "${String(raw.mode)}" tidak didukung.` };
  }
  if (!VALID_COLORS.includes(raw.color)) {
    return { ok: false, error: `Warna tema "${String(raw.color)}" tidak didukung.` };
  }
  // Optional for backups exported before Stage 6.
  let layout = DEFAULT_APPEARANCE.layout;
  if (raw.layout !== undefined) {
    if (!VALID_LAYOUTS.includes(raw.layout)) {
      return { ok: false, error: `Tata letak "${String(raw.layout)}" tidak didukung.` };
    }
    layout = raw.layout;
  }
  if (typeof raw.dim !== "number" || !Number.isFinite(raw.dim) || raw.dim < 0 || raw.dim > MAX_DIM) {
    return { ok: false, error: `Nilai redup harus antara 0 dan ${MAX_DIM}.` };
  }
  if (typeof raw.blur !== "number" || !Number.isFinite(raw.blur) || raw.blur < 0 || raw.blur > MAX_BLUR) {
    return { ok: false, error: `Nilai blur harus antara 0 dan ${MAX_BLUR}.` };
  }
  return {
    ok: true,
    appearance: {
      mode: raw.mode,
      color: raw.color,
      layout,
      dim: Math.round(raw.dim),
      blur: Math.round(raw.blur),
    },
  };
}

function resolveEffectiveMode(mode) {
  if (mode === "light" || mode === "dark") {
    return mode;
  }
  return globalThis.matchMedia && globalThis.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function writeBootCache(appearance) {
  try {
    if (globalThis.localStorage) {
      globalThis.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(appearance));
    }
  } catch {
    // Ignore storage quota/access errors; browser.storage.local remains authoritative.
  }
}

export function applyAppearance(appearance) {
  const clean = sanitizeAppearance(appearance);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolveEffectiveMode(clean.mode));
  root.setAttribute("data-accent", clean.color);
  root.setAttribute("data-layout", clean.layout);
  root.style.setProperty("--lacitab-wallpaper-dim", String(clean.dim / 100));
  root.style.setProperty("--lacitab-wallpaper-blur", `${clean.blur}px`);
  writeBootCache(clean);
  return clean;
}

export function applyWallpaper(dataUrl, layerEl, imageEl) {
  const valid = isSafeWallpaperDataUrl(dataUrl);
  if (!valid) {
    document.body.classList.remove("has-wallpaper");
    layerEl.hidden = true;
    imageEl.removeAttribute("src");
    return false;
  }
  imageEl.src = dataUrl;
  layerEl.hidden = false;
  document.body.classList.add("has-wallpaper");
  return true;
}

export async function loadAppearance() {
  const result = await browser.storage.local.get(APPEARANCE_KEY);
  return sanitizeAppearance(result[APPEARANCE_KEY]);
}

export async function saveAppearance(appearance) {
  const clean = sanitizeAppearance(appearance);
  await browser.storage.local.set({ [APPEARANCE_KEY]: clean });
  writeBootCache(clean);
  return clean;
}

export async function loadWallpaper() {
  const result = await browser.storage.local.get(WALLPAPER_KEY);
  const value = result[WALLPAPER_KEY];
  return isSafeWallpaperDataUrl(value) ? value : null;
}

export async function saveWallpaper(dataUrl) {
  if (!isSafeWallpaperDataUrl(dataUrl)) {
    throw new Error("Format gambar latar tidak valid.");
  }
  await browser.storage.local.set({ [WALLPAPER_KEY]: dataUrl });
  return dataUrl;
}

export async function removeWallpaper() {
  await browser.storage.local.remove(WALLPAPER_KEY);
}

export async function resizeWallpaperFile(file) {
  if (!file || !(file instanceof File)) {
    throw new Error("File gambar tidak valid.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Pilih file gambar (JPG, PNG, WebP, atau GIF).");
  }
  if (file.size > MAX_WALLPAPER_FILE_BYTES) {
    throw new Error("Ukuran file maksimal 20 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Gambar tidak bisa dibaca."));
      element.src = objectUrl;
    });

    const sourceWidth = img.naturalWidth || MAX_WALLPAPER_WIDTH;
    const sourceHeight = img.naturalHeight || 1;
    const scale = sourceWidth > MAX_WALLPAPER_WIDTH ? MAX_WALLPAPER_WIDTH / sourceWidth : 1;
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Gagal memproses gambar.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    // Re-encoding through canvas enforces max width and strips embedded metadata/scripts.
    const dataUrl = canvas.toDataURL("image/webp", 0.85);
    if (isSafeWallpaperDataUrl(dataUrl)) {
      return dataUrl;
    }
    const fallback = canvas.toDataURL("image/jpeg", 0.85);
    if (isSafeWallpaperDataUrl(fallback)) {
      return fallback;
    }
    throw new Error("Format hasil gambar latar tidak didukung.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
