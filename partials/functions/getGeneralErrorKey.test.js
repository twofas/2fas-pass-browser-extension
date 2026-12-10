// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import getGeneralErrorKey from './getGeneralErrorKey.js';

describe('getGeneralErrorKey', () => {
  it('returns the storage message key when the browser storage failed', () => {
    const original = new Error('Invalid call to browser.storage.local.set(). Disk I/O error.');

    expect(getGeneralErrorKey(original)).toBe('error_storage_unavailable');
    expect(getGeneralErrorKey(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: original }))).toBe('error_storage_unavailable');
  });

  it('returns the general message key for any other error', () => {
    expect(getGeneralErrorKey(new TypeError('boom'))).toBe('error_general');
    expect(getGeneralErrorKey(undefined)).toBe('error_general');
  });
});
