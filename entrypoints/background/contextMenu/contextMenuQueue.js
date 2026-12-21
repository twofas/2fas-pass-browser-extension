// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

let queue = Promise.resolve();

/**
* Function to run a context menu operation after every operation requested before it. The browser handles
* removeAll(), create() and update() in the order they were sent, so two builds running at once both clear the menu
* and then both fill it.
* @param {Function} task - The operation to run.
* @return {Promise<any>} A promise that settles with the result of the operation.
*/
export const enqueueContextMenuTask = task => {
  const result = queue.then(task);

  queue = result.catch(() => {});

  return result;
};

/**
* Function to remove every context menu item, in order with the other context menu operations.
* @return {Promise<void>} A promise that resolves when the items are removed.
*/
export const clearContextMenu = () => enqueueContextMenuTask(() => browser.contextMenus.removeAll());
