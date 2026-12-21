// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../tabs/injectPromptCSIntoActiveTabs', () => ({ default: vi.fn(async () => {}) }));
vi.mock('../contextMenu/initContextMenu', () => ({ default: vi.fn(async () => {}) }));
vi.mock('../utils', () => ({
  updateBadge: vi.fn(async () => {}),
  updateContextMenu: vi.fn(async () => {}),
  setBadgeLocked: vi.fn(async () => {}),
  notifyShareTabs: vi.fn(async () => {})
}));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn(async () => []) }));

import onConfiguredChange from './onConfiguredChange';
import injectPromptCSIntoActiveTabs from '../tabs/injectPromptCSIntoActiveTabs';
import initContextMenu from '../contextMenu/initContextMenu';
import { updateBadge, setBadgeLocked, notifyShareTabs } from '../utils';

describe('onConfiguredChange — prompt.js after unlocking', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await storage.removeItem('local:contextMenu');
  });

  it('injects prompt.js into the active tabs when the vault is unlocked', async () => {
    await onConfiguredChange(true);

    expect(injectPromptCSIntoActiveTabs).toHaveBeenCalledTimes(1);
  });

  it('injects prompt.js also when the context menu is turned off', async () => {
    await storage.setItem('local:contextMenu', false);

    await onConfiguredChange(true);

    expect(injectPromptCSIntoActiveTabs).toHaveBeenCalledTimes(1);
  });

  it('does not inject when the vault gets locked', async () => {
    await onConfiguredChange(false);

    expect(injectPromptCSIntoActiveTabs).not.toHaveBeenCalled();
  });
});

describe('onConfiguredChange — the badge does not depend on the context menu setting', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await storage.setItem('local:contextMenu', false);
  });

  it('unlocks the badge and notifies the share tabs when the context menu is turned off', async () => {
    await onConfiguredChange(true);

    expect(updateBadge).toHaveBeenCalledWith(true, []);
    expect(notifyShareTabs).toHaveBeenCalledWith(true);
    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });

  it('locks the badge and notifies the share tabs when the context menu is turned off', async () => {
    await onConfiguredChange(false);

    expect(setBadgeLocked).toHaveBeenCalledTimes(1);
    expect(notifyShareTabs).toHaveBeenCalledWith(false);
    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });
});
