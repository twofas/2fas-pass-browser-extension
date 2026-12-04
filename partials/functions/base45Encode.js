// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/**
* Encodes bytes as Base45 (RFC 9285). The text uses only characters of the QR alphanumeric mode,
* so a QR code stores it at 5.5 bits per character.
* @param {Uint8Array} bytes - The bytes to encode.
* @return {string} The Base45 text.
*/
const base45Encode = bytes => {
  let text = '';

  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const value = bytes[i] * 256 + bytes[i + 1];

    text += ALPHABET[value % 45] + ALPHABET[Math.floor(value / 45) % 45] + ALPHABET[Math.floor(value / 2025)];
  }

  if (bytes.length % 2 === 1) {
    const value = bytes[bytes.length - 1];

    text += ALPHABET[value % 45] + ALPHABET[Math.floor(value / 45)];
  }

  return text;
};

export default base45Encode;
