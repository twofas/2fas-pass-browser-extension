// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import isStorageUnavailableError from './isStorageUnavailableError.js';

describe('isStorageUnavailableError', () => {
  it.each([
    'Invalid call to browser.storage.local.get(). Failed to open extension storage database because of an invalid schema version.',
    'Invalid call to browser.storage.local.set(). Disk I/O error.',
    'Invalid call to browser.storage.local.set(). Failed to open extension storage database.',
    'Invalid call to browser.storage.local.set(). Failed to create extension storage directory.',
    'Invalid call to browser.storage.local.set(). Failed to insert value [] for key devices',
    'Invalid call to browser.storage.local.set(). Database or disk is full.',
    'Invalid call to browser.storage.local.get(). Database disk image is malformed.'
  ])('recognizes "%s"', message => {
    expect(isStorageUnavailableError(new Error(message))).toBe(true);
  });

  it('recognizes a storage failure wrapped in a TwoFasError', () => {
    const original = new Error('Invalid call to browser.storage.local.set(). Disk I/O error.');

    expect(isStorageUnavailableError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: original }))).toBe(true);
  });

  it('recognizes a storage failure in the native cause', () => {
    const original = new Error('Invalid call to browser.storage.local.get(). Disk I/O error.');

    expect(isStorageUnavailableError(new Error('outer', { cause: original }))).toBe(true);
  });

  it.each([
    'Invalid call to browser.storage.local.set(). Exceeded storage quota.',
    'The operation failed for an operation-specific reason',
    'WebSocket error',
    'Failed to fetch',
    ''
  ])('does not recognize "%s"', message => {
    expect(isStorageUnavailableError(new Error(message))).toBe(false);
  });

  it('does not recognize a TwoFasError caused by something else', () => {
    expect(isStorageUnavailableError(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new TypeError('boom') }))).toBe(false);
    expect(isStorageUnavailableError(new TwoFasError(TwoFasError.internalErrors.websocketError, { event: new Event('error') }))).toBe(false);
  });

  it('handles values that are not errors', () => {
    expect(isStorageUnavailableError(null)).toBe(false);
    expect(isStorageUnavailableError(undefined)).toBe(false);
    expect(isStorageUnavailableError({})).toBe(false);
    expect(isStorageUnavailableError('Disk I/O error.')).toBe(true);
  });

  it('stops on a circular cause chain', () => {
    const error = new Error('outer');
    error.cause = error;

    expect(isStorageUnavailableError(error)).toBe(false);
  });
});
