// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Derives the 256-bit AES key of the configured value from the persistent key pair (self ECDH).
* P-256 keeps the format it always had: the first 256 bits of the ECDH secret.
* P-521 takes the whole 66-byte secret through HKDF of the suite's hash.
* @async
* @param {CryptoKey} persistentPrivateKey - The persistent private key imported for ECDH.
* @param {CryptoKey} persistentPublicKey - The persistent public key imported for ECDH.
* @param {Object} suite - The suite from EC_KEY_SUITES.
* @return {Promise<ArrayBuffer>} The 32-byte AES key material.
*/
const deriveConfiguredKeyBits = async (persistentPrivateKey, persistentPublicKey, suite) => {
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: persistentPublicKey },
    persistentPrivateKey,
    suite.ecdhBits
  );

  if (suite.ecdhBits !== null) {
    return sharedSecret;
  }

  const sharedSecretKey = await crypto.subtle.importKey('raw', sharedSecret, 'HKDF', false, ['deriveBits']);

  return crypto.subtle.deriveBits(
    { name: 'HKDF', hash: suite.hash, salt: new Uint8Array(0), info: StringToArrayBuffer('Configured') },
    sharedSecretKey,
    256
  );
};

export default deriveConfiguredKeyBits;
