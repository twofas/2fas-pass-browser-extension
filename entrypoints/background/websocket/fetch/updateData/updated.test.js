// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => key }));
vi.mock('../sendPullRequestCompleted', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn() }));
vi.mock('@/partials/sessionStorage/getItemsKeys', () => ({ default: vi.fn(async () => []) }));
vi.mock('@/partials/sessionStorage/getKey', () => ({ default: vi.fn(async name => `key-${name}`) }));
vi.mock('../../utils/generateEncryptionAESKey', () => ({
  default: vi.fn(async () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']))
}));
vi.mock('../../utils/saveItems', () => ({ default: vi.fn(async () => {}) }));
vi.mock('../../utils/saveTags', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/models/itemModels/matchModel', () => ({ default: vi.fn(async data => ({ ...data, internalData: {} })) }));

import getItems from '@/partials/sessionStorage/getItems';
import saveItems from '../../utils/saveItems';
import updateDataUpdated from './updated';

const STATE = { data: { deviceId: 'device', vaultId: 'vault', itemId: 'item-2' } };
const INFO = { data: { id: 'item-2', vaultId: 'vault', securityType: 2, content: { name: 'Updated' } }, tags: [] };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('updateDataUpdated', () => {
  it('replaces the stored item with the updated one', async () => {
    getItems.mockResolvedValue([{ id: 'item-1', securityType: 2 }, { id: 'item-2', securityType: 2, content: { name: 'Old' } }]);

    await updateDataUpdated(INFO, STATE, new ArrayBuffer(32), new ArrayBuffer(32), 'message');

    const saved = saveItems.mock.calls[0][0];

    expect(saved.map(item => item.id)).toEqual(['item-1', 'item-2']);
    expect(saved[1].content.name).toBe('Updated');
  });

  it('keeps the updated item when it is no longer among the stored items', async () => {
    getItems.mockResolvedValue([{ id: 'item-1', securityType: 2 }]);

    await updateDataUpdated(INFO, STATE, new ArrayBuffer(32), new ArrayBuffer(32), 'message');

    const saved = saveItems.mock.calls[0][0];

    expect(saved.map(item => item.id)).toEqual(['item-1', 'item-2']);
    expect(Object.keys(saved)).toEqual(['0', '1']);
  });
});
