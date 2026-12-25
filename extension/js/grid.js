import { isSafeRasterDataUrl } from "./store.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export function getInitialLetter(title, url) {
  const fromTitle = typeof title === "string" ? title.trim() : "";
  const titleMatch = fromTitle.match(/[\p{L}\p{N}]/u);
  if (titleMatch) {
    return titleMatch[0].toUpperCase();
  }
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const hostMatch = host.match(/[\p{L}\p{N}]/u);
    if (hostMatch) {
      return hostMatch[0].toUpperCase();
    }
  } catch {
    // Fall through to default marker when URL is incomplete during live form typing.
  }
  return "?";
}

function getFaviconUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return `${parsed.origin}/favicon.ico`;
    }
  } catch {
    return null;
  }
  return null;
}

function createIconSvg(kind) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "btn-icon");

  if (kind === "more") {
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "currentColor");
    for (const cy of [5, 12, 19]) {
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", String(cy));
      circle.setAttribute("r", "1.8");
      svg.appendChild(circle);
    }
    return svg;
  }

  svg.setAttribute("width", "24");
  svg.setAttribute("height", "24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M12 5v14M5 12h14");
  svg.appendChild(path);
  return svg;
}

function applyInitialFallback(surface, item) {
  surface.replaceChildren();
  surface.classList.remove("tile-surface--custom");
  surface.classList.add("tile-surface--initial");
  const letter = document.createElement("span");
  letter.className = "tile-initial";
  letter.setAttribute("aria-hidden", "true");
  letter.textContent = getInitialLetter(item.title, item.url);
  surface.appendChild(letter);
}

function createTileSurface(item) {
  const surface = document.createElement("span");
  surface.className = "tile-surface";

  if (isSafeRasterDataUrl(item.icon)) {
    surface.classList.add("tile-surface--custom");
    const img = document.createElement("img");
    img.className = "tile-img--uploaded";
    img.src = item.icon;
    img.alt = "";
    img.width = 64;
    img.height = 64;
    img.decoding = "async";
    img.addEventListener("error", () => applyInitialFallback(surface, item), { once: true });
    surface.appendChild(img);
    return surface;
  }

  const faviconUrl = getFaviconUrl(item.url);
  if (faviconUrl) {
    const img = document.createElement("img");
    img.className = "tile-img--favicon";
    img.src = faviconUrl;
    img.alt = "";
    img.width = 36;
    img.height = 36;
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => applyInitialFallback(surface, item), { once: true });
    img.addEventListener(
      "load",
      () => {
        if (img.naturalWidth === 0 || img.naturalHeight === 0) {
          applyInitialFallback(surface, item);
        }
      },
      { once: true }
    );
    surface.appendChild(img);
    return surface;
  }

  applyInitialFallback(surface, item);
  return surface;
}

function createLinkTile(item, handlers) {
  const li = document.createElement("li");
  li.className = "tile-item";
  li.dataset.id = item.id;

  const anchor = document.createElement("a");
  anchor.className = "tile-link";
  anchor.href = item.url;
  anchor.title = item.title;

  const surface = createTileSurface(item);
  const label = document.createElement("span");
  label.className = "tile-label";
  label.textContent = item.title;

  anchor.appendChild(surface);
  anchor.appendChild(label);

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "tile-menu-btn";
  menuBtn.setAttribute("aria-haspopup", "menu");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-label", `Menu pintasan ${item.title}`);
  menuBtn.appendChild(createIconSvg("more"));

  menuBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const rect = menuBtn.getBoundingClientRect();
    handlers.onOpenMenu(item, { x: rect.right, y: rect.bottom }, menuBtn);
  });

  li.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    handlers.onOpenMenu(item, { x: event.clientX, y: event.clientY }, menuBtn);
  });

  li.appendChild(anchor);
  li.appendChild(menuBtn);
  return li;
}

function createAddTile(onAdd) {
  const li = document.createElement("li");
  li.className = "tile-item";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "tile-add";
  button.addEventListener("click", () => onAdd(button));

  const surface = document.createElement("span");
  surface.className = "tile-surface tile-surface--add";
  surface.appendChild(createIconSvg("plus"));

  const label = document.createElement("span");
  label.className = "tile-label";
  label.textContent = "Tambah";

  button.appendChild(surface);
  button.appendChild(label);
  li.appendChild(button);
  return li;
}

export function renderGrid(gridElement, items, handlers) {
  const fragment = document.createDocumentFragment();
  for (const item of items) {
    if (item.type === "link") {
      fragment.appendChild(createLinkTile(item, handlers));
    }
  }
  fragment.appendChild(createAddTile(handlers.onAdd));
  gridElement.replaceChildren(fragment);
}
