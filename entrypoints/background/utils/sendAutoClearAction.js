// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { sendMessageToTab } from '@/partials/functions';

/**
* Sends an auto-clear action to the content script and popup of the focused tab to clear the clipboard. Only the salted
* digest of the copied value is sent, never the value.
* @async
* @param {{salt: string, digest: string}} digestData - The salt and digest of the copied value (checkStorageAutoClearActions).
* @param {Object} sender - The message sender object containing tab information.
* @return {Promise<boolean|void>} A promise that resolves to false without the digest, or void on success.
*/
const sendAutoClearAction = async (digestData, sender) => {
  if (!digestData?.salt || !digestData?.digest) {
    return false;
  }

  const data = {
    action: REQUEST_ACTIONS.AUTO_CLEAR_ACTION,
    salt: digestData.salt,
    digest: digestData.digest
  };

  const res = await Promise.all([
    sendMessageToTab(sender.tab.id, { ...data, target: REQUEST_TARGETS.FOCUS_CONTENT }),
    sendMessageToTab(sender.tab.id, { ...data, target: REQUEST_TARGETS.POPUP })
  ]);

  if (res && res.some(r => r?.status === 'ok')) {
    await storage.setItem('session:autoClearActions', []);
    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - sendAutoClearAction (clearing)');
  }
};

export default sendAutoClearAction;
