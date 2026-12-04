// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { EC_KEY_SUITES, getPersistentKeySuite, getSpkiNamedCurve } from './ecKeySuites';

/**
* Generates an ECDSA key pair and exports its public key as SPKI.
* @param {string} namedCurve - The curve.
* @return {Promise<ArrayBuffer>} The SPKI public key.
*/
const spkiFor = async namedCurve => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve }, true, ['sign', 'verify']);
  return crypto.subtle.exportKey('spki', keys.publicKey);
};

describe('ecKeySuites', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  describe('getPersistentKeySuite', () => {
    it('falls back to P-256 with SHA-256 when local:persistentKeyCurve does not exist', async () => {
      const suite = await getPersistentKeySuite();

      expect(suite).toBe(EC_KEY_SUITES['P-256']);
      expect(suite).toMatchObject({ id: 1, namedCurve: 'P-256', hash: 'SHA-256', compressedKeyBytes: 33, signatureBytes: 64 });
    });

    it('returns P-521 with SHA-512 when local:persistentKeyCurve says P-521', async () => {
      await storage.setItem('local:persistentKeyCurve', 'P-521');

      const suite = await getPersistentKeySuite();

      expect(suite).toBe(EC_KEY_SUITES['P-521']);
      expect(suite).toMatchObject({ id: 2, namedCurve: 'P-521', hash: 'SHA-512', compressedKeyBytes: 67, signatureBytes: 132 });
    });

    it('falls back to P-256 for a value it does not know', async () => {
      await storage.setItem('local:persistentKeyCurve', 'P-384');

      expect(await getPersistentKeySuite()).toBe(EC_KEY_SUITES['P-256']);
    });
  });

  describe('getSpkiNamedCurve', () => {
    it('reads P-256 from a P-256 SPKI key', async () => {
      expect(getSpkiNamedCurve(await spkiFor('P-256'))).toBe('P-256');
    });

    it('reads P-521 from a P-521 SPKI key', async () => {
      expect(getSpkiNamedCurve(await spkiFor('P-521'))).toBe('P-521');
    });

    it('returns null for a curve outside the suites and for garbage', async () => {
      expect(getSpkiNamedCurve(await spkiFor('P-384'))).toBeNull();
      expect(getSpkiNamedCurve(new Uint8Array([1, 2, 3]).buffer)).toBeNull();
    });
  });
});
