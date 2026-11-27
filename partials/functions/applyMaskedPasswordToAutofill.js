// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import decryptValueFromTransmission from './decryptValueFromTransmission';
import encryptValueForTransmission from './encryptValueForTransmission';

/**
* Highest number of boxes a masked password group may have; anything above is not a password row.
* @type {number}
*/
const MAX_BOX_COUNT = 64;

/**
* Tells whether a group reported by a frame is well formed: positions are distinct whole numbers in ascending order,
* all inside the row.
* @param {*} group - The reported group.
* @return {boolean} True for a well-formed group.
*/
const isWellFormedGroup = group => {
  const positions = group?.positions;
  const boxCount = group?.boxCount;

  if (!Number.isInteger(boxCount) || boxCount < 1 || boxCount > MAX_BOX_COUNT) {
    return false;
  }

  if (!Array.isArray(positions) || positions.length === 0 || positions.length > boxCount) {
    return false;
  }

  return positions.every((position, index) => Number.isInteger(position) && position >= 0 && position < boxCount && (index === 0 || position > positions[index - 1]));
};

/**
* Collects the masked password groups every frame reported, without repeats.
* @param {Array<Object>} frames - The CHECK_AUTOFILL_INPUTS responses.
* @return {Array<{positions: number[], boxCount: number}>} The groups.
*/
const collectMaskedPasswordGroups = frames => {
  const groups = new Map();

  frames.forEach(frame => {
    const reported = Array.isArray(frame?.maskedPasswordGroups) ? frame.maskedPasswordGroups : [];

    reported.filter(isWellFormedGroup).forEach(({ positions, boxCount }) => {
      groups.set(`${boxCount}:${positions.join(',')}`, { positions: [...positions], boxCount });
    });
  });

  return [...groups.values()];
};

/**
* Tells whether the password can fill a group: every position asked for is inside the password, and a password
* split into boxes (every box asked for) has exactly as many characters as there are boxes.
* @param {{positions: number[], boxCount: number}} group - The group.
* @param {number} length - The number of characters of the password.
* @return {boolean} True when the password fits the group.
*/
const fitsGroup = ({ positions, boxCount }, length) => {
  if (positions.length === boxCount) {
    return length === boxCount;
  }

  return positions[positions.length - 1] < length;
};

/**
* Replaces the password of a Login AUTOFILL message with only the characters masked password (partial password)
* fields ask for, so a page that asks for some characters never receives the whole password, not even inside the
* content script. Uses the CHECK_AUTOFILL_INPUTS answers of the tab: every frame reports its masked password groups
* (positions asked for, number of boxes) and whether it also has a regular password field. The message gets
* maskedPassword, a JSON list of the groups the password fits with their characters, encrypted for transmission like
* the password when the page can decrypt it. The whole password is kept only when some frame has a regular password
* field. A message without a password, or a tab without masked password fields, is returned unchanged.
* @async
* @param {Object} actionData - The AUTOFILL message (password encrypted for transmission when actionData.cryptoAvailable).
* @param {Array<Object>|*} inputCheckResults - The CHECK_AUTOFILL_INPUTS responses of the tab's frames.
* @return {Promise<{status: string, actionData?: Object}>} 'ok' with the message to send, or 'error' when the password could not be read or the characters could not be encrypted.
*/
const applyMaskedPasswordToAutofill = async (actionData, inputCheckResults) => {
  const frames = Array.isArray(inputCheckResults) ? inputCheckResults : [];
  const groups = collectMaskedPasswordGroups(frames);

  if (!actionData?.password || groups.length === 0) {
    return { status: 'ok', actionData };
  }

  const needsWholePassword = frames.some(frame => frame?.canAutofillRegularPassword === true);
  let password = actionData.password;

  if (actionData.cryptoAvailable || actionData.passwordEncryptedAtRest) {
    const decrypted = await decryptValueFromTransmission(actionData.password);

    if (decrypted.status !== 'ok') {
      return { status: 'error' };
    }

    password = decrypted.data;
  }

  let characters = Array.from(password);
  password = null;

  const filledGroups = groups
    .filter(group => fitsGroup(group, characters.length))
    .map(group => ({ ...group, characters: group.positions.map(position => characters[position]) }));

  characters.fill('');
  characters = null;

  let payload = JSON.stringify({ groups: filledGroups });
  let maskedPassword = payload;

  filledGroups.forEach(group => group.characters.fill(''));

  if (actionData.cryptoAvailable) {
    const encrypted = await encryptValueForTransmission(payload);

    if (encrypted.status !== 'ok') {
      payload = null;
      return { status: 'error' };
    }

    maskedPassword = encrypted.data;
  }

  payload = null;

  const nextActionData = { ...actionData, maskedPassword };

  if (!needsWholePassword) {
    delete nextActionData.password;
    delete nextActionData.passwordEncryptedAtRest;
  }

  return { status: 'ok', actionData: nextActionData };
};

export default applyMaskedPasswordToAutofill;
export { collectMaskedPasswordGroups, fitsGroup };
