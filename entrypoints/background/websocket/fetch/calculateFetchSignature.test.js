// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

vi.mock('@/partials/sessionStorage/getKey', () => ({
  default: vi.fn(async (name, data) => `${name}_${data?.uuid ?? ''}`)
}));

import generatePersistentKeys from '@/entrypoints/background/utils/generatePersistentKeys';
import compressPublicKey from '@/partials/functions/compressPublicKey';
import generateEphemeralKeys from '../connect/generateEphemeralKeys';
import calculateFetchSignature from './calculateFetchSignature';

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const DEVICE_ID = '9f2c5a7e-0b1d-4c3e-8f6a-2d4b6c8e0a1f';
const TIMESTAMP = '1796384373000';

describe('calculateFetchSignature', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('signs the unchanged fetch text with P-521 and SHA-512 for a new installation', async () => {
    await generatePersistentKeys();
    const { uuid } = await generateEphemeralKeys();

    const signatureB64 = await calculateFetchSignature(SESSION_ID, DEVICE_ID, uuid, TIMESTAMP);

    const ephemeralSpki = Base64ToArrayBuffer(await storage.getItem(`session:ephe_public_key_${uuid}`));
    const ephemeralHex = ArrayBufferToHex(await compressPublicKey(ephemeralSpki));
    const publicKey = await crypto.subtle.importKey('spki', Base64ToArrayBuffer(await storage.getItem('local:persistentPublicKey')), { name: 'ECDSA', namedCurve: 'P-521' }, false, ['verify']);
    const signedText = `${SESSION_ID}${DEVICE_ID}${ephemeralHex}${TIMESTAMP}`.toLowerCase();
    const signature = Base64ToArrayBuffer(signatureB64);

    expect(signature.byteLength).toBe(132);
    expect(ephemeralHex).toHaveLength(134);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-512' }, publicKey, signature, new TextEncoder().encode(signedText))).toBe(true);
  });
});
