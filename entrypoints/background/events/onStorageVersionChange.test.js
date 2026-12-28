// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Turning the context menu off in the settings used to stop the whole handler, so the toolbar badge kept the old
// count after a sync until the page was reloaded or the tab switched.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../contextMenu/initContextMenu', () => ({ default: vi.fn(async () => {}) }));
vi.mock('../utils', () => ({
  updateBadge: vi.fn(async () => {}),
  updateContextMenu: vi.fn(async () => {}),
  setBadgeLocked: vi.fn(async () => {}),
  notifyShareTabs: vi.fn(async () => {})
}));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn(async () => [{ id: 'a' }]) }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => true) }));

import onStorageVersionChange from './onStorageVersionChange.js';
import initContextMenu from '../contextMenu/initContextMenu';
import { updateBadge, setBadgeLocked, notifyShareTabs } from '../utils';

beforeEach(async () => {
  vi.clearAllMocks();
  await storage.removeItem('local:contextMenu');
});

describe('onStorageVersionChange — the badge does not depend on the context menu setting', () => {
  it('updates the badge and the context menu after the vault changed', async () => {
    await onStorageVersionChange(3);

    expect(updateBadge).toHaveBeenCalledWith(true, [{ id: 'a' }]);
    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });

  it('updates the badge when the context menu is turned off', async () => {
    await storage.setItem('local:contextMenu', false);

    await onStorageVersionChange(3);

    expect(updateBadge).toHaveBeenCalledWith(true, [{ id: 'a' }]);
    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });

  it('locks the badge when the session was cleared and the context menu is turned off', async () => {
    await storage.setItem('local:contextMenu', false);

    await onStorageVersionChange(undefined);

    expect(setBadgeLocked).toHaveBeenCalledTimes(1);
    expect(notifyShareTabs).toHaveBeenCalledWith(false);
    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });
});
