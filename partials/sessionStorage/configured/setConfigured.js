// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getKey from '../getKey';
import { getPersistentKeySuite } from '@/partials/functions/ecKeySuites';
import deriveConfiguredKeyBits from './deriveConfiguredKeyBits';

/**
* Sets the configured value in session storage.
* @async
* @param {any} value - The value to set.
* @return {Promise<boolean>} True if the value was set successfully, false otherwise.
*/
const setConfigured = async value => {
  const valueStr = value.toString();

  const [configuredKey, configuredNonceB64, persistentPrivateKeyB64, persistentPublicKeyB64, suite] = await Promise.all([
    getKey('configured'),
    getKey('configured_nonce'),
    storage.getItem('local:persistentPrivateKey'),
    storage.getItem('local:persistentPublicKey'),
    getPersistentKeySuite()
  ]);

  const [configuredNonceAB, persistentPrivateKeyAB, persistentPublicKeyAB] = await Promise.all([
    Promise.resolve(Base64ToArrayBuffer(configuredNonceB64)),
    Promise.resolve(Base64ToArrayBuffer(persistentPrivateKeyB64)),
    Promise.resolve(Base64ToArrayBuffer(persistentPublicKeyB64))
  ]);

  const [persistentPrivateKey, persistentPublicKey] = await Promise.all([
    crypto.subtle.importKey('pkcs8', persistentPrivateKeyAB, { name: 'ECDH', namedCurve: suite.namedCurve }, false, ['deriveBits'] ),
    crypto.subtle.importKey('spki', persistentPublicKeyAB, { name: 'ECDH', namedCurve: suite.namedCurve }, false, [] )
  ]);

  const sharedSecret = await deriveConfiguredKeyBits(persistentPrivateKey, persistentPublicKey, suite);

  const aesKey = await crypto.subtle.importKey(
    'raw',
    sharedSecret,
    'AES-GCM',
    false,
    ['encrypt']
  );

  const valueAB = StringToArrayBuffer(valueStr);

  const encryptedValue = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: configuredNonceAB },
    aesKey,
    valueAB
  );
  const encryptedValueB64 = ArrayBufferToBase64(encryptedValue);

  await storage.setItem(`session:${configuredKey}`, encryptedValueB64);
  logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - setConfigured');
  return true;
};

export default setConfigured;
