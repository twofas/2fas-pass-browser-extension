// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to check whether a value is an absolute web address (http or https). Used wherever an address taken from data
* becomes a link or a new tab: script, data, file, browser and extension addresses are never opened.
* @param {*} value - The value to check.
* @return {boolean} True for an absolute http or https URL.
*/
const isWebUrl = value => {
  if (typeof value !== 'string' || value.length === 0) {
    return false;
  }

  try {
    const { protocol } = new URL(value);

    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
};

export default isWebUrl;
