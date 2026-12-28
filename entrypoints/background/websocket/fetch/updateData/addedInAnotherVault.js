// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import sendPullRequestCompleted from '../sendPullRequestCompleted';
import getItems from '@/partials/sessionStorage/getItems';
import getItemsKeys from '@/partials/sessionStorage/getItemsKeys';
import saveItems from '../../utils/saveItems';
import enqueueVaultWrite from '@/partials/sessionStorage/vaultWriteQueue';

/** 
* Handles the update of a item that has been added in T1.
* @param {Object} state - The state object.
* @param {string} messageId - The message ID.
* @return {Promise<Object>}  Object containing returnUrl and returnToast.
*/
const updateDataAddedInAnotherVault = async (state, messageId) => {
  try {
    // One writer at a time: the items of a vault are read, changed and saved as a whole.
    await enqueueVaultWrite(async () => {
      const [items, itemsKeys] = await Promise.all([
        getItems(),
        getItemsKeys(state.data.deviceId, state.data.vaultId)
      ]);

      // Clear alarm if exists
      const item = items.find(item => item.id === state.data.itemId);

      if (item && item.securityType === SECURITY_TIER.HIGHLY_SECRET) {
        await browser.alarms.clear(`sifT2Reset-${state.data.deviceId}|${state.data.vaultId}|${state.data.itemId}`);
      }

      // Remove item from items
      const itemsFiltered = items.filter(item => item.id !== state.data.itemId);

      // Remove items from session storage (by itemsKeys)
      await storage.removeItems(itemsKeys);

      // saveItems
      await saveItems(itemsFiltered, state.data.deviceId, state.data.vaultId);
    });

    // Send response
    await sendPullRequestCompleted(messageId);

    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - updateData/addedInAnotherVault');

    return {
      returnUrl: '/',
      returnToast: {
        text: getMessage('fetch_update_login_added_in_another_vault_toast'),
        type: 'success'
      }
    };
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.pullRequestActionUpdateLoginAddedInAnotherVaultError, { event: e });
  }
};

export default updateDataAddedInAnotherVault;
