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

const loggerInfo = vi.hoisted(() => vi.fn());

vi.mock('@/utils/logger', () => {
  const logger = { info: (...args) => loggerInfo(...args), debug: vi.fn(), warn: vi.fn(), error: vi.fn() };

  return { logger, default: logger };
});

describe('shortcutAutofill — decision log', () => {
  const login = id => ({ id, deviceId: 'd1', vaultId: 'v1', contentType: 'login', securityType: SECURITY_TIER.SECRET, isT3orT2WithSif: true });

  /**
  * Makes the URI matcher return the given logins for the active tab.
  * @param {Object[]} logins - Logins to return.
  * @return {Promise<void>} Resolves when the mocks are set.
  */
  const matchLogins = async logins => {
    const { default: URIMatcher } = await import('@/partials/URIMatcher');

    vi.spyOn(URIMatcher, 'getMatchedAccounts').mockReturnValue(logins);
    browser.tabs.query = vi.fn(async () => [{ id: 7, url: 'https://example.com/login' }]);
  };

  it('logs that the extension is not configured', async () => {
    const { default: getConfiguredBoolean } = await import('@/partials/sessionStorage/configured/getConfiguredBoolean');

    getConfiguredBoolean.mockResolvedValueOnce(false);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'notConfigured' });
  });

  it('logs that the page has no matching login and the popup opens instead', async () => {
    await matchLogins([]);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'noMatches', tabId: 7, matchCount: 0 });
  });

  it('logs a single match filled at once', async () => {
    await matchLogins([login('i1')]);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'singleMatch', tabId: 7, matchCount: 1 });
  });

  it('logs a single match that needs its password fetched from the phone', async () => {
    const { sendMessageToAllFrames } = await import('@/partials/functions');

    sendMessageToAllFrames.mockResolvedValueOnce([{ canAutofillPassword: true }]);
    await matchLogins([{ ...login('i1'), securityType: SECURITY_TIER.HIGHLY_SECRET, isT3orT2WithSif: false }]);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'singleMatchFetch', tabId: 7, matchCount: 1 });
  });

  it('logs that the list of matching logins is shown', async () => {
    await matchLogins([login('i1'), login('i2')]);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'matchingList', tabId: 7, matchCount: 2 });
  });

  it('logs a page that cannot be filled', async () => {
    browser.tabs.query = vi.fn(async () => [{ id: 5, url: 'chrome://extensions' }]);

    await shortcutAutofill();

    expect(loggerInfo).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ShortcutAutofill - decision', { decision: 'internalPage', tabId: 5 });
  });
});
