// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('../migrations/initializeStorage', () => ({ resetStorage: vi.fn(async () => { calls.push('resetStorage'); }) }));
vi.mock('./onConfiguredChange', () => ({ default: vi.fn(async () => { calls.push('onConfiguredChange'); return true; }) }));
vi.mock('../utils', () => ({ openInstallPage: vi.fn(async () => { calls.push('openInstallPage'); }) }));

import { resetStorage } from '../migrations/initializeStorage';
import onConfiguredChange from './onConfiguredChange';
import { openInstallPage } from '../utils';
import handleResetExtension from './handleResetExtension';

const MIGRATIONS = { state: true };

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe('handleResetExtension', () => {
  it('rebuilds the badge and the context menu for a disconnected extension once the storage is reset', async () => {
    await handleResetExtension(MIGRATIONS);

    expect(resetStorage).toHaveBeenCalledWith(MIGRATIONS);
    expect(onConfiguredChange).toHaveBeenCalledWith(false);
    expect(calls).toEqual(['resetStorage', 'onConfiguredChange', 'openInstallPage']);
  });

  it('touches nothing else when the storage could not be reset', async () => {
    resetStorage.mockRejectedValueOnce(new Error('clear failed'));

    await expect(handleResetExtension(MIGRATIONS)).rejects.toThrow('clear failed');

    expect(onConfiguredChange).not.toHaveBeenCalled();
    expect(openInstallPage).not.toHaveBeenCalled();
  });
});
