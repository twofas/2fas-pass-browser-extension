// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to give every URI row the position its URI has in the stored item. Rows are removed and added while
* editing, so a row's current position says nothing about which stored URI it came from.
* @param {Array} uris - The URIs of the stored item, or rows that already carry their position.
* @param {Function} createTempId - Creates the identifier of a row that has none.
* @return {Array} The rows (text, matcher, new, _tempId, _originalIndex); a row added while editing has null.
*/
export const withOriginalIndexes = (uris, createTempId) => {
  if (!uris || uris.length === 0) {
    return [];
  }

  return uris.map((uri, index) => ({
    text: uri.text,
    matcher: uri.matcher,
    new: uri.new || false,
    _tempId: uri._tempId || createTempId(),
    _originalIndex: uri._originalIndex !== undefined ? uri._originalIndex : (uri.new ? null : index)
  }));
};

/**
* Function to find the stored URI a row came from.
* @param {Array} storedUris - The URIs of the stored item.
* @param {Object} row - The URI row being edited.
* @param {number} rowIndex - The current position of the row, used only for rows restored without their original position.
* @return {Object|null} The stored URI, null for a row added while editing.
*/
export const getOriginalUri = (storedUris, row, rowIndex) => {
  if (row?.new || row?._originalIndex === null) {
    return null;
  }

  const originalIndex = Number.isInteger(row?._originalIndex) ? row._originalIndex : rowIndex;

  return storedUris?.[originalIndex] ?? null;
};
