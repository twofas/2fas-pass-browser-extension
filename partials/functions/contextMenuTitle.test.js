// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Safari reads a single ampersand in a menu title as a shortcut marker and removes it; a doubled one is shown as one.

import { describe, it, expect, vi, afterEach } from 'vitest';
import contextMenuTitle from './contextMenuTitle.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('contextMenuTitle', () => {
  it('doubles ampersands in Safari', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(contextMenuTitle('Autofill AT&T & co')).toBe('Autofill AT&&T && co');
  });

  it('leaves the title unchanged outside Safari', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(contextMenuTitle('Autofill AT&T')).toBe('Autofill AT&T');
  });
});
