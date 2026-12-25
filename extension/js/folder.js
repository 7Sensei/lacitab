import { createLinkTile } from "./grid.js";

export function createFolderController(dom, callbacks) {
  let openFolderId = null;
  let returnFocusEl = null;
  let lastCommittedTitle = "";

  function isOpen() {
    return dom.dialog.open && openFolderId !== null;
  }

  function getOpenFolderId() {
    return openFolderId;
  }

  function render(folder) {
    if (!folder || folder.type !== "folder") {
      close();
      return;
    }

    openFolderId = folder.id;
    lastCommittedTitle = folder.title;
    dom.dialog.setAttribute("aria-label", `Folder ${folder.title}`);
    if (document.activeElement !== dom.titleInput) {
      dom.titleInput.value = folder.title;
    }

    const fragment = document.createDocumentFragment();
    for (const child of folder.items) {
      fragment.appendChild(
        createLinkTile(
          child,
          {
            onOpenMenu: callbacks.onOpenMenu,
          },
          { folderId: folder.id }
        )
      );
    }
    dom.grid.replaceChildren(fragment);
  }

  function open(folder, triggerEl, focusTitle = false) {
    returnFocusEl = triggerEl || document.activeElement;
    render(folder);
    if (!dom.dialog.open) {
      dom.dialog.showModal();
    }
    if (focusTitle) {
      dom.titleInput.focus();
      dom.titleInput.select();
    } else {
      const firstLink = dom.grid.querySelector(".tile-link");
      if (firstLink) {
        firstLink.focus();
      } else {
        dom.closeBtn.focus();
      }
    }
  }

  function close(nextFocusEl = null) {
    const focusTarget = nextFocusEl || returnFocusEl;
    openFolderId = null;
    dom.dialog.classList.remove("is-extract-ready");
    if (dom.dialog.open) {
      dom.dialog.close();
    }
    returnFocusEl = null;
    if (focusTarget && focusTarget.isConnected) {
      focusTarget.focus();
    }
  }

  async function commitTitle() {
    if (!openFolderId) {
      return;
    }
    const raw = dom.titleInput.value.trim();
    if (!raw) {
      dom.titleInput.value = lastCommittedTitle;
      return;
    }
    if (raw === lastCommittedTitle) {
      dom.titleInput.value = lastCommittedTitle;
      return;
    }
    const savedTitle = await callbacks.onRename(openFolderId, raw);
    if (typeof savedTitle === "string") {
      lastCommittedTitle = savedTitle;
      dom.titleInput.value = savedTitle;
      dom.dialog.setAttribute("aria-label", `Folder ${savedTitle}`);
    }
  }

  dom.titleInput.addEventListener("blur", () => {
    commitTitle();
  });

  dom.titleInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      dom.titleInput.blur();
      return;
    }
    if (event.key === "Escape") {
      dom.titleInput.value = lastCommittedTitle;
    }
  });

  dom.closeBtn.addEventListener("click", () => close());

  dom.dialog.addEventListener("click", (event) => {
    if (event.target === dom.dialog) {
      close();
    }
  });

  dom.dialog.addEventListener("close", () => {
    if (openFolderId !== null) {
      const target = returnFocusEl;
      openFolderId = null;
      returnFocusEl = null;
      dom.dialog.classList.remove("is-extract-ready");
      if (target && target.isConnected) {
        target.focus();
      }
    }
  });

  return {
    open,
    close,
    render,
    isOpen,
    getOpenFolderId,
  };
}
