// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Tells whether a value fits an input's maxlength. The limit only stops typing: a value set by a script is kept whole,
* so autofill checks it itself and never writes a value the user could not have typed into the field. Like the
* browser, it counts UTF-16 code units.
* @param {HTMLInputElement} input - The input.
* @param {string} value - The value to write.
* @return {boolean} True when the input has no maxlength or the value is not longer than it.
*/
const fitsMaxLength = (input, value) => {
  const maxLength = input?.maxLength;

  if (typeof maxLength !== 'number' || maxLength < 0) {
    return true;
  }

  return String(value ?? '').length <= maxLength;
};

export default fitsMaxLength;
