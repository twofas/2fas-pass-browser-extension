// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const compressed = [];

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => key }));
vi.mock('@/partials/sessionStorage/getKey', () => ({ default: vi.fn(async (name, { vaultId, chunkIndex }) => `${name}-${vaultId}-${chunkIndex}`) }));
vi.mock('@/partials/gzip/compress', () => ({
  default: vi.fn(async json => {
    compressed.push(JSON.parse(json));

    return new TextEncoder().encode('chunk').buffer;
  })
}));

import Login from '@/models/itemModels/Login';
import saveItems from './saveItems';

const DEVICE = '22222222-2222-4222-8222-222222222222';
const OTHER_DEVICE = '55555555-5555-4555-8555-555555555555';
const VAULT_A = '33333333-3333-4333-8333-333333333333';
const VAULT_B = '44444444-4444-4444-8444-444444444444';

const login = (id, deviceId, vaultId) => new Login({ id, deviceId, vaultId, createdAt: 1, updatedAt: 2, securityType: 2, content: { iconType: 0, name: id } });

describe('saveItems', () => {
  beforeEach(async () => {
    compressed.length = 0;
    await browser.storage.session.clear();
    await storage.setItem('local:devices', [{ id: DEVICE, uuid: 'connected', updatedAt: 1, supportedFeatures: [] }, { id: OTHER_DEVICE, uuid: 'connected', updatedAt: 0, supportedFeatures: [] }]);
  });

  it('saves only the items of the vault, although the caller passes the items of every vault', async () => {
    const items = [
      login('11111111-1111-4111-8111-11111111111a', DEVICE, VAULT_A),
      login('11111111-1111-4111-8111-11111111111b', DEVICE, VAULT_B),
      login('11111111-1111-4111-8111-11111111111c', OTHER_DEVICE, VAULT_A)
    ];

    await saveItems(items, DEVICE, VAULT_A);

    expect(compressed[0].map(item => item.id)).toEqual(['11111111-1111-4111-8111-11111111111a']);
  });

  it('gives plain items from the mobile app the device and the vault they are saved for', async () => {
    const plain = { id: '11111111-1111-4111-8111-11111111111d', createdAt: 1, updatedAt: 2, securityType: 2, contentType: 'login', contentVersion: Login.contentVersion, content: { iconType: 0, name: 'new' } };

    await saveItems([plain], DEVICE, VAULT_A);

    expect(compressed[0]).toHaveLength(1);
    expect(compressed[0][0]).toMatchObject({ deviceId: DEVICE, vaultId: VAULT_A });
  });

  it('raises the storage version', async () => {
    await saveItems([], DEVICE, VAULT_A);
    await saveItems([], DEVICE, VAULT_A);

    expect(await storage.getItem('session:storageVersion')).toBe(2);
  });
});
