// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import compressPublicKey from './compressPublicKey';

/**
* Generates a key pair and returns its SPKI and raw (uncompressed) public key.
* @param {string} namedCurve - The curve.
* @return {Promise<{ spki: ArrayBuffer, raw: Uint8Array }>} The exported public key.
*/
const keyFor = async namedCurve => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve }, true, ['sign', 'verify']);
  const [spki, raw] = await Promise.all([
    crypto.subtle.exportKey('spki', keys.publicKey),
    crypto.subtle.exportKey('raw', keys.publicKey)
  ]);

  return { spki, raw: new Uint8Array(raw) };
};

describe('compressPublicKey', () => {
  it.each([
    ['P-256', 33],
    ['P-521', 67]
  ])('compresses a %s key to %i bytes: parity prefix and the X coordinate', async (namedCurve, size) => {
    const { spki, raw } = await keyFor(namedCurve);

    const compressed = new Uint8Array(await compressPublicKey(spki));
    const coordinateSize = (raw.length - 1) / 2;

    expect(compressed).toHaveLength(size);
    expect(compressed[0]).toBe(raw[raw.length - 1] % 2 ? 3 : 2);
    expect(compressed.slice(1)).toEqual(raw.slice(1, coordinateSize + 1));
  });

  it('rejects a key on a curve outside the suites', async () => {
    const { spki } = await keyFor('P-384');

    await expect(compressPublicKey(spki)).rejects.toThrow();
  });
});
