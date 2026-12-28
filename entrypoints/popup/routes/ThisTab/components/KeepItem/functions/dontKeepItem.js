// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getItem from '@/partials/sessionStorage/getItem';
import getKey from '@/partials/sessionStorage/getKey';
import { ENCRYPTION_KEYS } from '@/constants';

/**
* Function to drop the key of a fetched Highly Secret item the user chose not to keep. The view that offered to keep
* it put the key into the session storage to show the fetched values; nothing else removes it, because the alarm
* that resets a kept secret is only set when the item is kept. The key stays when the stored item holds a secret.
* @async
* @param {Object} state - The state the keep dialog was opened with (deviceId, vaultId, itemId).
* @return {Promise<boolean>} True when the key was removed.
*/
const dontKeepItem = async state => {
  if (!state?.deviceId || !state?.vaultId || !state?.itemId) {
    return false;
  }

  const storedItem = await getItem(state.deviceId, state.vaultId, state.itemId);

  if (storedItem?.sifExists) {
    return false;
  }

  const itemT2Key = await getKey(ENCRYPTION_KEYS.ITEM_T2.sK, { deviceId: state.deviceId, itemId: state.itemId });

  await storage.removeItem(`session:${itemT2Key}`);
  logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'Popup - session write - dontKeepItem');

  return true;
};

export default dontKeepItem;
