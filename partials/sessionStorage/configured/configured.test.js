// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

vi.mock('../getKey', () => ({
  default: vi.fn(async name => (name === 'configured_nonce' ? 'AAECAwQFBgcICQoL' : `${name}_key`))
}));

import generatePersistentKeys from '@/entrypoints/background/utils/generatePersistentKeys';
import getConfigured from './getConfigured';
import setConfigured from './setConfigured';

/**
* Stores a P-256 key pair without local:persistentKeyCurve, like installations before P-521.
* @async
* @return {Promise<void>}
*/
const storeLegacyP256Keys = async () => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const [spki, pkcs8] = await Promise.all([
    crypto.subtle.exportKey('spki', keys.publicKey),
    crypto.subtle.exportKey('pkcs8', keys.privateKey)
  ]);

  await storage.setItems([
    { key: 'local:persistentPublicKey', value: ArrayBufferToBase64(spki) },
    { key: 'local:persistentPrivateKey', value: ArrayBufferToBase64(pkcs8) }
  ]);
};

describe('configured value', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('round-trips with a P-521 persistent key', async () => {
    await generatePersistentKeys();

    await setConfigured(1796384373000);

    expect(await getConfigured()).toBe(1796384373000);
  });

  it('round-trips with a legacy P-256 persistent key', async () => {
    await storeLegacyP256Keys();

    await setConfigured(1796384373000);

    expect(await getConfigured()).toBe(1796384373000);
  });

  it('keeps the legacy P-256 format: AES key = the first 256 bits of the self ECDH secret', async () => {
    await storeLegacyP256Keys();
    await setConfigured(42);

    const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
    const [privateKey, publicKey] = await Promise.all([
      crypto.subtle.importKey('pkcs8', Base64ToArrayBuffer(await storage.getItem('local:persistentPrivateKey')), ecdh, false, ['deriveBits']),
      crypto.subtle.importKey('spki', Base64ToArrayBuffer(await storage.getItem('local:persistentPublicKey')), ecdh, false, [])
    ]);
    const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256);
    const aesKey = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['decrypt']);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: Base64ToArrayBuffer('AAECAwQFBgcICQoL') },
      aesKey,
      Base64ToArrayBuffer(await storage.getItem('session:configured_key'))
    );

    expect(new TextDecoder().decode(decrypted)).toBe('42');
  });
});
