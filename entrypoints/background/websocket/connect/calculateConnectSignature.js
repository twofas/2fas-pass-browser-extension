// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import compressPublicKey from '@/partials/functions/compressPublicKey';
import { getPersistentKeySuite } from '@/partials/functions/ecKeySuites';

/**
* Function to calculate the signature in QR Connect: ECDSA of the persistent key's suite
* (P-256 with SHA-256, or P-521 with SHA-512) over the same text in both suites.
* @async
* @param {string} ephemeralPublicKey - The ephemeral public key.
* @param {string} sessionID - The session ID.
* @return {Promise<string>} A promise that resolves to the raw r||s signature in hex.
*/
const calculateConnectSignature = async (ephemeralPublicKey, sessionID) => {
  let storagePersistentPublicKeyHex, persistentPrivateKey, storageCompressedPublicKeyAB, suite;

  try {
    let storagePersistentPublicKeyB64, storagePersistentPrivateKey;

    [storagePersistentPublicKeyB64, storagePersistentPrivateKey, suite] = await Promise.all([
      storage.getItem('local:persistentPublicKey'),
      storage.getItem('local:persistentPrivateKey'),
      getPersistentKeySuite()
    ]);

    const [storagePersistentPublicKeyAB, persistentPrivateKeyArrayBuffer] = await Promise.all([
      Promise.resolve(Base64ToArrayBuffer(storagePersistentPublicKeyB64)),
      Promise.resolve(Base64ToArrayBuffer(storagePersistentPrivateKey))
    ]);

    [storageCompressedPublicKeyAB, persistentPrivateKey] = await Promise.all([
      compressPublicKey(storagePersistentPublicKeyAB),
      crypto.subtle.importKey(
        'pkcs8',
        persistentPrivateKeyArrayBuffer,
        { name: 'ECDSA', namedCurve: suite.namedCurve },
        true,
        ['sign']
      )
    ]);

    storagePersistentPublicKeyHex = ArrayBufferToHex(storageCompressedPublicKeyAB);
  } catch (e) {
    const isPrivateKeyError = e.message?.includes('pkcs8') || e.message?.includes('sign');
    const errorType = isPrivateKeyError 
      ? TwoFasError.internalErrors.calculateSignaturePrivateKeyError
      : TwoFasError.internalErrors.calculateSignaturePublicKeyError;
    
    throw new TwoFasError(errorType, { event: e });
  }

  const ephemeralPublicKeyHex = Base64ToHex(ephemeralPublicKey);

  const data = `${sessionID}${storagePersistentPublicKeyHex}${ephemeralPublicKeyHex}`.toLowerCase();
  const dataArrayBuffer = StringToArrayBuffer(data);

  let signature;

  try {
    signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: { name: suite.hash } },
      persistentPrivateKey,
      dataArrayBuffer
    );
  } catch (e) {
    throw new TwoFasError(TwoFasError.internalErrors.calculateSignatureSignError, { event: e });
  }

  const signatureString = ArrayBufferToHex(signature);
  return signatureString;
};

export default calculateConnectSignature;
