// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import getSecureRandomInt from './getSecureRandomInt';
import shuffleSecure from './shuffleSecure';
import generatePassword, { PASSWORD_CHARSETS, PASSWORD_LENGTH, clampPasswordLength } from './generatePassword';

const has = (value, charset) => [...value].some(char => charset.includes(char));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getSecureRandomInt', () => {
  it('uses the Web Crypto generator, not Math.random', () => {
    const mathRandom = vi.spyOn(Math, 'random');
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues');

    getSecureRandomInt(10);

    expect(getRandomValues).toHaveBeenCalled();
    expect(mathRandom).not.toHaveBeenCalled();
  });

  it('draws again a value that would bias the result', () => {
    const values = [0xFFFFFFFF, 7];

    vi.spyOn(crypto, 'getRandomValues').mockImplementation(buffer => {
      buffer[0] = values.shift();
      return buffer;
    });

    expect(getSecureRandomInt(10)).toBe(7);
    expect(values).toHaveLength(0);
  });

  it('stays below the bound', () => {
    for (let i = 0; i < 200; i++) {
      const value = getSecureRandomInt(3);

      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(3);
    }
  });

  it('rejects an invalid bound', () => {
    expect(() => getSecureRandomInt(0)).toThrow(RangeError);
    expect(() => getSecureRandomInt(1.5)).toThrow(RangeError);
    expect(() => getSecureRandomInt(0x100000001)).toThrow(RangeError);
  });
});

describe('shuffleSecure', () => {
  it('keeps every element and never calls Math.random', () => {
    const mathRandom = vi.spyOn(Math, 'random');
    const values = Array.from({ length: 64 }, (_, index) => index);
    const shuffled = shuffleSecure([...values]);

    expect([...shuffled].sort((a, b) => a - b)).toEqual(values);
    expect(shuffled).not.toEqual(values);
    expect(mathRandom).not.toHaveBeenCalled();
  });
});

describe('generatePassword', () => {
  it('never calls Math.random', () => {
    const mathRandom = vi.spyOn(Math, 'random');

    generatePassword({ length: 64 });

    expect(mathRandom).not.toHaveBeenCalled();
  });

  it('has the requested length and one character of every enabled set', () => {
    for (let i = 0; i < 50; i++) {
      const password = generatePassword({ length: 6, includeUppercase: true, includeNumbers: true, includeSpecialChars: true });

      expect(password).toHaveLength(6);
      expect(has(password, PASSWORD_CHARSETS.lowercase)).toBe(true);
      expect(has(password, PASSWORD_CHARSETS.uppercase)).toBe(true);
      expect(has(password, PASSWORD_CHARSETS.numbers)).toBe(true);
      expect(has(password, PASSWORD_CHARSETS.specialChars)).toBe(true);
    }
  });

  it('uses only lowercase letters when every option is off', () => {
    const password = generatePassword({ length: 64, includeUppercase: false, includeNumbers: false, includeSpecialChars: false });

    expect(password).toMatch(/^[a-z]{64}$/);
  });

  it('leaves out a disabled set', () => {
    for (let i = 0; i < 20; i++) {
      const password = generatePassword({ length: 64, includeSpecialChars: false });

      expect(password).toMatch(/^[a-zA-Z0-9]{64}$/);
    }
  });

  it('uses the default length and every set without options', () => {
    const password = generatePassword();

    expect(password).toHaveLength(PASSWORD_LENGTH.default);
    expect(has(password, PASSWORD_CHARSETS.specialChars)).toBe(true);
  });

  it('clamps the length to the range of the slider', () => {
    expect(clampPasswordLength(1)).toBe(PASSWORD_LENGTH.min);
    expect(clampPasswordLength(1000)).toBe(PASSWORD_LENGTH.max);
    expect(clampPasswordLength('24')).toBe(24);
    expect(clampPasswordLength(undefined)).toBe(PASSWORD_LENGTH.default);
    expect(generatePassword({ length: 1000 })).toHaveLength(PASSWORD_LENGTH.max);
  });

  it('generates different passwords', () => {
    expect(generatePassword({ length: 32 })).not.toBe(generatePassword({ length: 32 }));
  });
});
