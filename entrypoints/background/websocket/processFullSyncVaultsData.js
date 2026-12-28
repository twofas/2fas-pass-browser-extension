// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { clearContextMenu } from '../contextMenu/contextMenuQueue';
import generateEncryptionAESKey from './utils/generateEncryptionAESKey';
import saveVaults from './utils/saveVaults';
import decompress from '@/partials/gzip/decompress';
import getKey from '@/partials/sessionStorage/getKey';
import checkChecksum from './utils/checkChecksum';
import getItemsKeys from '@/partials/sessionStorage/getItemsKeys';
import TwoFasWebSocket from '.';
import { ENCRYPTION_KEYS } from '@/constants';
import clearSifResetAlarms from '../utils/alarmsFunctions/clearSifResetAlarms';

/** 
* Processes the vault data.
* @param {string} checksum - The checksum to validate the data.
* @param {Array<string>} chunksData - The chunks of data to process.
* @param {CryptoKey} encryptionDataKeyAES - The AES encryption key for the data.
* @param {ArrayBuffer} hkdfSaltAB - The salt for HKDF.
* @param {CryptoKey} sessionKeyForHKDF - The session key for HKDF.
* @param {string} deviceId - The ID of the device.
* @param {string} messageId - The message ID for the WebSocket communication.
* @return {Promise<void>}
*/
const processFullSyncVaultsData = async (checksum, chunksData, encryptionDataKeyAES, hkdfSaltAB, sessionKeyForHKDF, deviceId, messageId) => {
  let encGzipVaultData, internalChecksumAB, encryptionPassKeyAES_B64;

  try {
    encGzipVaultData = chunksData.join('');
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.joinEncGzipVaultData, { event: e });
  }

  try {
    internalChecksumAB = await crypto.subtle.digest('SHA-256', Base64ToArrayBuffer(encGzipVaultData));
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.calculateChecksum, { event: e });
  }

  checkChecksum(ArrayBufferToBase64(internalChecksumAB), checksum);

  const encGzipVaultDataBytes = DecryptBytes(Base64ToArrayBuffer(encGzipVaultData));
  const encryptionPassKeyAES = await generateEncryptionAESKey(hkdfSaltAB, ENCRYPTION_KEYS.ITEM_T3.crypto, sessionKeyForHKDF, true);

  try {
    const encryptionPassKeyAESRaw = await crypto.subtle.exportKey('raw', encryptionPassKeyAES);
    encryptionPassKeyAES_B64 = ArrayBufferToBase64(encryptionPassKeyAESRaw);
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.exportEncryptionPassKey, { event: e });
  }

  const encryptionT3Key = await getKey(ENCRYPTION_KEYS.ITEM_T3.sK, { deviceId });

  try {
    const vaultDataDecGZIP_AB = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: encGzipVaultDataBytes.iv }, encryptionDataKeyAES, encGzipVaultDataBytes.data);
    const vaultDataDec = await decompress(vaultDataDecGZIP_AB);
    const vaultDataDecJSON = JSON.parse(vaultDataDec);

    if (!vaultDataDecJSON || !Array.isArray(vaultDataDecJSON)) {
      throw new Error('Invalid vault data format');
    }

    // Remove any existing encryption keys
    const encryptionKeysToRemove = Object.values(ENCRYPTION_KEYS).map(key => key.sK).filter(Boolean);
    const storageKeysToRemove = await Promise.all(encryptionKeysToRemove.map(async sK => getKey(sK, { deviceId })));
    const storageSessionKeysToRemove = storageKeysToRemove.map(sK => `session:${sK}`);
    await storage.removeItems(storageSessionKeysToRemove);

    // Remove any existing session storage items
    const devices = await storage.getItem('local:devices');
    const device = devices.find(d => d.id === deviceId);
    const vaults = device?.vaults || [];
    const vaultIds = vaults.map(v => v.id);

    for (const vaultId of vaultIds) {
      const existingItemsKeys = await getItemsKeys(deviceId, vaultId);
      await storage.removeItems(existingItemsKeys);
    }

    // Remove the alarms of the replaced items. The clipboard auto clear and the connection keepalive alarms stay.
    await clearSifResetAlarms();

    // Remove any existing context menu items
    await clearContextMenu();

    // Clear popup state — stale item data must not survive sync
    const popupStateKey = await getKey('popup_state');
    await storage.removeItem(`session:${popupStateKey}`);

    await storage.setItem(`session:${encryptionT3Key}`, encryptionPassKeyAES_B64);
    logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - processFullSyncVaultsData');
    await saveVaults(vaultDataDecJSON, deviceId);
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.decryptVaultData, { event: e });
  }

  const socket = TwoFasWebSocket.getInstance();

  await socket.sendMessage({
    id: messageId,
    action: SOCKET_ACTIONS.TRANSFER_COMPLETED
  });

  return {
    returnUrl: '/',
    returnToast: {
      text: getMessage('fetch_full_sync_completed_toast'),
      type: 'success'
    },
    clearPopupState: true
  };
};

export default processFullSyncVaultsData;
