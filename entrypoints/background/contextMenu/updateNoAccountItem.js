// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getItems from '@/partials/sessionStorage/getItems';
import URIMatcher from '@/partials/URIMatcher';
import { enqueueContextMenuTask } from './contextMenuQueue';

const NO_ACCOUNTS_ITEM_ID = '2fas-pass-no-accounts';

/**
* Function to set the visibility of the "no accounts" item.
* @async
* @param {boolean} visible - Whether the item should be visible.
* @return {Promise<boolean>} True if the item is updated successfully, otherwise false.
*/
const setNoAccountItemVisible = async visible => {
  try {
    await browser.contextMenus.update(NO_ACCOUNTS_ITEM_ID, { visible });
    return true;
  } catch {
    return false;
  }
};

/**
* Function to decide whether the "no accounts" item should be visible for the tab.
* @async
* @param {number} tabId - The ID of the tab.
* @param {Array|null} items - The list of items to match against the URL.
* @param {{ url: string, count: number|null }|null} [match=null] - The number of items matching a page, when the caller already knows it.
* @return {Promise<boolean|null>} The visibility, or null when it cannot be decided (e.g. the tab URL is not known).
*/
const getNoAccountItemVisibility = async (tabId, items, match = null) => {
  let tab;

  if (!tabId) {
    return null;
  }

  try {
    tab = await browser.tabs.get(tabId);
  } catch {}

  if (!tab?.url || tab.url === 'about:blank') {
    return null;
  }

  // A caller that already matched the vault against this very page hands over the count.
  if (match?.url === tab.url && Number.isInteger(match?.count) && match.count >= 0) {
    return match.count === 0;
  }

  try {
    if (!items) {
      items = await getItems();
    }
  } catch (e) {
    await CatchError(e);
    return null;
  }

  if (!items || items.length === 0) {
    return false;
  }

  try {
    return URIMatcher.getMatchedAccounts(items, tab.url).length === 0;
  } catch {
    return null;
  }
};

/**
* Function to hide the "no accounts" item, in order with the other context menu operations.
* @return {Promise<boolean>} A promise that resolves to true if the item is hidden successfully, otherwise false.
*/
export const hideNoAccountItem = () => enqueueContextMenuTask(() => setNoAccountItemVisible(false));

/**
* Function to show the "no accounts" item when no login matches the tab. The item is one
* flag for the whole menu, so it is hidden whenever the answer is not known (Safari does not reveal the URL of a
* site the user has not allowed); otherwise it would keep the value computed for another tab.
* @param {number} tabId - The ID of the tab to update the context menu for.
* @param {Array|null} items - The list of items to match against the URL.
* @param {{ url: string, count: number|null }|null} [match=null] - The number of items matching a page, when the caller already knows it.
* @return {Promise<boolean>} A promise that resolves to true if the visibility was decided and set, otherwise false.
*/
const updateNoAccountItem = (tabId, items = null, match = null) => enqueueContextMenuTask(async () => {
  const visible = await getNoAccountItemVisibility(tabId, items, match);

  if (visible === null) {
    await setNoAccountItemVisible(false);
    return false;
  }

  return setNoAccountItemVisible(visible);
});

export default updateNoAccountItem;
