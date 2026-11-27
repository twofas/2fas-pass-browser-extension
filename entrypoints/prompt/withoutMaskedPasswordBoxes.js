// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { getMaskedPasswordBoxes } from '@/partials/inputFunctions/getMaskedPasswordGroups';

/**
* Leaves out the boxes of a masked password (partial password). They hold single characters of the password, never
* the password itself, so the save prompt must not capture them: saving them would replace the password with a few
* of its characters.
* @param {HTMLInputElement[]} passwordInputs - The detected password inputs.
* @param {ShadowRoot[]|null} [shadowRoots] - Precomputed shadow roots to reuse for the current pass.
* @return {HTMLInputElement[]} The password inputs without masked password boxes.
*/
const withoutMaskedPasswordBoxes = (passwordInputs, shadowRoots = null) => {
  if (!Array.isArray(passwordInputs) || passwordInputs.length === 0) {
    return [];
  }

  const maskedPasswordBoxes = getMaskedPasswordBoxes(shadowRoots);

  if (maskedPasswordBoxes.size === 0) {
    return passwordInputs;
  }

  return passwordInputs.filter(input => !maskedPasswordBoxes.has(input));
};

export default withoutMaskedPasswordBoxes;
