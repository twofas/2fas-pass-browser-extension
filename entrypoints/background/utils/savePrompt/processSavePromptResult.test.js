// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// "Add" silences the prompt in the tab only while the request to the phone runs; "Ignore this domain" for good.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../openPopupWindowInNewWindow', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/partials/functions', () => ({ getCurrentDevice: vi.fn(async () => ({ id: 'device-1' })) }));

import processSavePromptResult from './processSavePromptResult';
import openPopupWindowInNewWindow from '../openPopupWindowInNewWindow';
import { takePendingFetchRequest } from '@/partials/functions/pendingFetchRequest';

const TAB_ID = 31;
const STORAGE_KEY = 'session:savePromptContext-31';

describe('processSavePromptResult — tab suppression', () => {
  beforeEach(async () => {
    await storage.removeItem(`session:savePromptSuppressed-${TAB_ID}`);
    await storage.setItem(STORAGE_KEY, JSON.stringify({
      tabId: TAB_ID,
      url: 'https://example.com/login',
      tabUrl: 'https://example.com/login',
      values: { username: 'jan', password: 'S3cret!' }
    }));
  });

  it('silences the prompt for the save request after "Add"', async () => {
    await processSavePromptResult({ storageKey: STORAGE_KEY, status: 'newLogin' }, [], {}, {});

    expect(await storage.getItem(`session:savePromptSuppressed-${TAB_ID}`)).toMatchObject({ type: 'saveRequest', at: expect.any(Number) });
  });

  it('silences the prompt for good after "Ignore this domain"', async () => {
    await processSavePromptResult({ storageKey: STORAGE_KEY, status: 'doNotAsk' }, [], {}, {});

    expect(await storage.getItem(`session:savePromptSuppressed-${TAB_ID}`)).toBe(true);
  });
});

describe('processSavePromptResult — request handed to the popup', () => {
  beforeEach(async () => {
    openPopupWindowInNewWindow.mockClear();
    await storage.setItem(STORAGE_KEY, JSON.stringify({
      tabId: TAB_ID,
      url: 'https://example.com/login',
      tabUrl: 'https://example.com/login',
      values: { username: 'jan', password: 'S3cret!' }
    }));
  });

  it.each([
    ['newLogin', { storageKey: STORAGE_KEY, status: 'newLogin' }, 'addData'],
    ['updateLogin', { storageKey: STORAGE_KEY, status: 'updateLogin', contentType: 'login', deviceId: 'd', vaultId: 'v', itemId: 'i' }, 'updateData']
  ])('keeps the password out of the popup URL for %s', async (_, request, action) => {
    await processSavePromptResult(request, [], {}, {});

    const { pathname } = openPopupWindowInNewWindow.mock.calls[0][0];

    expect(pathname).toMatch(/^\/fetch\/ref-[0-9a-f-]{36}$/);
    expect(decodeURIComponent(pathname)).not.toContain('S3cret!');
    expect(decodeURIComponent(pathname)).not.toContain('jan');

    const stored = await takePendingFetchRequest(pathname.slice('/fetch/'.length));

    expect(stored.action).toBe(action);
    expect(stored.from).toBe('savePrompt');
    expect(stored.data.content.s_password).toEqual({ value: 'S3cret!', action: 'set' });
  });
});
