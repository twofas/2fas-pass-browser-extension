// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { sendDomainToPopupWindow, setBadgeLocked, setBadgeIcon, setBadgeText } from '../utils';
import isTabIsPopupWindow from './isTabIsPopupWindow';
import updateNoAccountItem, { hideNoAccountItem } from '../contextMenu/updateNoAccountItem';
import getItems from '@/partials/sessionStorage/getItems';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import countMatchedItems from '../utils/countMatchedItems';

/** 
* Function to handle tab creation in the browser.
* @async
* @param {Object} tab - The tab that was created.
* @return {Promise<void>} A promise that resolves when the tab creation is complete.
*/
const onTabCreated = async tab => {
  if (!tab || !tab.active) {
    return false;
  }

  if (!tab.url || tab.url === 'about:blank') {
    await hideNoAccountItem().catch(() => {});
    return false;
  }

  logger.debug(LOGGER_CONSTANTS.CATEGORIES.BACKGROUND, 'TabHandler - tab created', { tabId: tab.id });

  let configured;

  try {
    configured = await getConfiguredBoolean('configured');

    if (!configured) {
      throw new Error();
    } else {
      await setBadgeIcon(true, tab.id).catch(() => {});
    }
  } catch {
    await setBadgeLocked(tab.id).catch(() => {});
    return false;
  }

  try {
    const [items, isPopupWindow] = await Promise.all([
      getItems().catch(() => []),
      isTabIsPopupWindow(tab.id).catch(() => false)
    ]);

    // The vault is matched against the page once; the badge and the context menu get the count.
    const count = tab?.url ? countMatchedItems(items, tab.url) : null;

    if (tab?.url && tab?.id) {
      await setBadgeText(configured, items, tab.url, tab.id, count).catch(e => CatchError(e));
    }

    if (!isPopupWindow) {
      await Promise.all([
        sendDomainToPopupWindow(tab.id),
        updateNoAccountItem(tab.id, items, { url: tab?.url, count })
      ]).catch(e => CatchError(e));
    }

    return true;
  } catch (e) {
    await CatchError(e);
    return false;
  }
};

export default onTabCreated;
