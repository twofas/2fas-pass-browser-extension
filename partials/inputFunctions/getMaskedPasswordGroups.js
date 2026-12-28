// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getShadowRoots from '../../entrypoints/content/functions/autofillFunctions/getShadowRoots';
import isNotCredentialField from './isNotCredentialField';
import { getAssociatedLabelText } from './shared';

/**
* Fewest one-character password boxes that make a masked password (partial password) group.
* @type {number}
*/
const MIN_GROUP_SIZE = 4;

/**
* Widest rendered box, in CSS pixels, that counts as a one-character field when the page sets no maxlength.
* @type {number}
*/
const MAX_BOX_WIDTH = 48;

/**
* Selector of every password field, enabled or not.
* @type {string}
*/
const PASSWORD_BOX_SELECTOR = 'input[type="password" i]';

/**
* Position number at the end of a name or id: "password-3", "masked[3]", "maskedPassword3", "<uuid>-3". A number glued
* to fewer than three letters ("…ef56" in a random id) is not taken as a position.
* @type {RegExp}
*/
const TRAILING_INDEX_PATTERN = /(?:[-_.:[]|[a-z]{3})(\d{1,2})\]?$/i;

/**
* First stand-alone number of a label, title or placeholder: "Wpisz 3. znak hasła", "znak numer 3", "3".
* @type {RegExp}
*/
const TEXT_INDEX_PATTERN = /(?:^|\D)(\d{1,2})(?!\d)/;

/**
* Tells whether an input is a one-character password box: maxlength="1", or no maxlength and a narrow rendered box.
* Fields the page removed from the tab order while they stay enabled (tabindex="-1") are traps for password managers,
* not boxes the user types in. A box without a maxlength counts only when it is rendered narrow; a maxlength="1" box
* counts whether rendered or not (see isRenderedBox for why it is not left out).
* @param {HTMLInputElement} input - The password input.
* @return {boolean} True for a one-character box.
*/
const isSingleCharacterBox = input => {
  if (input.readOnly || isNotCredentialField(input)) {
    return false;
  }

  if (!input.disabled && input.getAttribute('tabindex') === '-1') {
    return false;
  }

  if (input.maxLength === 1) {
    return true;
  }

  if (input.maxLength > 1) {
    return false;
  }

  const rect = input.getBoundingClientRect();

  return rect.width > 0 && rect.width <= MAX_BOX_WIDTH;
};

/**
* Tells whether the page renders a box (it is not display: none, itself or through an ancestor). Size does not count:
* some banks keep the boxes 0 px high until focused. A row with a box that is not rendered cannot be trusted either
* way: counting the hidden box may shift every position by one, and leaving it out shifts them when the hidden boxes
* are the positions the bank did not ask for. Such a row is reported as not valid and nothing is filled.
* @param {HTMLInputElement} box - The password box.
* @return {boolean} True when the box is rendered, or the browser cannot tell.
*/
const isRenderedBox = box => typeof box.checkVisibility !== 'function' || box.checkVisibility();

/**
* Returns the key grouping the boxes of one masked password: their form, otherwise the document or shadow root.
* @param {HTMLInputElement} input - The password box.
* @return {Node} The group key.
*/
const getGroupKey = input => input.closest('form') || input.getRootNode();

