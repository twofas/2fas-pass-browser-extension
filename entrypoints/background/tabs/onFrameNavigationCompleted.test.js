// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// prompt.js reaches the frames of a page only when the tab completes or is activated. A same-site iframe that loads
// its document later (bhphotovideo.com/find/Login.jsp shows its login form in #auth-iframe) never got it, so the
// typed credentials were not captured and no save prompt appeared after a successful login.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./isTabIsPopupWindow', () => ({ default: vi.fn(async () => false) }));
vi.mock('@/partials/contentScript/checkPromptCS', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => true) }));

import onFrameNavigationCompleted from './onFrameNavigationCompleted.js';
import checkPromptCS from '@/partials/contentScript/checkPromptCS';
import isTabIsPopupWindow from './isTabIsPopupWindow';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';

const FRAME = { tabId: 42, frameId: 7, parentFrameId: 0, url: 'https://www.bhphotovideo.com/a/auth/login/message-default' };

const mockTab = tab => {
  vi.spyOn(browser.tabs, 'get').mockResolvedValue({ id: 42, active: true, status: 'complete', url: 'https://www.bhphotovideo.com/find/Login.jsp', ...tab });
};

describe('onFrameNavigationCompleted — prompt.js for same-site iframes loaded after the page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('injects the prompt content script when a same-site iframe of the active, loaded page completes', async () => {
    mockTab();

    await expect(onFrameNavigationCompleted(FRAME)).resolves.toBe(true);

    expect(checkPromptCS).toHaveBeenCalledWith(42);
  });

  it('accepts an iframe on another subdomain of the same site', async () => {
    mockTab();

    await onFrameNavigationCompleted({ ...FRAME, url: 'https://login.bhphotovideo.com/form' });

    expect(checkPromptCS).toHaveBeenCalledWith(42);
  });

  it('leaves the top frame to onTabUpdated', async () => {
    mockTab();

    await onFrameNavigationCompleted({ ...FRAME, frameId: 0, parentFrameId: -1, url: 'https://www.bhphotovideo.com/find/Login.jsp' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('ignores cross-site iframes (ads, captchas, SSO widgets)', async () => {
    mockTab();

    await onFrameNavigationCompleted({ ...FRAME, url: 'https://accounts.google.com/gsi/button' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('ignores frames that are not http(s) documents', async () => {
    mockTab();

    await onFrameNavigationCompleted({ ...FRAME, url: 'about:blank' });
    await onFrameNavigationCompleted({ ...FRAME, url: 'chrome-extension://abc/page.html' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('does nothing while the vault is locked', async () => {
    mockTab();
    getConfiguredBoolean.mockResolvedValueOnce(false);

    await onFrameNavigationCompleted(FRAME);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('leaves a background tab to onTabActivated and a loading tab to onTabUpdated', async () => {
    mockTab({ active: false });
    await onFrameNavigationCompleted(FRAME);

    mockTab({ status: 'loading' });
    await onFrameNavigationCompleted(FRAME);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('skips the extension popup window and discarded tabs', async () => {
    mockTab();
    isTabIsPopupWindow.mockResolvedValueOnce(true);
    await onFrameNavigationCompleted(FRAME);

    mockTab({ discarded: true });
    await onFrameNavigationCompleted(FRAME);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('does not throw for a closed tab or missing details', async () => {
    vi.spyOn(browser.tabs, 'get').mockRejectedValue(new Error('No tab with id: 42'));

    await expect(onFrameNavigationCompleted(FRAME)).resolves.toBe(false);
    await expect(onFrameNavigationCompleted(undefined)).resolves.toBe(false);
    await expect(onFrameNavigationCompleted({ ...FRAME, tabId: -1 })).resolves.toBe(false);
    expect(checkPromptCS).not.toHaveBeenCalled();
  });
});
