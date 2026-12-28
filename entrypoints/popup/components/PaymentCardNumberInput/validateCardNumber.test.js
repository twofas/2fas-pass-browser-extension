// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => key }));

import isCardNumberInvalid from './validateCardNumber';

describe('isCardNumberInvalid', () => {
  it.each([
    ['a 16-digit Discover number', '6011 1111 1111 1117'],
    ['a 16-digit UnionPay number', '6200 0000 0000 0005'],
    ['a 14-digit Diners Club number', '3056 9309 0259 04'],
    ['a 16-digit Diners Club number', '3600 0000 0000 0008'],
    ['a 16-digit Visa number', '4111 1111 1111 1111'],
    ['a 16-digit Mastercard number', '5555 5555 5555 4444'],
    ['a 15-digit American Express number', '3782 822463 10005'],
    ['a 16-digit JCB number', '3530 1113 3330 0000'],
    ['a 13-digit number of an unknown issuer', '9000000000001'],
    ['an empty value', ''],
    ['a value without digits', '    ']
  ])('accepts %s', (_, cardNumber) => {
    expect(isCardNumberInvalid(cardNumber)).toBe(false);
  });

  it.each([
    ['a Discover number shorter than 16 digits', '6011 1111 1111 111'],
    ['a Diners Club number shorter than 14 digits', '3056 9309 0259 0'],
    ['a Visa number shorter than 16 digits', '4111 1111 1111 111'],
    ['an American Express number shorter than 15 digits', '3782 822463 1000'],
    ['a number of an unknown issuer shorter than 13 digits', '900000000000'],
    ['a number that fails the checksum', '6011 1111 1111 1118'],
    ['a number longer than 19 digits', '62000000000000000000']
  ])('rejects %s', (_, cardNumber) => {
    expect(isCardNumberInvalid(cardNumber)).toBe(true);
  });
});
