// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { ITEM_TEXT_MAX_LENGTH, truncateCharacters, exceedsCharacters, isItemTextTooLong, limitInputCharacters } from './itemTextLength';

const FAMILY = '\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}';
const FIRE = '\u{1F525}';
const LAB_BLOCK = `${FIRE}${FAMILY}Długa nazwa\u{1F9EA} ABCDEFGHIJ`;

describe('itemTextLength', () => {
  it('uses the limit of 255 characters', () => {
    expect(ITEM_TEXT_MAX_LENGTH).toBe(255);
  });

  it('counts an emoji, a ZWJ family and a combining sequence as one character each', () => {
    expect(exceedsCharacters(FIRE.repeat(255))).toBe(false);
    expect(exceedsCharacters(FIRE.repeat(256))).toBe(true);
    expect(exceedsCharacters(FAMILY.repeat(255))).toBe(false);
    expect(exceedsCharacters(FAMILY.repeat(256))).toBe(true);
    expect(exceedsCharacters('é'.repeat(255))).toBe(false);
  });

  it('never cuts an emoji in half', () => {
    const value = `${'a'.repeat(254)}${FAMILY}${FIRE}`;
    const result = truncateCharacters(value);

    expect(result).toBe(`${'a'.repeat(254)}${FAMILY}`);
    expect(result.isWellFormed()).toBe(true);
  });

  it('accepts the name from the lab report: 370 UTF-16 code units, 250 characters', () => {
    const value = LAB_BLOCK.repeat(10);

    expect(value.length).toBe(370);
    expect(isItemTextTooLong(value)).toBe(false);
    expect(truncateCharacters(value)).toBe(value);
  });

  it('cuts a longer name on a whole character', () => {
    const value = LAB_BLOCK.repeat(11);
    const result = truncateCharacters(value);

    expect(value.length).toBeGreaterThan(255);
    expect(result.isWellFormed()).toBe(true);
    expect(value.startsWith(result)).toBe(true);
    expect(exceedsCharacters(result)).toBe(false);
    expect([...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(result)]).toHaveLength(255);
  });

  it('returns short and non-string values unchanged', () => {
    expect(truncateCharacters('abc')).toBe('abc');
    expect(truncateCharacters(undefined)).toBe(undefined);
    expect(exceedsCharacters(null)).toBe(false);
  });

  it('checks the trimmed value of an item text field', () => {
    expect(isItemTextTooLong(`  ${'a'.repeat(255)}  `)).toBe(false);
    expect(isItemTextTooLong('a'.repeat(256))).toBe(true);
    expect(isItemTextTooLong(FIRE.repeat(200))).toBe(false);
    expect(isItemTextTooLong('')).toBe(false);
    expect(isItemTextTooLong(undefined)).toBe(false);
  });

  it('cuts the value of an input in place and keeps a value within the limit untouched', () => {
    const long = { value: `${'b'.repeat(255)}${FIRE}` };
    const short = { value: `${FIRE}ok` };

    expect(limitInputCharacters(long)).toBe('b'.repeat(255));
    expect(long.value).toBe('b'.repeat(255));
    expect(limitInputCharacters(short)).toBe(`${FIRE}ok`);
    expect(short.value).toBe(`${FIRE}ok`);
  });
});