/**
* Orders two nodes the way they appear on the page, across shadow roots: content of a shadow root comes before the
* light children of its host.
* @param {Node} a - The first node.
* @param {Node} b - The second node.
* @return {number} A negative number when a comes first, a positive one when b comes first.
*/
const compareComposedOrder = (a, b) => {
  const pathOf = node => {
    const path = [];
    let current = node;

    while (current) {
      path.unshift(current);
      current = current.parentNode || current.host || null;
    }

    return path;
  };

  const pathA = pathOf(a);
  const pathB = pathOf(b);
  let index = 0;

  while (index < pathA.length && index < pathB.length && pathA[index] === pathB[index]) {
    index += 1;
  }

  const branchA = pathA[index];
  const branchB = pathB[index];

  if (!branchA || !branchB) {
    return 0;
  }

  if (branchA instanceof ShadowRoot) {
    return -1;
  }

  if (branchB instanceof ShadowRoot) {
    return 1;
  }

  return branchA.compareDocumentPosition(branchB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
};

/**
* Reads a position number with a pattern.
* @param {string|null} value - The text to read.
* @param {RegExp} pattern - The pattern whose first group is the number.
* @return {number|null} The number, or null.
*/
const readIndex = (value, pattern) => {
  const match = pattern.exec(String(value || '').trim());

  return match ? Number(match[1]) : null;
};

/**
* The page's own numbering of a box, read from several independent places.
* @type {Array<function(HTMLInputElement): (number|null)>}
*/
const INDEX_SOURCES = [
  input => readIndex(input.getAttribute('name'), TRAILING_INDEX_PATTERN),
  input => readIndex(input.id, TRAILING_INDEX_PATTERN),
  input => readIndex([
    input.getAttribute('aria-label'),
    getAssociatedLabelText(input),
    input.getAttribute('title'),
    input.getAttribute('placeholder')
  ].filter(Boolean).join(' '), TEXT_INDEX_PATTERN)
];

/**
* Checks the positions taken from the order of the boxes against the page's own numbering. A numbering counts when it
* names every box the page asks for with a different number; it must then match the order counted from 0 or from 1.
* A numbering that disagrees means the order cannot be trusted (e.g. the page shows only some boxes), so the group is
* rejected rather than risk typing the wrong characters and locking the account.
* @param {HTMLInputElement[]} boxes - The boxes of the group in page order.
* @param {HTMLInputElement[]} requiredBoxes - The boxes the page asks for.
* @return {boolean} True when no numbering contradicts the order.
*/
const isOrderConfirmed = (boxes, requiredBoxes) => INDEX_SOURCES.every(readSource => {
  const values = requiredBoxes.map(readSource);

  if (values.some(value => value === null) || new Set(values).size !== values.length) {
    return true;
  }

  const offsets = new Set(requiredBoxes.map((box, index) => values[index] - boxes.indexOf(box)));

  if (offsets.size !== 1) {
    return false;
  }

  const [offset] = offsets;

  return offset === 0 || offset === 1;
});

/**
* Finds masked password (partial password) groups: rows of one-character password boxes where the page asks for
* some characters of the password, e.g. "enter the 3rd, 4th and 9th character". The boxes the page asks for are
* the enabled ones; the others are disabled. A row with every box enabled is a password split into boxes (each box
* takes the next character). The position of a box is its place in the row, counted from 0, checked against the
* page's own numbering (name, id, label).
* @param {ShadowRoot[]|null} [shadowRoots] - Precomputed shadow roots to reuse for the current pass; the DOM is scanned only when omitted.
* @return {Array<{inputs: HTMLInputElement[], required: Array<{input: HTMLInputElement, position: number}>, valid: boolean}>} The groups: every box in page order, the boxes to fill with their 0-based character positions, and whether the positions can be trusted.
*/
const getMaskedPasswordGroups = (shadowRoots = null) => {
  const resolvedShadowRoots = Array.isArray(shadowRoots) ? shadowRoots : getShadowRoots();
  const candidates = [
    ...Array.from(document.querySelectorAll(PASSWORD_BOX_SELECTOR)),
    ...resolvedShadowRoots.flatMap(root => Array.from(root.querySelectorAll(PASSWORD_BOX_SELECTOR)))
  ];
  const groupsByKey = new Map();

  new Set(candidates).forEach(input => {
    if (!isSingleCharacterBox(input)) {
      return;
    }

    const key = getGroupKey(input);

    if (!groupsByKey.has(key)) {
      groupsByKey.set(key, []);
    }

    groupsByKey.get(key).push(input);
  });

  const groups = [];

  groupsByKey.forEach(boxes => {
    if (boxes.length < MIN_GROUP_SIZE) {
      return;
    }

    boxes.sort(compareComposedOrder);

    const requiredBoxes = boxes.filter(box => !box.disabled);

    if (requiredBoxes.length === 0) {
      return;
    }

    groups.push({
      inputs: boxes,
      required: requiredBoxes.map(input => ({ input, position: boxes.indexOf(input) })),
      valid: boxes.every(isRenderedBox) && isOrderConfirmed(boxes, requiredBoxes)
    });
  });

  return groups;
};

/**
* Returns the boxes of every masked password group as a set, for code that must leave them alone.
* @param {ShadowRoot[]|null} [shadowRoots] - Precomputed shadow roots to reuse for the current pass.
* @return {Set<HTMLInputElement>} The boxes.
*/
const getMaskedPasswordBoxes = (shadowRoots = null) => new Set(getMaskedPasswordGroups(shadowRoots).flatMap(group => group.inputs));

export default getMaskedPasswordGroups;
export { getMaskedPasswordBoxes, MIN_GROUP_SIZE };
