// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import base45Encode from './base45Encode';

const ALPHABET_REGEX = /^[0-9A-Z $%*+\-./:]*$/;

describe('base45Encode', () => {
  it('encodes the RFC 9285 test vectors', () => {
    const encoder = new TextEncoder();

    expect(base45Encode(encoder.encode('AB'))).toBe('BB8');
    expect(base45Encode(encoder.encode('Hello!!'))).toBe('%69 VD92EX0');
    expect(base45Encode(encoder.encode('base-45'))).toBe('UJCLQE7W581');
    expect(base45Encode(encoder.encode('ietf!'))).toBe('QED8WEX0');
  });

  it('encodes an empty input as an empty string', () => {
    expect(base45Encode(new Uint8Array(0))).toBe('');
  });

  it('encodes the extreme byte values', () => {
    expect(base45Encode(new Uint8Array([0, 0]))).toBe('000');
    expect(base45Encode(new Uint8Array([255, 255]))).toBe('FGW');
    expect(base45Encode(new Uint8Array([255]))).toBe('U5');
  });

  it('uses only the QR alphanumeric alphabet, so no lowercase letter ever appears', () => {
    const bytes = new Uint8Array(284);
    crypto.getRandomValues(bytes);

    const text = base45Encode(bytes);

    expect(text).toMatch(ALPHABET_REGEX);
    expect(text).toHaveLength(426);
  });
});
