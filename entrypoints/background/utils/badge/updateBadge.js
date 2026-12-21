// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import setBadgeIcon from './setBadgeIcon';
import setBadgeText from './setBadgeText';

/**
* Function to update the browser badge: the icon on every tab and the number of matching logins on the active tab
* of every window. A tab in the background gets its number when it is activated (onTabActivated).
* @async
* @param {boolean} configured - Indicates whether the extension is configured (unlocked).
* @param {Array|null} services - The items to count; an empty vault clears the numbers.
* @return {Promise<void>} A promise that resolves when the badge is updated.
*/
const updateBadge = async (configured, services = null) => {
  if (typeof configured !== 'boolean') {
    throw new Error('Configured must be a boolean value');
  }

  const tabs = await browser.tabs.query({}).catch(() => []);

  await setBadgeIcon(configured).catch(() => {});
  await Promise.all(tabs.map(tab => setBadgeIcon(configured, tab.id).catch(() => {})));

  if (!configured) {
    await Promise.all(tabs.map(tab => setBadgeText(false, [], null, tab.id).catch(() => {})));
    return;
  }

  const items = Array.isArray(services) ? services : [];
  const activeTabs = tabs.filter(tab => tab.active && typeof tab.id === 'number');

  await Promise.all(activeTabs.map(tab => setBadgeText(true, items, tab.url || '', tab.id).catch(() => {})));
};

export default updateBadge;
