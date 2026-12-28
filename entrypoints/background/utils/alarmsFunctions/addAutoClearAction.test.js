// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import addAutoClearAction from './addAutoClearAction';

const SALT = 'a1'.repeat(16);
const DIGEST = 'b2'.repeat(32);
const ACTIONS_KEY = 'session:autoClearActions';
const DIGEST_KEY = 'session:autoClearClipboardDigest';

describe('addAutoClearAction', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1000);
    await storage.removeItem(ACTIONS_KEY);
    await storage.removeItem(DIGEST_KEY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('moves the digest of the copied value into a waiting action', async () => {
    await storage.setItem(DIGEST_KEY, { salt: SALT, digest: DIGEST });

    await addAutoClearAction();

    await expect(storage.getItem(ACTIONS_KEY)).resolves.toEqual([{ salt: SALT, digest: DIGEST, timestamp: 1000 }]);
    await expect(storage.getItem(DIGEST_KEY)).resolves.toBeNull();
  });

  it('adds nothing when no digest is left (the session was cleared by a lock)', async () => {
    await addAutoClearAction();

    await expect(storage.getItem(ACTIONS_KEY)).resolves.toBeNull();
  });
});
