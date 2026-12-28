// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { SECRET_SALT_PATTERN, SECRET_DIGEST_PATTERN } from './getSecretDigest';

/**
* Function to check the waiting clipboard auto clear actions and get the newest one. An action holds only the salted digest
* of the copied value (taken by copyValue), so nothing has to be decrypted and a forgotten secret does not stop the clear.
* @async
* @return {Promise<{salt: string, digest: string}|boolean>} The salt and digest to compare the clipboard with, or false
* without a valid action.
*/
const checkStorageAutoClearActions = async () => {
  if (import.meta.env.BROWSER === 'safari') {
    return false;
  }

  const storageClearActions = await storage.getItem('session:autoClearActions');

  if (!storageClearActions || storageClearActions.length === 0) {
    return false;
  }

  // Get action with latest timestamp
  const action = storageClearActions.reduce((latest, action) => {
    return action.timestamp > latest.timestamp ? action : latest;
  }, storageClearActions[0]);

  if (
    typeof action?.salt !== 'string' || !SECRET_SALT_PATTERN.test(action.salt) ||
    typeof action?.digest !== 'string' || !SECRET_DIGEST_PATTERN.test(action.digest)
  ) {
    await storage.setItem('session:autoClearActions', []);
    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'Popup - session write - checkStorageAutoClearActions (clearing)');
    return false;
  }

  return { salt: action.salt, digest: action.digest };
};

export default checkStorageAutoClearActions;
