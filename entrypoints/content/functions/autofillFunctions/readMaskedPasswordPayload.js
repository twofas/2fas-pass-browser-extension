// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import decryptTransmittedValue from './decryptTransmittedValue';

/**
* Tells whether a group of the maskedPassword payload is well formed: one character string per position.
* @param {*} group - The group.
* @return {boolean} True for a well-formed group.
*/
const isWellFormedGroup = group => Number.isInteger(group?.boxCount)
  && Array.isArray(group?.positions)
  && Array.isArray(group?.characters)
  && group.positions.length > 0
  && group.positions.length === group.characters.length
  && group.positions.every(Number.isInteger)
  && group.characters.every(character => typeof character === 'string' && character.length > 0);

/**
* Reads the maskedPassword of a Login AUTOFILL message: the masked password (partial password) groups the sender
* approved, each with its positions, number of boxes and the characters to type. The value is decrypted with the local
* key when the page can run crypto.subtle (request.cryptoAvailable).
* @async
* @param {Object} request - The AUTOFILL message.
* @return {Promise<{status: string, groups?: Array<{positions: number[], boxCount: number, characters: string[]}>, code?: string, message?: string}>} The groups, or the decryption error.
*/
const readMaskedPasswordPayload = async request => {
  let payload = request?.maskedPassword;

  if (request?.cryptoAvailable) {
    const decrypted = await decryptTransmittedValue(payload);

    if (decrypted.status !== 'ok') {
      return decrypted;
    }

    payload = decrypted.data;
  }

  let parsed = null;

  try {
    parsed = JSON.parse(payload);
  } catch {
    parsed = null;
  }

  payload = null;

  const groups = Array.isArray(parsed?.groups) ? parsed.groups.filter(isWellFormedGroup) : [];

  return { status: 'ok', groups };
};

export default readMaskedPasswordPayload;
