// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Popup-only actions must not be reachable from a content script: it runs inside a web page's renderer process.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));

const utils = vi.hoisted(() => ({
  openBrowserPage: vi.fn(async () => {}),
  openPopupWindowInNewWindow: vi.fn(async () => {}),
  openInstallPage: vi.fn(async () => {}),
  getLocalKey: vi.fn(async () => 'KEY'),
  sendAutoClearAction: vi.fn(),
  handleAutofillCardWithPermission: vi.fn(async () => {}),
  handleAutofillWithPermission: vi.fn(async () => {}),
  processCrossDomainDialogResult: vi.fn(async () => {}),
  processMatchingLoginsResult: vi.fn(async () => {}),
  processSavePromptResult: vi.fn(async () => {}),
  handleLogEvent: vi.fn()
}));

vi.mock('../utils', () => utils);

const resetStorage = vi.hoisted(() => vi.fn(async () => {}));

vi.mock('../migrations/initializeStorage', () => ({ resetStorage, whenStorageInitialized: vi.fn(async () => {}) }));

import onMessage from './onMessage';

const POPUP = { id: browser.runtime.id, url: browser.runtime.getURL('/popup.html') };
const CONTENT_SCRIPT = { id: browser.runtime.id, url: 'https://example.com/login', tab: { id: 7 }, frameId: 0 };

const POPUP_ONLY_REQUESTS = [
  ['OPEN_POPUP_WINDOW_IN_NEW_WINDOW', { pathname: '/fetch/%7B%22action%22%3A%22deleteData%22%7D' }, () => utils.openPopupWindowInNewWindow],
  ['OPEN_BROWSER_PAGE', { url: 'https://example.com/' }, () => utils.openBrowserPage],
  ['RESET_EXTENSION', {}, () => resetStorage],
  ['AUTOFILL_WITH_PERMISSION', { tabId: 7, storageKey: 'key', domains: ['example.com'] }, () => utils.handleAutofillWithPermission],
  ['AUTOFILL_CARD_WITH_PERMISSION', { tabId: 7, storageKey: 'key', domains: ['example.com'] }, () => utils.handleAutofillCardWithPermission]
];

/**
* Sends a request to the background message handler.
* @param {string} action - The REQUEST_ACTIONS key.
* @param {Object} payload - The remaining request fields.
* @param {Object} sender - The message sender.
* @return {Promise<Object>} The response.
*/
const send = (action, payload, sender) => new Promise(resolve => {
  onMessage({ action: REQUEST_ACTIONS[action], target: REQUEST_TARGETS.BACKGROUND, ...payload }, sender, resolve, { state: true }, [], {}, {});
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('onMessage — popup-only actions', () => {
  it.each(POPUP_ONLY_REQUESTS)('%s is refused for a content script', async (action, payload, getHandler) => {
    const response = await send(action, payload, CONTENT_SCRIPT);

    expect(response).toEqual({ status: 'error', message: 'Sender not allowed' });
    expect(getHandler()).not.toHaveBeenCalled();
  });

  it.each(POPUP_ONLY_REQUESTS)('%s is handled for the popup', async (action, payload, getHandler) => {
    const response = await send(action, payload, POPUP);

    expect(response).toEqual({ status: 'ok' });
    expect(getHandler()).toHaveBeenCalledTimes(1);
  });

  it('CLEAR_SAVE_PROMPT_STATE is refused for a content script', async () => {
    expect(await send('CLEAR_SAVE_PROMPT_STATE', { tabId: 7 }, CONTENT_SCRIPT)).toEqual({ status: 'error', message: 'Sender not allowed' });
  });
});

describe('onMessage — content script actions', () => {
  it('still serves the local key to a content script', async () => {
    const response = await send('GET_LOCAL_KEY', {}, CONTENT_SCRIPT);

    expect(response.status).toBe('ok');
    expect(response.data).toBe('KEY');
  });

  it('still takes the save prompt result from a content script', async () => {
    await send('SAVE_PROMPT_RESULT', { tabId: 7, storageKey: 'key' }, CONTENT_SCRIPT);

    expect(utils.processSavePromptResult).toHaveBeenCalled();
  });
});
