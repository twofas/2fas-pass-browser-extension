// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import URIMatcher from '@/partials/URIMatcher';

/**
* Function to check that a login chosen from the context menu belongs to the page it was chosen on. The browser
* shows a menu entry by its URL patterns, which cannot say everything the matchers do (an Exact address must have no
* parameters other than tracking ones; Safari ignores the query and the port), so the entry can appear on a page the
* login does not match. The login is checked against the frame the menu was opened in, its page and the tab.
* @param {Object} item - The login item.
* @param {Object} info - The context menu click information (frameUrl, pageUrl).
* @param {Object} tab - The tab the menu was opened in.
* @return {boolean} True when the login matches one of the addresses, or when no address could be checked.
*/
const isLoginForPage = (item, info, tab) => {
  const urls = [...new Set([info?.frameUrl, info?.pageUrl, tab?.url].filter(url => typeof url === 'string' && url.length > 0))];
  let checked = 0;

  for (const url of urls) {
    try {
      if (URIMatcher.getMatchedAccounts([item], url).length > 0) {
        return true;
      }

      checked++;
    } catch {}
  }

  return checked === 0;
};

export default isLoginForPage;
