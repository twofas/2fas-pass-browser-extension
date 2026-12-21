// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to build the context menu of a browser extension that is not configured. Call it only through
* initContextMenu, which runs the builds one at a time.
* @async
* @return {Promise<boolean>} True if the context menu item is created successfully, otherwise false.
*/
const contextMenuNotConfigured = async () => {
  await browser.contextMenus.removeAll();

  try {
    browser.contextMenus.create({
      id: '2fas-pass-not-configured',
      enabled: true,
      title: getMessage('background_contextMenuNotConfigured_connect'),
      type: 'normal',
      visible: true,
      contexts: ['all']
    });
  } catch {
    return false;
  }

  return true;
};

export default contextMenuNotConfigured;
