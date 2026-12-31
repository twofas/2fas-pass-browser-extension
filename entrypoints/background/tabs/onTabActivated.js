// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isTabIsPopupWindow from './isTabIsPopupWindow';
import updateNoAccountItem, { hideNoAccountItem } from '../contextMenu/updateNoAccountItem';
import getItems from '@/partials/sessionStorage/getItems';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import checkPromptCS from '@/partials/contentScript/checkPromptCS';
import tabIsInternal from '@/partials/functions/tabIsInternal';
import { sendDomainToPopupWindow, setBadgeLocked, setBadgeIcon, setBadgeText } from '../utils';
import countMatchedItems from '../utils/countMatchedItems';

/** 
* Function to handle tab activation in the browser.
* @async
* @param {Object} tab - The tab that was activated.
* @return {Promise<boolean>} A promise that resolves to true if the tab activation was handled successfully, false otherwise.
*/
const onTabActivated = async ({ tabId }) => {
  if (!tabId) {
    return false;
  }

  logger.debug(LOGGER_CONSTANTS.CATEGORIES.BACKGROUND, 'TabHandler - tab activated', { tabId });

  let configured;

  try {
    configured = await getConfiguredBoolean('configured');

    if (!configured) {
      throw new Error();
    } else {
      await setBadgeIcon(true, tabId).catch(() => {});
    }
  } catch {
    await setBadgeLocked(tabId).catch(() => {});
    return false;
  }

  let tab;

  try {
    tab = await browser.tabs.get(tabId);
  } catch {
    return false;
  }

  if (!tab || !tab.active) {
    return false;
  }

  if (!tab.url || tab.url === 'about:blank') {
    await hideNoAccountItem().catch(() => {});
    return false;
  }

  try {
    const [items, isPopupWindow] = await Promise.all([
      getItems().catch(() => []),
      isTabIsPopupWindow(tabId).catch(() => false)
    ]);

    // The vault is matched against the page once; the badge and the context menu get the count.
    const count = tab?.url ? countMatchedItems(items, tab.url) : null;

    if (tab?.url) {
      await setBadgeText(configured, items, tab.url, tabId, count).catch(e => CatchError(e));
    }

    if (!isPopupWindow) {
      const tasks = [
        sendDomainToPopupWindow(tabId).catch(() => {}),
        updateNoAccountItem(tabId, items, { url: tab?.url, count }).catch(() => {})
      ];

      // The page of a tab gets prompt.js when its DOM is parsed or the tab completes, but only while the tab is
      // active: a tab loaded (or still loading) in the background gets it on activation.
      if (!tab.discarded && !tabIsInternal(tab)) {
        tasks.push(checkPromptCS(tabId).catch(() => {}));
      }

      await Promise.all(tasks);
    }

    return true;
  } catch (e) {
    await CatchError(e);
    return false;
  }
};

export default onTabActivated;
