// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

export const ITEM_TEXT_MAX_LENGTH = 255;

let segmenter = null;

/**
* Function to get the shared grapheme segmenter.
* @return {Intl.Segmenter} The segmenter splitting text into user-perceived characters.
*/
const getSegmenter = () => {
  if (!segmenter) {
    segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  }

  return segmenter;
};

/**
* Function to cut a text to a number of characters (grapheme clusters), never inside an emoji or a combined character.
* @param {string} value - The text to cut.
* @param {number} limit - The maximum number of characters.
* @return {string} The text with at most `limit` characters.
*/
export const truncateCharacters = (value, limit = ITEM_TEXT_MAX_LENGTH) => {
  if (typeof value !== 'string' || value.length <= limit) {
    return value;
  }

  let count = 0;

  for (const { index } of getSegmenter().segment(value)) {
    if (count === limit) {
      return value.slice(0, index);
    }

    count++;
  }

  return value;
};

/**
* Function to check whether a text has more characters (grapheme clusters) than the limit.
* @param {string} value - The text to check.
* @param {number} limit - The maximum number of characters.
* @return {boolean} True if the text is longer than the limit.
*/
export const exceedsCharacters = (value, limit = ITEM_TEXT_MAX_LENGTH) => {
  if (typeof value !== 'string') {
    return false;
  }

  return truncateCharacters(value, limit) !== value;
};

/**
* Function to check whether an item text field (name, username, SSID, cardholder) is too long after trimming.
* @param {string} value - The field value.
* @return {boolean} True if the trimmed value has more than ITEM_TEXT_MAX_LENGTH characters.
*/
export const isItemTextTooLong = value => {
  if (typeof value !== 'string' || value.length === 0) {
    return false;
  }

  return exceedsCharacters(value.trim(), ITEM_TEXT_MAX_LENGTH);
};

/**
* Function to cut the value of a text input to ITEM_TEXT_MAX_LENGTH characters in place, before the change is handled.
* @param {HTMLInputElement} target - The input element from the change event.
* @return {string} The value of the input after cutting.
*/
export const limitInputCharacters = target => {
  if (!target || typeof target.value !== 'string') {
    return target?.value;
  }

  const limited = truncateCharacters(target.value, ITEM_TEXT_MAX_LENGTH);

  if (limited !== target.value) {
    target.value = limited;
  }

  return limited;
};
