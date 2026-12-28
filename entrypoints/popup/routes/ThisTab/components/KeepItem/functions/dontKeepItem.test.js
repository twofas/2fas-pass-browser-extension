// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const getItemMock = vi.fn();

vi.mock('@/partials/sessionStorage/getItem', () => ({ default: (...args) => getItemMock(...args) }));
vi.mock('@/partials/sessionStorage/getKey', () => ({ default: vi.fn(async (name, { itemId }) => `${name}-${itemId}`) }));

import { ENCRYPTION_KEYS } from '@/constants';
import dontKeepItem from './dontKeepItem';

const STATE = { deviceId: 'device', vaultId: 'vault', itemId: 'item' };
const KEY = `session:${ENCRYPTION_KEYS.ITEM_T2.sK}-item`;

describe('dontKeepItem', () => {
  beforeEach(async () => {
    getItemMock.mockReset();
    await storage.setItem(KEY, 'RAW-ITEM-KEY');
  });

  it('removes the key of the fetched item when the stored item holds no secret', async () => {
    getItemMock.mockResolvedValue({ sifExists: false });

    await expect(dontKeepItem(STATE)).resolves.toBe(true);

    expect(await storage.getItem(KEY)).toBeNull();
  });

  it('removes the key when the item is gone', async () => {
    getItemMock.mockResolvedValue(undefined);

    await dontKeepItem(STATE);

    expect(await storage.getItem(KEY)).toBeNull();
  });

  it('keeps the key the stored secret of the item is decrypted with', async () => {
    getItemMock.mockResolvedValue({ sifExists: true });

    await expect(dontKeepItem(STATE)).resolves.toBe(false);

    expect(await storage.getItem(KEY)).toBe('RAW-ITEM-KEY');
  });

  it('does nothing without the item ids', async () => {
    await expect(dontKeepItem({})).resolves.toBe(false);

    expect(getItemMock).not.toHaveBeenCalled();
  });
});
