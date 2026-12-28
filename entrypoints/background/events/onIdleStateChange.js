// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { cleanupDevices, isPaidDeviceConnected } from '@/partials/functions';
import { regenerateLocalKey } from '../utils';
import clearSessionOnLock from '@/partials/sessionStorage/clearSessionOnLock';

/**
* Checks whether there is nothing left to lock: the session storage is empty or holds only the local key written by the previous lock.
* Firefox re-registers its idle observer every time the background is suspended, which fires "idle" again every ~30 s while the user stays idle.
* @async
* @return {Promise<boolean>} True if the extension is already locked.
*/
const isAlreadyLocked = async () => {
  const sessionKeys = Object.keys(await storage.snapshot('session'));

  return sessionKeys.length === 0 || (sessionKeys.length === 1 && sessionKeys[0] === 'lKey');
};

/**
* Function to handle idle state changes.
* @async
* @param {string} state - The new idle state.
* @return {Promise<boolean>} A promise that resolves to true if the idle state change is handled successfully, otherwise false.
*/
const onIdleStateChange = async state => {
  if (state !== browser.idle.IdleState.IDLE) {
    return false;
  }

  try {
    if (await isAlreadyLocked()) {
      return false;
    }

    const autoIdleLock = await storage.getItem('local:autoIdleLock');
    const paidDeviceConnected = await isPaidDeviceConnected();

    if ((autoIdleLock === 'default' || autoIdleLock === null) && paidDeviceConnected) {
      logger.debug(LOGGER_CONSTANTS.CATEGORIES.AUTH, 'IdleStateChange - skip auto-lock (paid device connected)');
      return false;
    }

    logger.info(LOGGER_CONSTANTS.CATEGORIES.AUTH, 'IdleStateChange - auto-lock triggered', { autoIdleLock });
    await cleanupDevices();
    await clearSessionOnLock();
    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - onIdleStateChange (clear all)');
    await regenerateLocalKey();
    return true;
  } catch (e) {
    await CatchError(e);
    return false;
  }
};

export default onIdleStateChange;
