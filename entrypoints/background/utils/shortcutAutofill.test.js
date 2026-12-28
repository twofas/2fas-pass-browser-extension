// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => `text:${key}` }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => true) }));
vi.mock('@/partials/TwofasNotification', () => ({ default: { show: vi.fn(async () => {}) } }));
vi.mock('@/partials/functions', () => ({ tabIsInternal: vi.fn(tab => tab.url.startsWith('chrome://')), sendMessageToAllFrames: vi.fn() }));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn(async () => []) }));
vi.mock('@/partials/contentScript/injectCSIfNotAlready', () => ({ default: vi.fn() }));
vi.mock('./sendAutofillToTab', () => ({ default: vi.fn() }));
vi.mock('./openPopupWindowInNewWindow', () => ({ default: vi.fn() }));
vi.mock('./openPopupWithFallback', () => ({ default: vi.fn() }));
vi.mock('./sendMatchingLoginsToTab', () => ({ default: vi.fn() }));

import TwofasNotification from '@/partials/TwofasNotification';
import shortcutAutofill from './shortcutAutofill.js';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('shortcutAutofill — pages that cannot be filled', () => {
  it('tells the user there is no active tab, with the keys the notification reads', async () => {
    browser.tabs.query = vi.fn(async () => []);

    await shortcutAutofill();

    expect(TwofasNotification.show).toHaveBeenCalledWith({
      Title: 'text:notification_shortcut_autofill_no_active_tab_title',
      Message: 'text:notification_shortcut_autofill_no_active_tab_message'
    }, null, true);
  });

  it('tells the user the page is internal, with the keys the notification reads', async () => {
    browser.tabs.query = vi.fn(async () => [{ id: 5, url: 'chrome://extensions' }]);

    await shortcutAutofill();

    expect(TwofasNotification.show).toHaveBeenCalledWith({
      Title: 'text:notification_shortcut_autofill_internal_page_title',
      Message: 'text:notification_shortcut_autofill_internal_page_message'
    }, 5, true);
  });
});
