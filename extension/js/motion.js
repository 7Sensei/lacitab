const SPRING_FALLBACK =
  "linear(0, 0.012, 0.05, 0.11, 0.19, 0.29, 0.4, 0.51, 0.62, 0.72, 0.81, 0.89, 0.95, 1, 1.03, 1.045, 1.048, 1.042, 1.032, 1.02, 1.009, 1.002, 0.998, 0.997, 0.998, 0.999, 1)";
const EXIT_FALLBACK = "cubic-bezier(0.3, 0, 0.8, 0.15)";
const ENTER_MS = 380;
const FOLDER_ENTER_MS = 420;
const EXIT_MS = 220;
const MENU_EXIT_MS = 200;
const FLIP_MS = 360;

const states = new WeakMap();

export function prefersReducedMotion() {
  return Boolean(
    globalThis.matchMedia && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getEasing(varName, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return value || fallback;
}

function getState(el) {
  let state = states.get(el);
  if (!state) {
    state = { token: 0, closing: false, anim: null, timer: null };
    states.set(el, state);
  }
  return state;
}

export function cancelMotion(el) {
  const state = getState(el);
  state.token += 1;
  state.closing = false;
  if (state.timer !== null) {
    window.clearTimeout(state.timer);
    state.timer = null;
  }
  if (state.anim) {
    try {
      state.anim.cancel();
    } catch {
      // Ignore already-finished animations.
    }
    state.anim = null;
  }
  el.classList.remove("is-closing");
  el.style.transform = "";
  el.style.opacity = "";
  return state.token;
}

function runAnimated(el, keyframes, options, onDone) {
  const state = getState(el);
  const myToken = state.token;
  let finished = false;

  const finalize = () => {
    if (finished || state.token !== myToken) {
      return;
    }
    finished = true;
    if (state.timer !== null) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    state.anim = null;
    if (onDone) {
      onDone();
    }
  };

  if (typeof el.animate !== "function") {
    finalize();
    return;
  }

  try {
    const anim = el.animate(keyframes, options);
    state.anim = anim;
    anim.onfinish = finalize;
    anim.oncancel = () => {
      if (state.token === myToken) {
        state.anim = null;
      }
    };
    state.timer = window.setTimeout(finalize, options.duration + 60);
  } catch {
    finalize();
  }
}

function getTileOriginRect(sourceEl) {
  if (!sourceEl || !sourceEl.isConnected) {
    return null;
  }
  const surface = sourceEl.querySelector
    ? sourceEl.querySelector(".tile-surface") || sourceEl
    : sourceEl;
  const rect = surface.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    return null;
  }
  return rect;
}

function computeOriginTransform(dialogEl, originRect) {
  const dialogRect = dialogEl.getBoundingClientRect();
  if (!originRect || dialogRect.width === 0 || dialogRect.height === 0) {
    return "scale(0.92)";
  }
  const dx = originRect.left + originRect.width / 2 - (dialogRect.left + dialogRect.width / 2);
  const dy = originRect.top + originRect.height / 2 - (dialogRect.top + dialogRect.height / 2);
  const sx = Math.max(0.14, originRect.width / dialogRect.width);
  const sy = Math.max(0.14, originRect.height / dialogRect.height);
  return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

export function openDialogAnimated(dialogEl, { folderOriginEl = null } = {}) {
  cancelMotion(dialogEl);
  if (!dialogEl.open) {
    dialogEl.showModal();
  }
  if (prefersReducedMotion()) {
    return;
  }

  const isFolder = folderOriginEl !== null;
  const fromTransform = isFolder
    ? computeOriginTransform(dialogEl, getTileOriginRect(folderOriginEl))
    : "scale(0.92)";
  const spring = getEasing("--lacitab-motion-spring", SPRING_FALLBACK);

  runAnimated(
    dialogEl,
    [
      { opacity: 0, transform: fromTransform },
      { opacity: 1, transform: "translate3d(0, 0, 0) scale(1, 1)" },
    ],
    {
      duration: isFolder ? FOLDER_ENTER_MS : ENTER_MS,
      easing: spring,
    }
  );
}

export function closeDialogAnimated(dialogEl, { folderOriginEl = null, onClosed = null } = {}) {
  if (!dialogEl.open) {
    cancelMotion(dialogEl);
    if (onClosed) {
      onClosed();
    }
    return;
  }

  const state = getState(dialogEl);
  if (state.closing) {
    return;
  }

  if (prefersReducedMotion()) {
    cancelMotion(dialogEl);
    dialogEl.close();
    if (onClosed) {
      onClosed();
    }
    return;
  }

  cancelMotion(dialogEl);
  state.closing = true;
  dialogEl.classList.add("is-closing");

  const toTransform = folderOriginEl
    ? computeOriginTransform(dialogEl, getTileOriginRect(folderOriginEl))
    : "scale(0.92)";
  const exitEasing = getEasing("--lacitab-motion-exit", EXIT_FALLBACK);

  runAnimated(
    dialogEl,
    [
      { opacity: 1, transform: "translate3d(0, 0, 0) scale(1, 1)" },
      { opacity: 0, transform: toTransform },
    ],
    {
      duration: EXIT_MS,
      easing: exitEasing,
      fill: "forwards",
    },
    () => {
      state.closing = false;
      dialogEl.classList.remove("is-closing");
      if (dialogEl.open) {
        dialogEl.close();
      }
      cancelMotion(dialogEl);
      if (onClosed) {
        onClosed();
      }
    }
  );
}

export function animateOverlayEnter(el, baseTransform = "") {
  cancelMotion(el);
  el.hidden = false;
  if (prefersReducedMotion()) {
    return;
  }
  const prefix = baseTransform ? `${baseTransform} ` : "";
  const spring = getEasing("--lacitab-motion-spring", SPRING_FALLBACK);
  runAnimated(
    el,
    [
      { opacity: 0, transform: `${prefix}scale(0.92)` },
      { opacity: 1, transform: `${prefix}scale(1)` },
    ],
    { duration: ENTER_MS, easing: spring }
  );
}

export function animateOverlayExit(el, onHidden, baseTransform = "") {
  if (el.hidden) {
    cancelMotion(el);
    if (onHidden) {
      onHidden();
    }
    return;
  }
  const state = getState(el);
  if (state.closing) {
    return;
  }
  if (prefersReducedMotion()) {
    cancelMotion(el);
    el.hidden = true;
    if (onHidden) {
      onHidden();
    }
    return;
  }

  cancelMotion(el);
  state.closing = true;
  const prefix = baseTransform ? `${baseTransform} ` : "";
  const exitEasing = getEasing("--lacitab-motion-exit", EXIT_FALLBACK);

  runAnimated(
    el,
    [
      { opacity: 1, transform: `${prefix}scale(1)` },
      { opacity: 0, transform: `${prefix}scale(0.94)` },
    ],
    {
      duration: MENU_EXIT_MS,
      easing: exitEasing,
      fill: "forwards",
    },
    () => {
      state.closing = false;
      el.hidden = true;
      cancelMotion(el);
      if (onHidden) {
        onHidden();
      }
    }
  );
}

export function captureTileRects(containerEl) {
  const rects = new Map();
  if (!containerEl || prefersReducedMotion()) {
    return rects;
  }
  for (const tile of containerEl.querySelectorAll(".tile-item[data-id]")) {
    rects.set(tile.dataset.id, tile.getBoundingClientRect());
  }
  return rects;
}

export function playFlip(containerEl, prevRects) {
  if (!containerEl || !prevRects || prevRects.size === 0 || prefersReducedMotion()) {
    return;
  }
  const spring = getEasing("--lacitab-motion-spring", SPRING_FALLBACK);

  for (const tile of containerEl.querySelectorAll(".tile-item[data-id]")) {
    const before = prevRects.get(tile.dataset.id);
    if (!before) {
      continue;
    }
    const after = tile.getBoundingClientRect();
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
      continue;
    }
    if (typeof tile.animate === "function") {
      tile.animate(
        [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: FLIP_MS, easing: spring }
      );
    }
  }
}
