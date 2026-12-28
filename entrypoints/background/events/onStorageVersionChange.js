// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import initContextMenu from '../contextMenu/initContextMenu';
import { updateContextMenu, updateBadge, setBadgeLocked, notifyShareTabs } from '../utils';
import getItems from '@/partials/sessionStorage/getItems';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';

/**
* Function to rebuild the context menu and refresh its "no accounts" item. initContextMenu removes the menu when
* the user turned it off.
* @async
* @param {Array} items - The items to match against the active tab.
* @return {Promise<void>} A promise that resolves when the context menu is up to date.
*/
const refreshContextMenu = async items => {
  await initContextMenu();
  await updateContextMenu(items);
};

/**
* Function to handle changes in storage version. The badge and the context menu are updated independently: the
* context menu setting must never stop the badge.
* @async
* @param {number|undefined} newValue - The new storageVersion value. undefined when session was cleared.
* @return {Promise<void>} A promise that resolves when the storage version change is handled.
*/
const onStorageVersionChange = async newValue => {
  if (typeof newValue !== 'number') {
    await setBadgeLocked().catch(() => {});
    await notifyShareTabs(false).catch(() => {});
    await initContextMenu().catch(() => {});
    return;
  }

  const [items, configured] = await Promise.all([
    getItems().catch(() => []),
    getConfiguredBoolean().catch(() => false)
  ]);

  await Promise.all([
    updateBadge(configured, items).catch(() => {}),
    refreshContextMenu(items).catch(() => {})
  ]);
};

export default onStorageVersionChange;
