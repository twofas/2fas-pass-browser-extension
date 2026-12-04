// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import generateSharedSecret from './generateSharedSecret';
import importSharedSecretKey from './importSharedSecretKey';
import generateSessionKeyHKDF from './generateSessionKeyHKDF';

/**
* Generates an ECDH key pair.
* @param {string} namedCurve - The curve.
* @return {Promise<CryptoKeyPair>} The key pair.
*/
const ecdhPair = namedCurve => crypto.subtle.generateKey({ name: 'ECDH', namedCurve }, true, ['deriveBits']);

/**
* Derives the session key the way the phones do: HKDF over the whole ECDH secret
* (CryptoKit hkdfDerivedSymmetricKey, Android KeyAgreement.generateSecret).
* @param {CryptoKeyPair} phone - The phone's ephemeral pair.
* @param {CryptoKey} extensionPublicKey - The extension's ephemeral public key.
* @param {Uint8Array} salt - The HKDF salt.
* @param {string} hash - The HKDF hash.
* @return {Promise<ArrayBuffer>} The 32-byte session key.
*/
const phoneSessionKey = async (phone, extensionPublicKey, salt, hash) => {
  const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: extensionPublicKey }, phone.privateKey, null);
  const ikm = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);

  return crypto.subtle.deriveBits({ name: 'HKDF', hash, salt, info: new TextEncoder().encode('SessionKey') }, ikm, 256);
};

describe('generateSharedSecret', () => {
  it.each([
    ['P-256', 32],
    ['P-521', 66]
  ])('returns the whole %s secret (%i bytes)', async (namedCurve, size) => {
    const [a, b] = await Promise.all([ecdhPair(namedCurve), ecdhPair(namedCurve)]);

    const [ab, ba] = await Promise.all([
      generateSharedSecret(b.publicKey, a.privateKey),
      generateSharedSecret(a.publicKey, b.privateKey)
    ]);

    expect(ab.byteLength).toBe(size);
    expect(new Uint8Array(ab)).toEqual(new Uint8Array(ba));
  });

  it.each([
    ['P-256', 'SHA-256'],
    ['P-521', 'SHA-512']
  ])('derives the same %s session key as the phone with HKDF-%s', async (namedCurve, hash) => {
    const [extension, phone] = await Promise.all([ecdhPair(namedCurve), ecdhPair(namedCurve)]);
    const salt = crypto.getRandomValues(new Uint8Array(16));

    const secret = await generateSharedSecret(phone.publicKey, extension.privateKey);
    const sessionKey = await generateSessionKeyHKDF(salt, await importSharedSecretKey(secret), hash);

    expect(new Uint8Array(sessionKey)).toEqual(new Uint8Array(await phoneSessionKey(phone, extension.publicKey, salt, hash)));
  });
});
