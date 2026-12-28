// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { sendMessageToTab } = vi.hoisted(() => ({ sendMessageToTab: vi.fn() }));

vi.mock('@/partials/functions', () => ({ sendMessageToTab }));

import sendAutoClearAction from './sendAutoClearAction';

const SALT = 'a1'.repeat(16);
const DIGEST = 'b2'.repeat(32);
const KEY = 'session:autoClearActions';
const SENDER = { tab: { id: 7 } };

describe('sendAutoClearAction', () => {
  beforeEach(async () => {
    sendMessageToTab.mockReset();
    await storage.setItem(KEY, [{ salt: SALT, digest: DIGEST, timestamp: 1 }]);
  });

  it('sends only the salt and digest to the focused tab and drops the action once a side checked the clipboard', async () => {
    sendMessageToTab.mockResolvedValueOnce({ status: 'ok' }).mockResolvedValueOnce(undefined);

    await sendAutoClearAction({ salt: SALT, digest: DIGEST }, SENDER);

    expect(sendMessageToTab).toHaveBeenCalledWith(7, { action: REQUEST_ACTIONS.AUTO_CLEAR_ACTION, salt: SALT, digest: DIGEST, target: REQUEST_TARGETS.FOCUS_CONTENT });
    expect(sendMessageToTab).toHaveBeenCalledWith(7, { action: REQUEST_ACTIONS.AUTO_CLEAR_ACTION, salt: SALT, digest: DIGEST, target: REQUEST_TARGETS.POPUP });
    await expect(storage.getItem(KEY)).resolves.toEqual([]);
  });

  it('keeps the action when no side could check the clipboard', async () => {
    sendMessageToTab.mockResolvedValue({ status: 'error' });

    await sendAutoClearAction({ salt: SALT, digest: DIGEST }, SENDER);

    await expect(storage.getItem(KEY)).resolves.toHaveLength(1);
  });
});
