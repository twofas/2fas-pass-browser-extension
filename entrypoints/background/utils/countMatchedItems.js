// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import URIMatcher from '@/partials/URIMatcher';

/**
* Function to count the items matching a page, so one handler run matches the vault once and hands the number to
* everything that needs it (the badge, the context menu). The number is never stored.
* @param {Array} items - The items of the vault.
* @param {string} url - The address of the page.
* @return {number|null} The number of matching items, or null when the page cannot be matched.
*/
const countMatchedItems = (items, url) => {
  try {
    return URIMatcher.getMatchedAccounts(items, url).length;
  } catch {
    return null;
  }
};

export default countMatchedItems;
