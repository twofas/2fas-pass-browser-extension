// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const PASSWORD_LENGTH_RULE_REGEX = /^\d{1,5}$/;

/**
* Function to read a password length rule (minlength, maxlength) taken from the page. The page controls the attribute,
* so only a whole number is accepted; anything else is no rule.
* @param {*} value - The attribute value read from the page.
* @return {string|null} The length as digits, or null when the value is not a whole number.
*/
const getPasswordLengthRule = value => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const text = String(value).trim();

  return PASSWORD_LENGTH_RULE_REGEX.test(text) ? text : null;
};

export default getPasswordLengthRule;
