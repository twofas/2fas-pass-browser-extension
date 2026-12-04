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
import generateSecurityIcon from '@/entrypoints/background/utils/generateSecurityIcon';
import compressPublicKey from '@/partials/functions/compressPublicKey';
import generateEphemeralKeys from './generateEphemeralKeys';
import generateSessionID from './generateSessionID';
import calculateConnectSignature from './calculateConnectSignature';
import generateQRData from './generateQRData';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/**
* Decodes Base45 (RFC 9285) the way the phone reads the QR code.
* @param {string} text - The Base45 text.
* @return {Uint8Array} The decoded bytes.
*/
const base45Decode = text => {
  const out = [];

  for (let i = 0; i < text.length; i += 3) {
    const chunk = text.slice(i, i + 3);
    const value = [...chunk].reduce((sum, char, index) => sum + ALPHABET.indexOf(char) * (45 ** index), 0);

    if (chunk.length === 3) {
      out.push(Math.floor(value / 256), value % 256);
    } else {
      out.push(value);
    }
  }

  return new Uint8Array(out);
};

/**
* Stores a P-256 key pair the way installations before P-521 did: without local:persistentKeyCurve.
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

/**
* Runs the QR part of the connect flow and decodes the result like the phone.
* @async
* @return {Promise<Object>} The QR text, its fields and the inputs used to build it.
*/
const buildPairingQr = async () => {
  const ephemeral = await generateEphemeralKeys();
  const sessionID = await generateSessionID();
  const signature = await calculateConnectSignature(ephemeral.publicKey, sessionID);
  const text = await generateQRData(ephemeral.publicKey, sessionID, signature);
  const bytes = base45Decode(text);

  return { text, bytes, sessionID, signature, ephemeral };
};

/**
* Splits the QR bytes into fields for a key size.
* @param {Uint8Array} bytes - The decoded QR bytes.
* @param {number} keySize - The compressed key size.
* @return {Object} The fields.
*/
const splitFields = (bytes, keySize) => ({
  scheme: bytes[0],
  suite: bytes[1],
  sessionId: bytes.slice(2, 18),
  pkPersBe: bytes.slice(18, 18 + keySize),
  pkEpheBe: bytes.slice(18 + keySize, 18 + 2 * keySize),
  signature: bytes.slice(18 + 2 * keySize)
});

/**
* Verifies the connect signature like the phone: over the same text as before the Base45 change.
* @async
* @param {Object} fields - The QR fields.
* @param {Object} algorithm - The curve and hash.
* @return {Promise<boolean>} Whether the signature is valid.
*/
const verifyLikePhone = async (fields, { namedCurve, hash }) => {
  const publicKey = await crypto.subtle.importKey('spki', Base64ToArrayBuffer(await storage.getItem('local:persistentPublicKey')), { name: 'ECDSA', namedCurve }, false, ['verify']);
  const signedText = `${ArrayBufferToHex(fields.sessionId.buffer)}${ArrayBufferToHex(fields.pkPersBe.buffer)}${ArrayBufferToHex(fields.pkEpheBe.buffer)}`.toLowerCase();

  return crypto.subtle.verify({ name: 'ECDSA', hash }, publicKey, fields.signature, new TextEncoder().encode(signedText));
};

describe('generateQRData', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  describe('new installation (P-521, SHA-512)', () => {
    beforeEach(async () => {
      await generatePersistentKeys();
    });

    it('marks the persistent key as P-521 in the same write as the keys', async () => {
      expect(await storage.getItem('local:persistentKeyCurve')).toBe('P-521');
    });

    it('encodes scheme 2, suite 2 and the raw fields as 284 bytes of Base45', async () => {
      const { text, bytes, sessionID, ephemeral } = await buildPairingQr();
      const fields = splitFields(bytes, 67);

      expect(text).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
      expect(text).toHaveLength(426);
      expect(bytes).toHaveLength(284);
      expect(fields.scheme).toBe(2);
      expect(fields.suite).toBe(2);
      expect(ArrayBufferToHex(fields.sessionId.buffer)).toBe(sessionID);
      expect(fields.pkEpheBe).toEqual(new Uint8Array(Base64ToArrayBuffer(ephemeral.publicKey)));
      expect(fields.signature).toHaveLength(132);
    });

    it('signs the unchanged connect text with P-521 and SHA-512', async () => {
      const { bytes } = await buildPairingQr();

      expect(await verifyLikePhone(splitFields(bytes, 67), { namedCurve: 'P-521', hash: 'SHA-512' })).toBe(true);
    });

    it('puts into the QR exactly the bytes the security icon is computed from', async () => {
      const { bytes } = await buildPairingQr();
      const fields = splitFields(bytes, 67);
      const migrationInput = new Uint8Array(await compressPublicKey(Base64ToArrayBuffer(await storage.getItem('local:persistentPublicKey'))));

      expect(fields.pkPersBe).toEqual(migrationInput);

      await generateSecurityIcon(ArrayBufferToBase64(fields.pkPersBe.buffer));
      const securityIcon = await storage.getItem('local:securityIcon');

      expect(securityIcon.icon).toEqual(expect.any(String));
      expect(securityIcon.colors).toHaveLength(3);
      expect(new Set(securityIcon.colors).size).toBe(3);
    });
  });

  describe('existing installation (P-256 without local:persistentKeyCurve)', () => {
    beforeEach(async () => {
      await storeLegacyP256Keys();
    });

    it('encodes scheme 2, suite 1 and the raw fields as 148 bytes of Base45', async () => {
      const { text, bytes, sessionID } = await buildPairingQr();
      const fields = splitFields(bytes, 33);

      expect(text).toHaveLength(222);
      expect(bytes).toHaveLength(148);
      expect(fields.scheme).toBe(2);
      expect(fields.suite).toBe(1);
      expect(ArrayBufferToHex(fields.sessionId.buffer)).toBe(sessionID);
      expect(fields.signature).toHaveLength(64);
    });

    it('still signs with P-256 and SHA-256', async () => {
      const { bytes } = await buildPairingQr();

      expect(await verifyLikePhone(splitFields(bytes, 33), { namedCurve: 'P-256', hash: 'SHA-256' })).toBe(true);
    });

    it('generates a P-256 ephemeral key', async () => {
      const { ephemeral } = await buildPairingQr();

      expect(new Uint8Array(Base64ToArrayBuffer(ephemeral.publicKey))).toHaveLength(33);
    });
  });

  it('refuses to build a QR when the stored key does not match local:persistentKeyCurve', async () => {
    await storeLegacyP256Keys();
    await storage.setItem('local:persistentKeyCurve', 'P-521');

    await expect(generateQRData(btoa('x'.repeat(67)), '00'.repeat(16), '00'.repeat(132))).rejects.toThrow();
  });
});
