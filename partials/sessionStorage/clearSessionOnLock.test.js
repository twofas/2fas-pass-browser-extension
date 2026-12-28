// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach } from 'vitest';
import clearSessionOnLock from './clearSessionOnLock';

const DIGEST = { salt: 'a'.repeat(32), digest: 'b'.repeat(64) };

describe('clearSessionOnLock', () => {
  beforeEach(async () => {
    await browser.storage.session.clear();
  });

  it('removes the vault data and keeps the pending clipboard auto clear', async () => {
    await storage.setItem('session:items-chunk-0', 'ENCRYPTED');
    await storage.setItem('session:configured', 'x');
    await storage.setItem('session:autoClearClipboardDigest', DIGEST);
    await storage.setItem('session:autoClearActions', [{ ...DIGEST, timestamp: 1 }]);

    await clearSessionOnLock();

    expect(await browser.storage.session.get(null)).toEqual({
      autoClearClipboardDigest: DIGEST,
      autoClearActions: [{ ...DIGEST, timestamp: 1 }]
    });
  });

  it('leaves the session storage empty when no clipboard auto clear is pending', async () => {
    await storage.setItem('session:items-chunk-0', 'ENCRYPTED');
    await storage.setItem('session:autoClearActions', []);

    await clearSessionOnLock();

    expect(await browser.storage.session.get(null)).toEqual({});
  });
});
