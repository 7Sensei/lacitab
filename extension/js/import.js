import { isSafeRasterDataUrl, validateBackupPayload } from "./store.js";

export async function fetchFirefoxTopSites() {
  // Explicit limit is required because Firefox defaults to 12.
  const sites = await browser.topSites.get({
    newtab: true,
    includeFavicon: true,
    limit: 100,
  });

  if (!Array.isArray(sites)) {
    return [];
  }

  return sites
    .filter((site) => site && typeof site.url === "string")
    .map((site) => ({
      title: typeof site.title === "string" ? site.title : "",
      url: site.url,
      icon: isSafeRasterDataUrl(site.favicon) ? site.favicon : null,
    }));
}

function collectBookmarkLinks(nodes, output) {
  for (const node of nodes) {
    if (!node || typeof node !== "object") {
      continue;
    }
    if (typeof node.url === "string") {
      output.push({
        title: typeof node.title === "string" ? node.title : "",
        url: node.url,
        icon: null,
      });
      continue;
    }
    if (Array.isArray(node.children)) {
      collectBookmarkLinks(node.children, output);
    }
  }
}

export async function fetchFirefoxBookmarks() {
  const tree = await browser.bookmarks.getTree();
  const collected = [];
  if (Array.isArray(tree)) {
    collectBookmarkLinks(tree, collected);
  }
  return collected;
}

export function downloadBackupJson(state, appearance = null) {
  const now = new Date();
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const filename = `lacitab-cadangan-${datePart}.json`;
  const payload = appearance
    ? {
        version: state.version,
        activeGroupId: state.activeGroupId,
        groups: state.groups,
        appearance: {
          mode: appearance.mode,
          color: appearance.color,
          layout: appearance.layout,
          dim: appearance.dim,
          blur: appearance.blur,
        },
      }
    : state;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export async function parseAndValidateBackupFile(file) {
  if (!file || !(file instanceof File)) {
    return { ok: false, error: "File cadangan tidak valid." };
  }

  let text;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: "File tidak bisa dibaca." };
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "File bukan JSON yang valid." };
  }

  return validateBackupPayload(parsed);
}
