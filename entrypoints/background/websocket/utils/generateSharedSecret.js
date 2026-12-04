// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { EC_KEY_SUITES } from '@/partials/functions/ecKeySuites';

/**
* Generate shared secret from public key and secret key. P-256 returns 32 bytes as before;
* P-521 returns the whole 66-byte secret, which the phones feed into HKDF.
* @param {CryptoKey} publicKey - Public key.
* @param {CryptoKey} secretKey - Secret key.
* @return {Promise<ArrayBuffer>} A promise that resolves to the derived bits.
*/
const generateSharedSecret = (publicKey, secretKey) => {
  try {
    const suite = EC_KEY_SUITES[secretKey?.algorithm?.namedCurve] || EC_KEY_SUITES['P-256'];

    return crypto.subtle.deriveBits(
      { name: 'ECDH', public: publicKey },
      secretKey,
      suite.ecdhBits
    );
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.generateSharedSecret, { event: e });
  }
};

export default generateSharedSecret;
