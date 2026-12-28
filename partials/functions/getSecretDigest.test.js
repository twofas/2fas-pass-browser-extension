// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import getSecretDigest, { createSecretSalt, SECRET_SALT_PATTERN, SECRET_DIGEST_PATTERN } from './getSecretDigest';

describe('getSecretDigest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a random salt of 32 hex characters', () => {
    const salt = createSecretSalt();

    expect(salt).toMatch(SECRET_SALT_PATTERN);
    expect(createSecretSalt()).not.toBe(salt);
  });

  it('gives the same digest for the same password and salt only', async () => {
    const salt = createSecretSalt();
    const digest = await getSecretDigest('Secret 1', salt);

    expect(digest).toMatch(SECRET_DIGEST_PATTERN);
    expect(await getSecretDigest('Secret 1', salt)).toBe(digest);
    expect(await getSecretDigest('Secret 1 ', salt)).not.toBe(digest);
    expect(await getSecretDigest('secret 1', salt)).not.toBe(digest);
    expect(await getSecretDigest('Secret 1', createSecretSalt())).not.toBe(digest);
  });

  it('gives nothing without a password, with a wrong salt or without Web Crypto', async () => {
    const salt = createSecretSalt();

    expect(await getSecretDigest('', salt)).toBeNull();
    expect(await getSecretDigest(null, salt)).toBeNull();
    expect(await getSecretDigest('a', 'salt')).toBeNull();

    vi.stubGlobal('crypto', {});

    expect(await getSecretDigest('a', salt)).toBeNull();
  });
});
