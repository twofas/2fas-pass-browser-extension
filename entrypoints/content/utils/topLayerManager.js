// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const REATTACH_LIMIT = 5;
const REATTACH_WINDOW_MS = 2000;

/**
 * Manages the shadow host position relative to top layer elements (modal dialogs, popovers).
 * When a website opens a modal dialog, the dialog is placed in the browser's "top layer" which
 * renders above all other content including elements with max z-index. This manager detects
 * when top layer elements are opened and moves the shadow host inside them to ensure our
 * overlays remain visible.
 * @param {HTMLElement} shadowHost - The shadow host element to manage
 * @param {Function} disconnectStyleObserver - Function to disconnect the style observer
 * @param {Function} reconnectStyleObserver - Function to reconnect the style observer
 * @return {Object} Object containing the cleanup, pause, resume and ensureAttached functions
 */
const topLayerManager = (shadowHost, disconnectStyleObserver, reconnectStyleObserver) => {
  let currentTopLayerElement = null;
  let originalParent = null;
  let bodyObserver = null;
  let isPaused = false;
  let reattachWindowStart = 0;
  let reattachCount = 0;
  const dialogCloseHandlers = new Map();

  const moveShadowHostToTopLayer = topLayerElement => {
    if (currentTopLayerElement === topLayerElement) {
      return;
    }

    if (!shadowHost || !topLayerElement) {
      return;
    }

    if (!originalParent) {
      originalParent = shadowHost.parentElement;
    }

    disconnectStyleObserver();

    try {
      topLayerElement.appendChild(shadowHost);
      currentTopLayerElement = topLayerElement;
    } catch (e) {
      CatchError(e);

      if (originalParent && !shadowHost.parentElement) {
        originalParent.appendChild(shadowHost);
      }
    }

    reconnectStyleObserver();
  };

  /**
  * Gets the element the host lives in outside a top layer element: the parent it had first, or the body when that
  * parent is gone (a page that replaces its body leaves the old one detached).
  * @return {HTMLElement|null} The parent to attach the host to, null when the document has no body yet.
  */
  const getHomeParent = () => {
    if (originalParent && !originalParent.isConnected) {
      originalParent = null;
    }

    return originalParent || document.body || null;
  };

  const moveShadowHostToBody = () => {
    if (!shadowHost) {
      return;
    }

    const targetParent = getHomeParent();

    if (!targetParent) {
      return;
    }

    disconnectStyleObserver();

    try {
      if (shadowHost.parentElement !== targetParent) {
        targetParent.appendChild(shadowHost);
      }
    } catch (e) {
      CatchError(e);

      if (!shadowHost.parentElement) {
        document.body.appendChild(shadowHost);
      }
    }

    currentTopLayerElement = null;
    reconnectStyleObserver();
  };

  const ensureShadowHostInDocument = () => {
    if (!shadowHost) {
      return;
    }

    if (!shadowHost.isConnected) {
      const targetParent = getHomeParent();

      if (!targetParent) {
        return;
      }

      disconnectStyleObserver();

      try {
        targetParent.appendChild(shadowHost);
      } catch (e) {
        CatchError(e);

        if (document.body) {
          document.body.appendChild(shadowHost);
        }
      }

      currentTopLayerElement = null;
      reconnectStyleObserver();
    }
  };

  /**
  * Puts a detached host back from the mutation observer, a limited number of times per time window: a page that
  * removes foreign nodes on every mutation must not be answered forever. ensureAttached() has no such limit.
  * @return {void}
  */
  const reattachDetachedHost = () => {
    if (!shadowHost || shadowHost.isConnected) {
      return;
    }

    const now = Date.now();

    if (now - reattachWindowStart > REATTACH_WINDOW_MS) {
      reattachWindowStart = now;
      reattachCount = 0;
    }

    if (reattachCount >= REATTACH_LIMIT) {
      return;
    }

    reattachCount++;
    ensureShadowHostInDocument();
  };

  const findActiveTopLayerElement = () => {
    try {
      const modalDialogs = document.querySelectorAll('dialog:modal');

      if (modalDialogs.length > 0) {
        return modalDialogs[modalDialogs.length - 1];
      }

      const popovers = document.querySelectorAll('[popover]:popover-open');

      if (popovers.length > 0) {
        return popovers[popovers.length - 1];
      }
    } catch {
      return null;
    }

    return null;
  };

  const handleTopLayerChange = () => {
    if (isPaused) {
      return;
    }

    ensureShadowHostInDocument();

    const activeTopLayer = findActiveTopLayerElement();

    if (activeTopLayer) {
      moveShadowHostToTopLayer(activeTopLayer);
    } else if (currentTopLayerElement) {
      moveShadowHostToBody();
    }
  };

  const handleDialogClose = () => {
    setTimeout(() => {
      handleTopLayerChange();
    }, 0);
  };

  const trackDialog = dialog => {
    if (dialogCloseHandlers.has(dialog)) {
      return;
    }

    const closeHandler = () => handleDialogClose();
    dialogCloseHandlers.set(dialog, closeHandler);
    dialog.addEventListener('close', closeHandler);
  };

  const untrackDialog = dialog => {
    const closeHandler = dialogCloseHandlers.get(dialog);

    if (closeHandler) {
      dialog.removeEventListener('close', closeHandler);
      dialogCloseHandlers.delete(dialog);
    }
  };

  const pruneDetachedDialogs = () => {
    if (dialogCloseHandlers.size === 0) {
      return;
    }

    for (const dialog of dialogCloseHandlers.keys()) {
      if (!dialog.isConnected) {
        untrackDialog(dialog);
      }
    }
  };

  const handleToggleEvent = event => {
    const target = event.target;

    if (target && target.hasAttribute && target.hasAttribute('popover')) {
      setTimeout(() => {
        handleTopLayerChange();
      }, 0);
    }
  };

  const handleDialogOpenChange = dialog => {
    trackDialog(dialog);

    setTimeout(() => {
      try {
        if (dialog.matches(':modal')) {
          handleTopLayerChange();
        }
      } catch {
        handleTopLayerChange();
      }
    }, 0);
  };

  const setupBodyObserver = () => {
    const checkRemovedNode = node => {
      if (!currentTopLayerElement) {
        return false;
      }

      if (node === currentTopLayerElement) {
        return true;
      }

      if (node.contains && node.contains(currentTopLayerElement)) {
        return true;
      }

      return false;
    };

    const observer = new MutationObserver(mutations => {
      let hasRemovedNodes = false;

      for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
          const target = mutation.target;

          if (target && target.tagName === 'DIALOG') {
            handleDialogOpenChange(target);
          }

          continue;
        }

        if (mutation.type === 'childList' && mutation.removedNodes.length > 0) {
          hasRemovedNodes = true;

          mutation.removedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (checkRemovedNode(node)) {
                ensureShadowHostInDocument();
              }
            }
          });
        }
      }

      if (hasRemovedNodes) {
        pruneDetachedDialogs();
      }

      // The page may remove the host itself or replace the body it sits in (Turbo visits, body.innerHTML).
      reattachDetachedHost();
    });

    observer.observe(document.documentElement, {
      attributeFilter: ['open'],
      attributes: true,
      childList: true,
      subtree: true
    });

    document.querySelectorAll('dialog').forEach(dialog => {
      trackDialog(dialog);
    });

    return {
      disconnect: () => {
        observer.disconnect();
      }
    };
  };

  const startObserving = () => {
    document.addEventListener('toggle', handleToggleEvent, true);
    bodyObserver = setupBodyObserver();
  };

  const stopObserving = () => {
    document.removeEventListener('toggle', handleToggleEvent, true);

    if (bodyObserver) {
      bodyObserver.disconnect();
      bodyObserver = null;
    }

    dialogCloseHandlers.forEach((closeHandler, dialog) => {
      dialog.removeEventListener('close', closeHandler);
    });
    dialogCloseHandlers.clear();
  };

  startObserving();

  setTimeout(() => {
    handleTopLayerChange();
  }, 100);

  const pause = () => {
    if (isPaused) {
      return;
    }

    isPaused = true;
    stopObserving();
  };

  const resume = () => {
    if (!isPaused) {
      return;
    }

    isPaused = false;
    startObserving();
    handleTopLayerChange();
  };

  const cleanup = () => {
    stopObserving();

    if (currentTopLayerElement) {
      moveShadowHostToBody();
    }

    currentTopLayerElement = null;
    originalParent = null;
    isPaused = false;
  };

  /**
  * Puts the host back into the document when the page detached it. Called before the extension shows anything in
  * it, also while the manager is paused.
  * @return {void}
  */
  const ensureAttached = () => {
    ensureShadowHostInDocument();
  };

  return { cleanup, pause, resume, ensureAttached };
};

export default topLayerManager;
