// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const UINT32_RANGE = 0x100000000;

/**
* Function to get a uniformly distributed random integer from the Web Crypto generator. Values above the largest multiple
* of max are drawn again (rejection sampling), so no result is more likely than another.
* @param {number} max - Exclusive upper bound, an integer from 1 to 2^32.
* @return {number} An integer from 0 to max - 1.
*/
const getSecureRandomInt = max => {
  if (!Number.isInteger(max) || max < 1 || max > UINT32_RANGE) {
    throw new RangeError('getSecureRandomInt: max must be an integer from 1 to 2^32');
  }

  const limit = UINT32_RANGE - (UINT32_RANGE % max);
  const buffer = new Uint32Array(1);
  let value = 0;

  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);

  buffer[0] = 0;

  return value % max;
};

export default getSecureRandomInt;
