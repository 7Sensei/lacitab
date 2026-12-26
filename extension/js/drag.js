const DRAG_THRESHOLD_PX = 6;
const MERGE_HOLD_MS = 300;
const CENTER_INSET_X = 8;
const CENTER_INSET_Y = 4;
const AUTOSCROLL_EDGE_PX = 56;
const AUTOSCROLL_MAX_SPEED = 14;

export function attachDragController(options) {
  const {
    gridEl,
    scrollEl,
    groupBarEl,
    folderDialogEl,
    folderGridEl,
    onReorder,
    onReorderInFolder,
    onCreateFolder,
    onMoveToFolder,
    onMoveToGroup,
    onExtractFromFolder,
    onDragStart,
  } = options;

  const indicator = document.createElement("div");
  indicator.className = "drop-indicator";
  indicator.setAttribute("aria-hidden", "true");
  indicator.hidden = true;
  document.body.appendChild(indicator);

  let session = null;
  let suppressNextClick = false;
  let mergeTimerId = null;
  let autoScrollRaf = null;
  let lastPointerX = 0;
  let lastPointerY = 0;

  function stopAutoScroll() {
    if (autoScrollRaf !== null) {
      window.cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = null;
    }
  }

  function computeAutoScrollDelta() {
    if (!session || !session.active || session.folderId) {
      return { target: null, delta: 0 };
    }
    const usePanel =
      scrollEl &&
      scrollEl.scrollHeight > scrollEl.clientHeight + 1 &&
      getComputedStyle(scrollEl).overflowY !== "visible";

    if (usePanel) {
      const rect = scrollEl.getBoundingClientRect();
      if (lastPointerY < rect.top + AUTOSCROLL_EDGE_PX && scrollEl.scrollTop > 0) {
        const strength = Math.min(1, (rect.top + AUTOSCROLL_EDGE_PX - lastPointerY) / AUTOSCROLL_EDGE_PX);
        return { target: scrollEl, delta: -Math.max(2, Math.round(strength * AUTOSCROLL_MAX_SPEED)) };
      }
      const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
      if (lastPointerY > rect.bottom - AUTOSCROLL_EDGE_PX && scrollEl.scrollTop < maxScroll) {
        const strength = Math.min(1, (lastPointerY - (rect.bottom - AUTOSCROLL_EDGE_PX)) / AUTOSCROLL_EDGE_PX);
        return { target: scrollEl, delta: Math.max(2, Math.round(strength * AUTOSCROLL_MAX_SPEED)) };
      }
      return { target: null, delta: 0 };
    }

    if (lastPointerY < AUTOSCROLL_EDGE_PX && window.scrollY > 0) {
      const strength = Math.min(1, (AUTOSCROLL_EDGE_PX - lastPointerY) / AUTOSCROLL_EDGE_PX);
      return { target: window, delta: -Math.max(2, Math.round(strength * AUTOSCROLL_MAX_SPEED)) };
    }
    const maxDocScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (lastPointerY > window.innerHeight - AUTOSCROLL_EDGE_PX && window.scrollY < maxDocScroll) {
      const strength = Math.min(1, (lastPointerY - (window.innerHeight - AUTOSCROLL_EDGE_PX)) / AUTOSCROLL_EDGE_PX);
      return { target: window, delta: Math.max(2, Math.round(strength * AUTOSCROLL_MAX_SPEED)) };
    }
    return { target: null, delta: 0 };
  }

  function stepAutoScroll() {
    autoScrollRaf = null;
    const { target, delta } = computeAutoScrollDelta();
    if (!target || delta === 0) {
      return;
    }
    if (target === window) {
      window.scrollBy(0, delta);
    } else {
      target.scrollTop += delta;
    }
    evaluateTarget(lastPointerX, lastPointerY);
    autoScrollRaf = window.requestAnimationFrame(stepAutoScroll);
  }

  function ensureAutoScroll() {
    if (autoScrollRaf !== null) {
      return;
    }
    const { target } = computeAutoScrollDelta();
    if (target) {
      autoScrollRaf = window.requestAnimationFrame(stepAutoScroll);
    }
  }

  function clearMergeTimer() {
    if (mergeTimerId !== null) {
      window.clearTimeout(mergeTimerId);
      mergeTimerId = null;
    }
  }

  function clearHighlights() {
    indicator.hidden = true;
    folderDialogEl.classList.remove("is-extract-ready");
    for (const el of document.querySelectorAll(".is-merge-pending, .is-merge-target, .is-folder-drop-target, .is-group-drop-target")) {
      el.classList.remove("is-merge-pending", "is-merge-target", "is-folder-drop-target", "is-group-drop-target");
    }
  }

  function mountOverlay(hostEl) {
    if (indicator.parentNode !== hostEl) {
      hostEl.appendChild(indicator);
    }
  }

  function showIndicator(x, top, height) {
    indicator.style.left = `${Math.round(x)}px`;
    indicator.style.top = `${Math.round(top)}px`;
    indicator.style.height = `${Math.round(height)}px`;
    indicator.hidden = false;
  }

  function getDraggableTiles(containerEl) {
    return Array.from(containerEl.querySelectorAll('.tile-item[data-id]'));
  }

  function groupIntoRows(tiles) {
    const rows = [];
    for (const tile of tiles) {
      const rect = tile.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }
      const centerY = rect.top + rect.height / 2;
      const existing = rows.find((row) => Math.abs(row.centerY - centerY) < rect.height * 0.55);
      if (existing) {
        existing.entries.push({ tile, rect, index: -1 });
      } else {
        rows.push({ centerY, entries: [{ tile, rect, index: -1 }] });
      }
    }
    return rows;
  }

  function computeReorderSlot(containerEl, pointerX, pointerY, draggedId) {
    const allTiles = getDraggableTiles(containerEl);
    if (allTiles.length === 0) {
      return null;
    }

    const indexMap = new Map();
    allTiles.forEach((tile, idx) => indexMap.set(tile, idx));

    const rows = groupIntoRows(allTiles);
    if (rows.length === 0) {
      return null;
    }

    let bestRow = rows[0];
    let bestRowDist = Math.abs(pointerY - bestRow.centerY);
    for (const row of rows.slice(1)) {
      const dist = Math.abs(pointerY - row.centerY);
      if (dist < bestRowDist) {
        bestRow = row;
        bestRowDist = dist;
      }
    }

    const entries = bestRow.entries.map((entry) => ({
      ...entry,
      index: indexMap.get(entry.tile),
    }));
    entries.sort((a, b) => a.rect.left - b.rect.left);

    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const midX = entry.rect.left + entry.rect.width / 2;
      if (pointerX < midX) {
        const prev = entries[i - 1];
        const barX = prev ? (prev.rect.right + entry.rect.left) / 2 : entry.rect.left - 6;
        return {
          mode: "reorder",
          targetIndex: entry.index,
          barX,
          barTop: entry.rect.top + 8,
          barHeight: Math.max(48, entry.rect.height - 32),
          sameSlot: entry.tile.dataset.id === draggedId,
        };
      }
    }

    const last = entries[entries.length - 1];
    return {
      mode: "reorder",
      targetIndex: last.index + 1,
      barX: last.rect.right + 6,
      barTop: last.rect.top + 8,
      barHeight: Math.max(48, last.rect.height - 32),
      sameSlot: last.tile.dataset.id === draggedId,
    };
  }

  function findCenterTarget(containerEl, pointerX, pointerY, draggedId) {
    const tiles = getDraggableTiles(containerEl);
    for (const tile of tiles) {
      if (tile.dataset.id === draggedId) {
        continue;
      }
      const surface = tile.querySelector(".tile-surface");
      if (!surface) {
        continue;
      }
      const rect = surface.getBoundingClientRect();
      const insideCenter =
        pointerX >= rect.left + CENTER_INSET_X &&
        pointerX <= rect.right - CENTER_INSET_X &&
        pointerY >= rect.top + CENTER_INSET_Y &&
        pointerY <= rect.bottom - CENTER_INSET_Y;
      if (insideCenter) {
        return {
          tile,
          id: tile.dataset.id,
          type: tile.dataset.type,
        };
      }
    }
    return null;
  }

  function findGroupChipTarget(pointerX, pointerY) {
    if (!groupBarEl) {
      return null;
    }
    const chips = groupBarEl.querySelectorAll(".group-chip[data-group-id]");
    for (const chip of chips) {
      if (chip.getAttribute("aria-pressed") === "true") {
        continue;
      }
      const rect = chip.getBoundingClientRect();
      if (
        pointerX >= rect.left &&
        pointerX <= rect.right &&
        pointerY >= rect.top &&
        pointerY <= rect.bottom
      ) {
        return { chip, groupId: chip.dataset.groupId };
      }
    }
    return null;
  }

  function updateGhostPosition(pointerX, pointerY) {
    if (!session || !session.ghost) {
      return;
    }
    const x = pointerX - session.offsetX;
    const y = pointerY - session.offsetY;
    session.ghost.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function evaluateTarget(pointerX, pointerY) {
    if (!session || !session.active) {
      return;
    }

    // Dragging inside the open folder dialog either reorders or extracts on release outside.
    if (session.folderId) {
      const dialogRect = folderDialogEl.getBoundingClientRect();
      const isOutside =
        pointerX < dialogRect.left ||
        pointerX > dialogRect.right ||
        pointerY < dialogRect.top ||
        pointerY > dialogRect.bottom;

      clearMergeTimer();
      clearHighlights();

      if (isOutside) {
        folderDialogEl.classList.add("is-extract-ready");
        const gridRect = gridEl.getBoundingClientRect();
        const overGrid =
          !gridEl.hidden &&
          pointerX >= gridRect.left &&
          pointerX <= gridRect.right &&
          pointerY >= gridRect.top &&
          pointerY <= gridRect.bottom;
        const gridSlot = overGrid ? computeReorderSlot(gridEl, pointerX, pointerY, null) : null;
        if (gridSlot) {
          showIndicator(gridSlot.barX, gridSlot.barTop, gridSlot.barHeight);
        }
        session.dropAction = {
          mode: "extract",
          folderId: session.folderId,
          targetIndex: gridSlot ? gridSlot.targetIndex : undefined,
        };
        return;
      }

      const slot = computeReorderSlot(folderGridEl, pointerX, pointerY, session.draggedId);
      if (slot) {
        showIndicator(slot.barX, slot.barTop, slot.barHeight);
        session.dropAction = slot;
      } else {
        session.dropAction = null;
      }
      return;
    }

    const groupTarget = findGroupChipTarget(pointerX, pointerY);
    if (groupTarget && typeof onMoveToGroup === "function") {
      clearMergeTimer();
      clearHighlights();
      session.pendingMergeId = null;
      session.mergeReadyId = null;
      groupTarget.chip.classList.add("is-group-drop-target");
      session.dropAction = { mode: "to-group", groupId: groupTarget.groupId };
      return;
    }

    const centerTarget =
      session.draggedType === "link"
        ? findCenterTarget(gridEl, pointerX, pointerY, session.draggedId)
        : null;

    if (centerTarget && centerTarget.type === "folder") {
      clearMergeTimer();
      clearHighlights();
      session.pendingMergeId = null;
      session.mergeReadyId = null;
      centerTarget.tile.classList.add("is-folder-drop-target");
      session.dropAction = { mode: "to-folder", folderId: centerTarget.id };
      return;
    }

    if (centerTarget && centerTarget.type === "link") {
      if (session.mergeReadyId === centerTarget.id) {
        clearHighlights();
        centerTarget.tile.classList.add("is-merge-target");
        session.dropAction = { mode: "merge", targetId: centerTarget.id };
        return;
      }

      const slot = computeReorderSlot(gridEl, pointerX, pointerY, session.draggedId);
      clearHighlights();
      centerTarget.tile.classList.add("is-merge-pending");
      if (slot) {
        showIndicator(slot.barX, slot.barTop, slot.barHeight);
        session.dropAction = slot;
      }

      if (session.pendingMergeId !== centerTarget.id) {
        clearMergeTimer();
        session.pendingMergeId = centerTarget.id;
        const holdTargetId = centerTarget.id;
        const holdTargetTile = centerTarget.tile;
        mergeTimerId = window.setTimeout(() => {
          mergeTimerId = null;
          if (!session || !session.active || session.pendingMergeId !== holdTargetId) {
            return;
          }
          session.mergeReadyId = holdTargetId;
          clearHighlights();
          holdTargetTile.classList.add("is-merge-target");
          session.dropAction = { mode: "merge", targetId: holdTargetId };
        }, MERGE_HOLD_MS);
      }
      return;
    }

    clearMergeTimer();
    session.pendingMergeId = null;
    session.mergeReadyId = null;
    clearHighlights();

    const slot = computeReorderSlot(gridEl, pointerX, pointerY, session.draggedId);
    if (slot) {
      showIndicator(slot.barX, slot.barTop, slot.barHeight);
      session.dropAction = slot;
    } else {
      session.dropAction = null;
    }
  }

  function startVisualDrag(pointerX, pointerY) {
    if (!session) {
      return;
    }
    session.active = true;
    if (typeof onDragStart === "function") {
      onDragStart();
    }

    const surface = session.sourceTile.querySelector(".tile-surface");
    const rect = surface ? surface.getBoundingClientRect() : session.sourceTile.getBoundingClientRect();
    const ghost = (surface || session.sourceTile).cloneNode(true);
    ghost.classList.add("drag-ghost");
    ghost.style.width = `${Math.round(rect.width)}px`;
    ghost.style.height = `${Math.round(rect.height)}px`;
    ghost.setAttribute("aria-hidden", "true");

    const overlayHost = session.folderId ? folderDialogEl : document.body;
    mountOverlay(overlayHost);

    session.offsetX = rect.width / 2;
    session.offsetY = rect.height / 2;
    session.ghost = ghost;
    session.sourceTile.classList.add("is-dragging");
    document.body.classList.add("is-dragging-item");
    overlayHost.appendChild(ghost);

    updateGhostPosition(pointerX, pointerY);
    evaluateTarget(pointerX, pointerY);
  }

  function endDrag(commit) {
    if (!session) {
      return;
    }
    const finished = session;
    session = null;
    stopAutoScroll();
    clearMergeTimer();
    clearHighlights();
    document.body.classList.remove("is-dragging-item");

    if (finished.ghost && finished.ghost.parentNode) {
      finished.ghost.parentNode.removeChild(finished.ghost);
    }
    mountOverlay(document.body);
    if (finished.sourceTile) {
      finished.sourceTile.classList.remove("is-dragging");
    }

    if (!finished.active) {
      return;
    }

    suppressNextClick = true;
    window.setTimeout(() => {
      suppressNextClick = false;
    }, 0);

    if (!commit || !finished.dropAction) {
      return;
    }

    const action = finished.dropAction;
    if (action.mode === "extract") {
      onExtractFromFolder(action.folderId, finished.draggedId, action.targetIndex);
    } else if (action.mode === "merge") {
      onCreateFolder(finished.draggedId, action.targetId);
    } else if (action.mode === "to-folder") {
      onMoveToFolder(finished.draggedId, action.folderId);
    } else if (action.mode === "to-group") {
      onMoveToGroup(finished.draggedId, action.groupId);
    } else if (action.mode === "reorder" && !action.sameSlot) {
      if (finished.folderId) {
        onReorderInFolder(finished.folderId, finished.draggedId, action.targetIndex);
      } else {
        onReorder(finished.draggedId, action.targetIndex);
      }
    }
  }

  function onPointerDown(event) {
    if (event.button !== 0) {
      return;
    }
    if (event.target.closest(".tile-menu-btn") || event.target.closest(".tile-add")) {
      return;
    }
    const tile = event.target.closest(".tile-item[data-id]");
    if (!tile) {
      return;
    }
    const container = tile.closest("#folderGrid, #shortcutGrid");
    if (!container) {
      return;
    }

    session = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      draggedId: tile.dataset.id,
      draggedType: tile.dataset.type,
      folderId: tile.dataset.folderId || null,
      sourceTile: tile,
      active: false,
      ghost: null,
      offsetX: 0,
      offsetY: 0,
      pendingMergeId: null,
      mergeReadyId: null,
      dropAction: null,
    };
  }

  function onPointerMove(event) {
    if (!session || event.pointerId !== session.pointerId) {
      return;
    }

    if (!session.active) {
      const dx = event.clientX - session.startX;
      const dy = event.clientY - session.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
        return;
      }
      startVisualDrag(event.clientX, event.clientY);
    }

    event.preventDefault();
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    updateGhostPosition(event.clientX, event.clientY);
    evaluateTarget(event.clientX, event.clientY);
    ensureAutoScroll();
  }

  function onPointerUp(event) {
    if (!session || event.pointerId !== session.pointerId) {
      return;
    }
    endDrag(true);
  }

  function onPointerCancel(event) {
    if (!session || event.pointerId !== session.pointerId) {
      return;
    }
    endDrag(false);
  }

  function onKeyDown(event) {
    if (session && session.active && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      endDrag(false);
    }
  }

  function onClickCapture(event) {
    if (suppressNextClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressNextClick = false;
    }
  }

  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove, { passive: false });
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("pointercancel", onPointerCancel);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("click", onClickCapture, true);
  window.addEventListener("blur", () => endDrag(false));

  return {
    cancel: () => endDrag(false),
  };
}
