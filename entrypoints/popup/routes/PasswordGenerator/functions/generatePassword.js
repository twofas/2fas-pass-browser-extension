// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getSecureRandomInt from './getSecureRandomInt';
import shuffleSecure from './shuffleSecure';
export const PASSWORD_LENGTH = /* @__PURE__ */ Object.freeze({ min: 6, max: 64, default: 16 });

export const PASSWORD_CHARSETS = /* @__PURE__ */ Object.freeze({
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
});

/**
* Function to pick a random character of a set.
* @param {string} charset - The characters to pick from.
* @return {string} One character of the set.
*/
const pickCharacter = charset => charset.charAt(getSecureRandomInt(charset.length));

/**
* Function to clamp the password length to the range of the generator.
* @param {number} length - Requested length.
* @return {number} The length from PASSWORD_LENGTH.min to PASSWORD_LENGTH.max, PASSWORD_LENGTH.default when it is not a number.
*/
export const clampPasswordLength = length => {
  const value = Number.parseInt(length, 10);

  if (Number.isNaN(value)) {
    return PASSWORD_LENGTH.default;
  }

  return Math.min(PASSWORD_LENGTH.max, Math.max(PASSWORD_LENGTH.min, value));
};

/**
* Function to generate a random password from the Web Crypto generator. Lowercase letters are always used; every enabled
* character set gets at least one character and the characters are shuffled.
* @param {Object} options - Generator options.
* @param {number} options.length - Password length, clamped to PASSWORD_LENGTH.
* @param {boolean} options.includeUppercase - Adds uppercase letters.
* @param {boolean} options.includeNumbers - Adds digits.
* @param {boolean} options.includeSpecialChars - Adds special characters.
* @return {string} The generated password.
*/
const generatePassword = ({ length, includeUppercase = true, includeNumbers = true, includeSpecialChars = true } = {}) => {
  const enabledSets = [PASSWORD_CHARSETS.lowercase];

  if (includeUppercase) {
    enabledSets.push(PASSWORD_CHARSETS.uppercase);
  }

  if (includeNumbers) {
    enabledSets.push(PASSWORD_CHARSETS.numbers);
  }

  if (includeSpecialChars) {
    enabledSets.push(PASSWORD_CHARSETS.specialChars);
  }

  const charset = enabledSets.join('');
  const characters = enabledSets.map(pickCharacter);
  const passwordLength = clampPasswordLength(length);

  while (characters.length < passwordLength) {
    characters.push(pickCharacter(charset));
  }

  shuffleSecure(characters);

  const password = characters.join('');

  characters.fill('');

  return password;
};

export default generatePassword;
