// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { sanitizeMeta } from './sanitize';

describe('sanitizeMeta', () => {
  it('keeps boolean flags whose key looks sensitive', () => {
    const meta = sanitizeMeta({ canAutofillPassword: true, canAutofillRegularPassword: false, fcmTokenPresent: true, value: false });

    expect(meta).toEqual({ canAutofillPassword: true, canAutofillRegularPassword: false, fcmTokenPresent: true, value: false });
  });

  it('keeps boolean flags nested in objects and arrays', () => {
    const meta = sanitizeMeta({ frames: [{ canAutofillPassword: true }], state: { passwordFilled: false } });

    expect(meta).toEqual({ frames: [{ canAutofillPassword: true }], state: { passwordFilled: false } });
  });

  it('still redacts strings, numbers, objects and arrays under sensitive keys', () => {
    const meta = sanitizeMeta({
      password: 'hunter2',
      passwordInputsCount: 2,
      token: { present: true },
      maskedPasswordGroups: [{ positions: [1, 2] }],
      value: 'pl'
    });

    expect(meta).toEqual({
      password: '[REDACTED]',
      passwordInputsCount: '[REDACTED]',
      token: '[REDACTED]',
      maskedPasswordGroups: '[REDACTED]',
      value: '[REDACTED]'
    });
  });

  it('redacts a username to its length', () => {
    expect(sanitizeMeta({ username: 'greg' })).toEqual({ username: '[REDACTED len=4]' });
  });

  it('wraps a bare boolean without redacting it', () => {
    expect(sanitizeMeta(true)).toEqual({ value: true });
  });
});
