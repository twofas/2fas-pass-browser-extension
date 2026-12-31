// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import URIMatcher from '@/partials/URIMatcher';
import badgeState from './badgeState';

/**
* Function to set the browser action badge text based on the current URL and services.
* @async
* @param {boolean} configured - Indicates if the badge should be configured.
* @param {Array} services - The list of services to check against.
* @param {string} url - The current URL to match.
* @param {number} tabId - The ID of the tab to update.
* @param {number|null} [knownMatchedCount=null] - The number of items matching the URL, when the caller already knows it.
* @return {Promise<void>} A promise that resolves when the badge text is set.
*/
const setBadgeText = async (configured, services, url, tabId, knownMatchedCount = null) => {
  if (typeof configured !== 'boolean') {
    throw new Error('Configured parameter must be a boolean');
  }

  if (!configured || badgeState.connecting) {
    try {
      if (tabId) {
        await browser.action.setBadgeText({ text: '', tabId });
      } else {
        await browser.action.setBadgeText({ text: '' });
      }
    } catch {}

    return;
  }

  if (!Array.isArray(services)) {
    throw new Error('Services parameter must be an array');
  }

  if (typeof url !== 'string') {
    throw new Error('URL parameter must be a string');
  }

  if (typeof tabId !== 'number') {
    throw new Error('Tab ID must be a number');
  }

  // A caller that already matched the vault against the page hands over the count, so it is not matched again.
  let matchedCount = Number.isInteger(knownMatchedCount) && knownMatchedCount >= 0 ? knownMatchedCount : null;

  if (matchedCount === null) {
    try {
      matchedCount = URIMatcher.getMatchedAccounts(services, url).length;
    } catch {
      matchedCount = 0;
    }
  }

  if (matchedCount <= 0) {
    try {
      if (tabId) {
        await browser.action.setBadgeText({ text: '', tabId });
      } else {
        await browser.action.setBadgeText({ text: '' });
      }
    } catch {}
  } else {
    const text = matchedCount > 9 ? '9+' : matchedCount.toString();

    const promises = [];

    if (browser?.action?.setBadgeTextColor && typeof browser.action.setBadgeTextColor === 'function') {
      promises.push(browser.action.setBadgeTextColor({ color: [255, 255, 255, 255] }).catch(() => {}));
    }

    if (browser?.action?.setBadgeBackgroundColor && typeof browser.action.setBadgeBackgroundColor === 'function') {
      promises.push(browser.action.setBadgeBackgroundColor({ color: [13, 47, 170, 255] }).catch(() => {}));
    }

    if (browser?.action?.setBadgeText && typeof browser.action.setBadgeText === 'function') {
      if (tabId) {
        promises.push(browser.action.setBadgeText({ text, tabId }).catch(() => {}));
      } else {
        promises.push(browser.action.setBadgeText({ text }).catch(() => {}));
      }
    }

    if (promises.length > 0) {
      await Promise.all(promises);
    }
  }
};

export default setBadgeText;
