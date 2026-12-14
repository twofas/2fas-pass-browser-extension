// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const STORAGE_FAILURE_PHRASES = /* @__PURE__ */ Object.freeze([
  'extension storage database',
  'extension storage directory',
  'failed to insert value',
  'failed to calculate storage size',
  'disk i/o error',
  'database or disk is full',
  'database disk image is malformed',
  'unable to open database file',
  'file is not a database',
  'attempt to write a readonly database'
]);

const MAX_CHAIN_DEPTH = 5;

/**
* Checks whether a message reports that the browser could not read or write the extension storage database.
* @param {*} message - The error message.
* @return {boolean} True for a storage database failure.
*/
const isStorageFailureMessage = message => {
  if (typeof message !== 'string' || message.length === 0) {
    return false;
  }

  const lower = message.toLowerCase();

  return STORAGE_FAILURE_PHRASES.some(phrase => lower.includes(phrase));
};

/**
* Checks whether an error means that the browser storage of the extension is unavailable.
* Safari keeps `storage.local` in an SQLite file and rejects every call when that file cannot be opened,
* read or written. The original error is often wrapped (TwoFasError `event`, native `cause`), so the chain is followed.
* @param {*} error - The caught value.
* @return {boolean} True when the storage database failed.
*/
const isStorageUnavailableError = error => {
  let current = error;

  for (let depth = 0; depth < MAX_CHAIN_DEPTH; depth++) {
    if (current === null || current === undefined) {
      return false;
    }

    if (isStorageFailureMessage(typeof current === 'string' ? current : current.message)) {
      return true;
    }

    const next = current.event ?? current.cause;

    if (next === current) {
      return false;
    }

    current = next;
  }

  return false;
};

export default isStorageUnavailableError;
