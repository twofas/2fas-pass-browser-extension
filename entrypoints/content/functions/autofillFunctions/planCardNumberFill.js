// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import fitsMaxLength from './fitsMaxLength';

/**
* Function to get what groups a card number field with the other parts of the same number: its form, or its root.
* @param {HTMLInputElement} input - The card number input.
* @return {Object|null} The form, the root node, or null when the input has neither.
*/
const getFieldScope = input => input?.form ?? (typeof input?.getRootNode === 'function' ? input.getRootNode() : null);

/**
* Function to decide what to write into each card number field. A field the number fits gets the whole number.
* Fields too short for it are parts of a split number: they are filled, in order, only when the lengths of the short
* fields of one form add up to the number exactly; otherwise they get nothing.
* @param {HTMLInputElement[]} inputs - The card number inputs, in document order.
* @param {string} cardNumber - The card number without spaces.
* @return {Array<{input: HTMLInputElement, value: string}>} The values to write.
*/
const planCardNumberFill = (inputs, cardNumber) => {
  const plan = [];
  const partsByScope = new Map();

  inputs.forEach(input => {
    if (fitsMaxLength(input, cardNumber)) {
      plan.push({ input, value: cardNumber });
      return;
    }

    const scope = getFieldScope(input);

    if (!partsByScope.has(scope)) {
      partsByScope.set(scope, []);
    }

    partsByScope.get(scope).push(input);
  });

  partsByScope.forEach(parts => {
    const totalLength = parts.reduce((sum, part) => sum + part.maxLength, 0);

    if (parts.length < 2 || parts.some(part => part.maxLength < 1) || totalLength !== cardNumber.length) {
      return;
    }

    let offset = 0;

    parts.forEach(part => {
      plan.push({ input: part, value: cardNumber.slice(offset, offset + part.maxLength) });
      offset += part.maxLength;
    });
  });

  return plan;
};

export default planCardNumberFill;
