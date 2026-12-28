// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getSecureRandomInt from './getSecureRandomInt';

/**
* Function to shuffle an array in place with the Fisher-Yates algorithm and the Web Crypto generator.
* @param {Array} values - The array to shuffle.
* @return {Array} The same array, shuffled.
*/
const shuffleSecure = values => {
  for (let i = values.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);

    [values[i], values[j]] = [values[j], values[i]];
  }

  return values;
};

export default shuffleSecure;
