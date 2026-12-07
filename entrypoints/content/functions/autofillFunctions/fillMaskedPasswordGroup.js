// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isVisible from '@/partials/functions/isVisible';
import inputSetValue from './inputSetValue';
import fitsMaxLength from './fitsMaxLength';

/**
* Tells whether a box the page asks for is shown. Some pages draw their own box around the field and keep the field
* itself 0 pixels high until it gets focus, so a field counts when it is rendered (not hidden, not transparent) with
* any size, not only when isVisible sees a full box.
* @param {HTMLInputElement} input - The box.
* @return {boolean} True when the box is shown.
*/
const isShownBox = input => {
  if (isVisible(input)) {
    return true;
  }

  if (typeof input.checkVisibility !== 'function' || !input.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    return false;
  }

  const rect = input.getBoundingClientRect();

  return rect.width > 0 || rect.height > 0;
};

/**
* Finds the group of the maskedPassword payload approved for a group on the page: the same number of boxes and the
* same positions. A page that changed its row since the sender checked it gets no characters.
* @param {{inputs: HTMLInputElement[], required: Array<{input: HTMLInputElement, position: number}>}} group - The group on the page.
* @param {Array<{positions: number[], boxCount: number, characters: string[]}>} approvedGroups - The groups of the payload.
* @return {{positions: number[], boxCount: number, characters: string[]}|null} The approved group, or null.
*/
const findApprovedGroup = (group, approvedGroups) => (Array.isArray(approvedGroups) ? approvedGroups : []).find(approved => approved.boxCount === group.inputs.length
  && approved.positions.length === group.required.length
  && approved.positions.every((position, index) => position === group.required[index].position)) || null;

/**
* Fills a masked password (partial password) group with the characters the sender approved for it (the background
* sends only these characters, never the whole password). Every box the page asks for gets one character. Nothing is
* filled when the positions cannot be trusted, when the page's row differs from the approved one, when a box the page
* asks for is not shown, or when a character is not exactly one character that fits the box's maxlength. A wrong
* character would only make the login fail and count towards the bank's lockout.
* @param {{inputs: HTMLInputElement[], required: Array<{input: HTMLInputElement, position: number}>, valid: boolean}} group - The group from getMaskedPasswordGroups.
* @param {Array<{positions: number[], boxCount: number, characters: string[]}>} approvedGroups - The groups of the maskedPassword payload.
* @return {boolean} True when the group was filled.
*/
const fillMaskedPasswordGroup = (group, approvedGroups) => {
  if (!group?.valid) {
    return false;
  }

  const approved = findApprovedGroup(group, approvedGroups);

  if (!approved) {
    return false;
  }

  if (!group.required.every(({ input }) => input?.type === 'password' && !input.disabled && isShownBox(input))) {
    return false;
  }

  const fits = group.required.every(({ input }, index) => {
    const character = approved.characters[index];

    return Array.from(character).length === 1 && fitsMaxLength(input, character);
  });

  if (!fits) {
    return false;
  }

  group.required.forEach(({ input }, index) => {
    inputSetValue(input, approved.characters[index], { respectSkipAttribute: false, checkVisibility: false });
  });

  return true;
};

export default fillMaskedPasswordGroup;
