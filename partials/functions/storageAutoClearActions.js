// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import checkStorageAutoClearActions from './checkStorageAutoClearActions';
import clearClipboardByDigest from './clearClipboardByDigest';

/**
* Function to handle automatic clearing of the clipboard based on stored actions: the clipboard is cleared when its salted
* digest equals the digest of the copied value. An action stays for the next focus when the clipboard could not be checked.
* @async
* @return {Promise<void>} A promise that resolves when the clipboard is checked.
*/
const storageAutoClearActions = async () => {
  const action = await checkStorageAutoClearActions();

  if (!action) {
    return;
  }

  if (await clearClipboardByDigest(action.salt, action.digest)) {
    await storage.setItem('session:autoClearActions', []);
    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'Popup - session write - storageAutoClearActions (clearing)');
  }
};

export default storageAutoClearActions;
