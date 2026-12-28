// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to add an auto-clear action to session storage for later use (on browser focus). The action takes over the
* salted digest of the copied value that copyValue stored with the alarm; without it there is nothing to compare with.
* @return {Promise<void>} A promise that resolves when the action is added.
*/
const addAutoClearAction = async () => {
  if (import.meta.env.BROWSER === 'safari') {
    return;
  }

  const digestData = await storage.getItem('session:autoClearClipboardDigest');

  if (!digestData?.salt || !digestData?.digest) {
    return;
  }

  const storageClearActions = await storage.getItem('session:autoClearActions') || [];
  storageClearActions.push({ salt: digestData.salt, digest: digestData.digest, timestamp: Date.now() });

  await storage.setItem('session:autoClearActions', storageClearActions);
  await storage.removeItem('session:autoClearClipboardDigest');
  logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - addAutoClearAction');
};

export default addAutoClearAction;
