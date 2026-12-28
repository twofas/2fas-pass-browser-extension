// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import contextMenuNotConfigured from './contextMenuNotConfigured';
import contextMenuConfigured from './contextMenuConfigured';
import { enqueueContextMenuTask } from './contextMenuQueue';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import getItems from '@/partials/sessionStorage/getItems';

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 500;
let pendingBuild = null;

/**
* Helper function to delay execution.
* @param {number} ms - Milliseconds to delay.
* @return {Promise<void>} A promise that resolves after the delay.
*/
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
* Function to build the context menu for the state the extension is in right now. The state is read here, inside
* the queued build, because a value read by the caller may be outdated by the time the build runs.
* @async
* @return {Promise<void>} A promise that resolves when the context menu is built.
*/
const buildContextMenu = async () => {
  const contextMenuSetting = await storage.getItem('local:contextMenu');

  if (contextMenuSetting === false) {
    await browser.contextMenus.removeAll();
    return;
  }

  if (!(await getConfiguredBoolean())) {
    await contextMenuNotConfigured();
    return;
  }

  const items = await getItems(['Login', 'PaymentCard']);

  // getItems returns an empty list for a locked extension, so check that it was not locked in the meantime.
  if (!(await getConfiguredBoolean())) {
    await contextMenuNotConfigured();
    return;
  }

  await contextMenuConfigured(items);
};

/**
* Function to build the context menu, retried when the browser rejects the build.
* @async
* @return {Promise<void>} A promise that resolves when the context menu is built or the attempts ran out.
*/
const buildContextMenuWithRetry = async () => {
  for (let retryAttempt = 0; retryAttempt <= MAX_RETRY_ATTEMPTS; retryAttempt++) {
    try {
      await buildContextMenu();
      return;
    } catch (e) {
      if (retryAttempt === MAX_RETRY_ATTEMPTS) {
        await CatchError(new TwoFasError(TwoFasError.internalErrors.contextMenuConfiguredError, {
          event: e,
          additional: { func: 'initContextMenu', retryAttempt }
        }));
        return;
      }

      await delay(RETRY_DELAY_MS * (retryAttempt + 1));
    }
  }
};

/**
* Function to initialize the context menu. Builds run one at a time; requests made before the pending build starts
* are served by that build, and a request made while a build runs starts another one after it.
* @return {Promise<void>} A promise that resolves when the context menu is initialized.
*/
const initContextMenu = () => {
  if (!pendingBuild) {
    pendingBuild = enqueueContextMenuTask(() => {
      pendingBuild = null;

      return buildContextMenuWithRetry();
    });
  }

  return pendingBuild;
};

export default initContextMenu;
