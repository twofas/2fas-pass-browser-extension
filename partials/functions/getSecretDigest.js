// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const SALT_BYTES = 16;

export const SECRET_SALT_PATTERN = /^[0-9a-f]{32}$/;
export const SECRET_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

/**
* Function to create a random salt for getSecretDigest.
* @return {string} The salt, 32 lowercase hex characters.
*/
export const createSecretSalt = () => ArrayBufferToHex(crypto.getRandomValues(new Uint8Array(SALT_BYTES)).buffer);

/**
* Function to get the salted SHA-256 digest of a secret value (a password, a card number, any copied value), so two sides can
* tell that they hold the same value without passing or keeping the value itself (the form detector and the background, see
* findLoginFilledInForm; the clipboard auto clear, see copyValue). The value is used exactly as given, never trimmed.
* @async
* @param {string} secret - The secret value.
* @param {string} salt - The salt of createSecretSalt.
* @return {Promise<string|null>} The digest, 64 lowercase hex characters, or null without a value, with a wrong salt or
* where Web Crypto is not available (a page that is not a secure context).
*/
const getSecretDigest = async (secret, salt) => {
  if (typeof secret !== 'string' || secret.length <= 0 || typeof salt !== 'string' || !SECRET_SALT_PATTERN.test(salt)) {
    return null;
  }

  if (typeof crypto?.subtle?.digest !== 'function') {
    return null;
  }

  let bytes = new TextEncoder().encode(salt + secret);

  try {
    return ArrayBufferToHex(await crypto.subtle.digest('SHA-256', bytes));
  } catch {
    return null;
  } finally {
    bytes.fill(0);
    bytes = null;
  }
};

export default getSecretDigest;
