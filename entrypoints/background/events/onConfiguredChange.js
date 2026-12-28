// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import initContextMenu from '../contextMenu/initContextMenu';
import { updateBadge, updateContextMenu, setBadgeLocked, notifyShareTabs } from '../utils';
import getItems from '@/partials/sessionStorage/getItems';
import injectPromptCSIntoActiveTabs from '../tabs/injectPromptCSIntoActiveTabs';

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
* Function to handle changes in configuration. The badge, the share tabs and the context menu are updated
* independently: the context menu setting must never stop the others.
* @async
* @param {any} newValue - The new value of the configuration.
* @return {Promise<boolean>} A promise that resolves to true if the configuration change is handled successfully, otherwise false.
*/
const onConfiguredChange = async newValue => {
  if (newValue === true) {
    injectPromptCSIntoActiveTabs().catch(() => {});
  }

  try {
    if (newValue === true) {
      const items = await getItems(['Login', 'PaymentCard']).catch(() => []);

      await Promise.all([
        updateBadge(true, items).catch(() => {}),
        refreshContextMenu(items).catch(() => {}),
        notifyShareTabs(true).catch(() => {})
      ]);
    } else {
      await Promise.all([
        setBadgeLocked().catch(() => {}),
        initContextMenu().catch(() => {}),
        notifyShareTabs(false).catch(() => {})
      ]);
    }

    return true;
  } catch (e) {
    await CatchError(e);
    return false;
  }
};

export default onConfiguredChange;
