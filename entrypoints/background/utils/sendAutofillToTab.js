// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { AUTOFILL_RESULT_CODES } from '@/constants';
import { sendMessageToAllFrames, sendMessageToTab, encryptValueForTransmission, resolveCrossDomainPermissions } from '@/partials/functions';
import getItem from '@/partials/sessionStorage/getItem';
import TwofasNotification from '@/partials/TwofasNotification';
import injectCSIfNotAlready from '@/partials/contentScript/injectCSIfNotAlready';
import handleAutofillWithPermission from './handleAutofillWithPermission';
import protectActionDataPassword from './protectActionDataPassword';
import applyMaskedPasswordToAutofill from '@/partials/functions/applyMaskedPasswordToAutofill';

/**
* Function to send autofill data to a specific tab.
* @async
* @param {number} tabId - The ID of the tab to which the autofill data should be sent.
* @param {string} deviceId - The ID of the device to use for the autofill data.
* @param {string} vaultId - The ID of the vault to use for the autofill data.
* @param {string} itemId - The ID of the item to use for the autofill data.
* @param {Object|null} [preloadedItem] - The item model when the caller has already read it, so the items are not read again.
* @return {Promise<void>} A promise that resolves when the autofill data is sent.
*/
const sendAutofillToTab = async (tabId, deviceId, vaultId, itemId, preloadedItem = null) => {
  const injectedCS = await injectCSIfNotAlready(tabId, REQUEST_TARGETS.CONTENT);

  if (!injectedCS) {
    return TwofasNotification.show({
      Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
      Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
    }, tabId, true);
  }

  let item = preloadedItem;

  try {
    if (!item) {
      item = await getItem(deviceId, vaultId, itemId);
    }
  } catch (e) {
    throw new TwoFasError(TwoFasError.internalErrors.sendAutofillToTabToTabService, {
      event: e,
      additional: { func: 'sendAutofillToTab - getItem' }
    });
  }

  if (!item) {
    return TwofasNotification.show({
      Title: getMessage('notification_send_autofill_to_tab_lack_of_service_title'),
      Message: getMessage('notification_send_autofill_to_tab_lack_of_service_message')
    }, tabId, true);
  }

  let noPassword = false;
  let noUsername = false;
  let decryptedPassword, encryptedValueB64;

  if (!item?.sifExists) {
    noPassword = true;
  }

  if (!item?.content?.username?.trim()) {
    noUsername = true;
  }

  const cryptoAvailableRes = await sendMessageToTab(tabId, {
    action: REQUEST_ACTIONS.GET_CRYPTO_AVAILABLE,
    target: REQUEST_TARGETS.CONTENT
  });
  const cryptoAvailable = cryptoAvailableRes?.status === 'ok' && cryptoAvailableRes?.cryptoAvailable;

  if (!noPassword) {
    try {
      const decryptedData = await item.decryptSif();
      decryptedPassword = decryptedData.password;
    } catch (e) {
      await CatchError(new TwoFasError(TwoFasError.internalErrors.sendAutofillToTabDecryptSif, {
        event: e,
        additional: { func: 'sendAutofillToTab - decryptSif' }
      }));

      return TwofasNotification.show({
        Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
        Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
      }, tabId, true);
    }

    if (!cryptoAvailable) {
      encryptedValueB64 = decryptedPassword;
    } else {
      const passwordResult = await encryptValueForTransmission(decryptedPassword);

      if (passwordResult.status !== 'ok') {
        await CatchError(new TwoFasError(TwoFasError.internalErrors.sendAutofillToTabEncryptError, {
          additional: { func: 'sendAutofillToTab - encryptValueForTransmission' }
        }));

        return TwofasNotification.show({
          Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
          Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
        }, tabId, true);
      }

      encryptedValueB64 = passwordResult.data;
    }

    decryptedPassword = null;
  }

  let hasPasswordInAnyFrame = false;
  let inputCheckResults = null;

  try {
    inputCheckResults = await sendMessageToAllFrames(tabId, {
      action: REQUEST_ACTIONS.CHECK_AUTOFILL_INPUTS,
      target: REQUEST_TARGETS.CONTENT
    });

    hasPasswordInAnyFrame = Array.isArray(inputCheckResults) && inputCheckResults.some(r => r?.canAutofillPassword);
  } catch (e) {
    await CatchError(e);
  }

  const builtActionData = {
    action: REQUEST_ACTIONS.AUTOFILL,
    username: item.content.username,
    password: encryptedValueB64,
    target: REQUEST_TARGETS.CONTENT,
    noPassword,
    noUsername,
    cryptoAvailable,
    iframePermissionGranted: true,
    crossDomainAllowedDomains: [],
    hasPasswordInAnyFrame
  };

  encryptedValueB64 = null;

  // Masked password fields get only the characters they ask for; the whole password stays here.
  const maskedResult = await applyMaskedPasswordToAutofill(builtActionData, inputCheckResults);

  if (maskedResult.status !== 'ok') {
    await CatchError(new TwoFasError(TwoFasError.internalErrors.sendAutofillToTabEncryptError, {
      additional: { func: 'sendAutofillToTab - applyMaskedPasswordToAutofill' }
    }));

    return TwofasNotification.show({
      Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
      Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
    }, tabId, true);
  }

  const actionData = maskedResult.actionData;
  let resolution;

  try {
    resolution = await resolveCrossDomainPermissions(tabId, 'login', {
      hasUsername: !noUsername,
      hasPassword: !noPassword
    });
  } catch (e) {
    await CatchError(e);
  }

  if (resolution?.needsDialog) {
    const storageKey = `session:autofillData-${tabId}`;

    // Never persist a plaintext password at rest. protectActionDataPassword wraps the password
    // with the local key (no-op when crypto is available and the value is already encrypted for
    // transport); it returns a separate object so the in-memory actionData stays plaintext for
    // the direct-fill fallback below. The value is unwrapped back to plaintext right before
    // transmission (the page cannot decrypt it itself).
    const protectedResult = await protectActionDataPassword(actionData);

    if (protectedResult.status !== 'ok') {
      await CatchError(new TwoFasError(TwoFasError.internalErrors.sendAutofillToTabEncryptError, {
        additional: { func: 'sendAutofillToTab - protectActionDataPassword' }
      }));

      return TwofasNotification.show({
        Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
        Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
      }, tabId, true);
    }

    const storedActionData = protectedResult.actionData;

    try {
      await storage.setItem(storageKey, JSON.stringify({
        actionData: storedActionData,
        closeData: {
          vaultId,
          deviceId,
          itemId,
          securityType: item.securityType
        }
      }));

      const domains = [
        ...(resolution.trustedDomains || []),
        ...(resolution.untrustedDomains || []),
        ...(resolution.unknownDomains || [])
      ];

      return await handleAutofillWithPermission(tabId, storageKey, domains);
    } catch (e) {
      await CatchError(e);
      await storage.removeItem(storageKey).catch(() => {});
    }
  }

  // No dialog needed: fill directly (allBlocked → no cross-domain frames allowed).
  actionData.crossDomainAllowedDomains = resolution?.allBlocked ? [] : (resolution?.crossDomainAllowedDomains || []);

  try {
    const reinjected = await injectCSIfNotAlready(tabId, REQUEST_TARGETS.CONTENT);

    if (!reinjected) {
      logger.warn(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'sendAutofillToTab - re-injection before AUTOFILL did not verify all frames', { tabId });
    }
  } catch (e) {
    await CatchError(e);
  }

  try {
    const response = await sendMessageToAllFrames(tabId, actionData);

    // sendMessageToAllFrames returns false (not an array) when no injectable frame exists;
    // guard before .filter so it degrades to the error notification instead of a TypeError.
    if (!Array.isArray(response)) {
      return TwofasNotification.show({
        Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
        Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
      }, tabId, true);
    }

    const errorResponses = response.filter(frameResponse => frameResponse?.status === 'error');

    if (errorResponses.length > 0) {
      if (errorResponses[0]?.status === 'error') {
        if (errorResponses[0]?.code === AUTOFILL_RESULT_CODES.NO_CREDENTIALS) {
          return TwofasNotification.show({
            Title: getMessage('notification_shortcut_autofill_no_username_and_password_title'),
            Message: getMessage('notification_shortcut_autofill_no_username_and_password_message')
          }, tabId, true);
        }
      }

      if (errorResponses.some(frameResponse => frameResponse?.code === AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED)) {
        return TwofasNotification.show({
          Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
          Message: getMessage('notification_send_autofill_to_tab_password_not_filled_message')
        }, tabId, true);
      }
    }
  } catch (e) {
    await CatchError(e);

    return TwofasNotification.show({
      Title: getMessage('notification_send_autofill_to_tab_autofill_error_title'),
      Message: getMessage('notification_send_autofill_to_tab_autofill_error_message')
    }, tabId, true);
  }
};

export default sendAutofillToTab;
