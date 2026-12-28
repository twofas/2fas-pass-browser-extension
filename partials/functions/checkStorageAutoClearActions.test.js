// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach } from 'vitest';
import checkStorageAutoClearActions from './checkStorageAutoClearActions';

const SALT = 'a1'.repeat(16);
const DIGEST = 'b2'.repeat(32);
const KEY = 'session:autoClearActions';

describe('checkStorageAutoClearActions', () => {
  beforeEach(async () => {
    await storage.setItem(KEY, []);
  });

  it('returns false without a waiting action', async () => {
    await expect(checkStorageAutoClearActions()).resolves.toBe(false);
  });

  it('returns the salt and digest of the newest action', async () => {
    await storage.setItem(KEY, [
      { salt: 'c3'.repeat(16), digest: 'd4'.repeat(32), timestamp: 1 },
      { salt: SALT, digest: DIGEST, timestamp: 2 }
    ]);

    await expect(checkStorageAutoClearActions()).resolves.toEqual({ salt: SALT, digest: DIGEST });
    await expect(storage.getItem(KEY)).resolves.toHaveLength(2);
  });

  it.each([
    ['without a digest (the old shape with item ids)', { deviceId: 'x', vaultId: 'y', itemId: 'z', itemType: 'password', timestamp: 1 }],
    ['with a malformed salt', { salt: 'nope', digest: DIGEST, timestamp: 1 }],
    ['with a malformed digest', { salt: SALT, digest: 'nope', timestamp: 1 }]
  ])('drops an action %s', async (_, action) => {
    await storage.setItem(KEY, [action]);

    await expect(checkStorageAutoClearActions()).resolves.toBe(false);
    await expect(storage.getItem(KEY)).resolves.toEqual([]);
  });
});
