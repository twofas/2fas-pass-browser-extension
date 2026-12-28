// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { resetStorage } from '../migrations/initializeStorage';
import onConfiguredChange from './onConfiguredChange';
import { openInstallPage } from '../utils';

/**
* Function to reset the extension: clears the storage, runs the migrations, then brings the badge, the context menu
* and the share tabs to the disconnected state and opens the onboarding page. The storage change events of the reset
* arrive while the migrations run and are ignored (onStorageChange), so nothing else would tell them that the vault
* is gone: the context menu kept listing the items of the wiped vault.
* @async
* @param {Object} migrations - The state object to track migrations.
* @return {Promise<void>} A promise that resolves when the extension is reset.
*/
const handleResetExtension = async migrations => {
  await resetStorage(migrations);
  await onConfiguredChange(false);
  await openInstallPage();
};

export default handleResetExtension;
