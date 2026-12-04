// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Elliptic curve suites of the persistent and ephemeral keys. The id is the suite byte of the pairing QR code.
* ecdhBits is the length passed to ECDH deriveBits: P-256 keeps the 256 bits it always used, P-521 takes the whole
* secret (null), as the phones do. The hash is used for ECDSA signatures and the session key HKDF.
*/
export const EC_KEY_SUITES = /* @__PURE__ */ Object.freeze({
  'P-256': /* @__PURE__ */ Object.freeze({ id: 1, namedCurve: 'P-256', hash: 'SHA-256', ecdhBits: 256, compressedKeyBytes: 33, signatureBytes: 64 }),
  'P-521': /* @__PURE__ */ Object.freeze({ id: 2, namedCurve: 'P-521', hash: 'SHA-512', ecdhBits: null, compressedKeyBytes: 67, signatureBytes: 132 })
});

export const NEW_PERSISTENT_KEY_CURVE = 'P-521';

const CURVE_OIDS = /* @__PURE__ */ Object.freeze([
  /* @__PURE__ */ Object.freeze({ namedCurve: 'P-256', oid: /* @__PURE__ */ Object.freeze([0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07]) }),
  /* @__PURE__ */ Object.freeze({ namedCurve: 'P-521', oid: /* @__PURE__ */ Object.freeze([0x06, 0x05, 0x2b, 0x81, 0x04, 0x00, 0x23]) })
]);

/**
* Reads the suite of the persistent key. Installations from before P-521 have no local:persistentKeyCurve,
* so a missing (or unknown) value means P-256.
* @async
* @return {Promise<Object>} The suite from EC_KEY_SUITES.
*/
export const getPersistentKeySuite = async () => {
  const namedCurve = await storage.getItem('local:persistentKeyCurve');

  return EC_KEY_SUITES[namedCurve] || EC_KEY_SUITES['P-256'];
};

/**
* Reads the named curve from the algorithm identifier of an SPKI EC public key.
* @param {ArrayBuffer} spkiAB - The SPKI public key.
* @return {string|null} 'P-256', 'P-521' or null for any other key.
*/
export const getSpkiNamedCurve = spkiAB => {
  const bytes = new Uint8Array(spkiAB);
  const header = bytes.subarray(0, 32);

  for (const { namedCurve, oid } of CURVE_OIDS) {
    for (let i = 0; i + oid.length <= header.length; i++) {
      if (oid.every((byte, j) => header[i + j] === byte)) {
        return namedCurve;
      }
    }
  }

  return null;
};
