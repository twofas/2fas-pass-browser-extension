// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import compressPublicKey from '@/partials/functions/compressPublicKey';
import base45Encode from '@/partials/functions/base45Encode';
import { getPersistentKeySuite } from '@/partials/functions/ecKeySuites';

const SESSION_ID_BYTES = 16;

/**
* Function to generate the text of the pairing QR code: Base45 (RFC 9285) of the raw bytes
* scheme (1 B) || suite (1 B) || sessionId (16 B) || PK_PERS_BE (33|67 B) || PK_EPHE_BE (33|67 B) || SIG r||s (64|132 B).
* Suite 1 = P-256 with SHA-256 (148 B), suite 2 = P-521 with SHA-512 (284 B). Keys are compressed.
* @async
* @param {string} ephemeralPublicKey - The compressed ephemeral public key (Base64).
* @param {string} sessionID - The session ID (hex).
* @param {string} signature - The raw r||s connect signature (hex).
* @return {Promise<string>} A promise that resolves to the QR code text.
*/
const generateQRData = async (ephemeralPublicKey, sessionID, signature) => {
  try {
    const [persistentPublicKey, suite] = await Promise.all([
      storage.getItem('local:persistentPublicKey'),
      getPersistentKeySuite()
    ]);

    const pkPersBe = new Uint8Array(await compressPublicKey(Base64ToArrayBuffer(persistentPublicKey)));
    const pkEpheBe = new Uint8Array(Base64ToArrayBuffer(ephemeralPublicKey));
    const sessionIdBytes = new Uint8Array(HexToArrayBuffer(sessionID));
    const signatureBytes = new Uint8Array(HexToArrayBuffer(signature));

    if (
      sessionIdBytes.length !== SESSION_ID_BYTES ||
      pkPersBe.length !== suite.compressedKeyBytes ||
      pkEpheBe.length !== suite.compressedKeyBytes ||
      signatureBytes.length !== suite.signatureBytes
    ) {
      throw new Error('generateQRData - field size does not match the key suite');
    }

    const bytes = new Uint8Array([
      config.scheme,
      suite.id,
      ...sessionIdBytes,
      ...pkPersBe,
      ...pkEpheBe,
      ...signatureBytes
    ]);

    return base45Encode(bytes);
  } catch (e) {
    throw new TwoFasError(TwoFasError.errors.generateQR, { event: e });
  }
};

export default generateQRData;
