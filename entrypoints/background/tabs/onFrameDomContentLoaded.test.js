// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// prompt.js reached the page only when the tab completed, i.e. after every resource had loaded. On a page kept in
// "loading" by a slow resource (an image, an ad, a tracker) the login form is usable long before that: a user who
// signed in meanwhile had nothing captured and got no save prompt (stackoverflow.com/users/login with one image
// held back). The document is ready for prompt.js as soon as its DOM is parsed.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./isTabIsPopupWindow', () => ({ default: vi.fn(async () => false) }));
vi.mock('@/partials/contentScript/checkPromptCS', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => true) }));

import onFrameDomContentLoaded from './onFrameDomContentLoaded.js';
import checkPromptCS from '@/partials/contentScript/checkPromptCS';
import isTabIsPopupWindow from './isTabIsPopupWindow';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';

const TAB_URL = 'https://stackoverflow.com/users/login';
const PAGE = { tabId: 42, frameId: 7, parentFrameId: 0, url: 'https://stackoverflow.com/auth/frame' };

const mockTab = tab => {
  vi.spyOn(browser.tabs, 'get').mockResolvedValue({ id: 42, active: true, status: 'loading', url: TAB_URL, ...tab });
};

describe('onFrameDomContentLoaded — prompt.js for same-site iframes before the page finished loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves the page itself to onTabDomContentLoaded', async () => {
    mockTab();

    await onFrameDomContentLoaded({ ...PAGE, frameId: 0, parentFrameId: -1, url: TAB_URL });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  // A login form in a same-site iframe (a sign-in modal) of a page that is still loading got prompt.js only when the
  // whole tab completed: onFrameNavigationCompleted leaves a loading tab to onTabUpdated.
  it('injects it when a same-site iframe is parsed, also while the tab is still loading', async () => {
    mockTab();
    await expect(onFrameDomContentLoaded({ ...PAGE, frameId: 7, parentFrameId: 0, url: 'https://stackoverflow.com/auth/frame' })).resolves.toBe(true);

    mockTab({ status: 'complete' });
    await onFrameDomContentLoaded({ ...PAGE, frameId: 8, parentFrameId: 0, url: 'https://auth.stackoverflow.com/frame' });

    expect(checkPromptCS).toHaveBeenCalledTimes(2);
  });

  it('ignores cross-site iframes (ads, captchas, SSO widgets)', async () => {
    mockTab();

    await onFrameDomContentLoaded({ ...PAGE, frameId: 7, parentFrameId: 0, url: 'https://accounts.google.com/gsi/button' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('ignores a page the browser prerenders in the background', async () => {
    mockTab();

    await onFrameDomContentLoaded({ ...PAGE, documentLifecycle: 'prerender' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('accepts a frame of the page the tab shows when the browser reports its lifecycle', async () => {
    mockTab();

    await onFrameDomContentLoaded({ ...PAGE, documentLifecycle: 'active' });

    expect(checkPromptCS).toHaveBeenCalledWith(42);
  });

  it('ignores documents that are not http(s) pages', async () => {
    mockTab();
    await onFrameDomContentLoaded({ ...PAGE, url: 'about:blank' });
    await onFrameDomContentLoaded({ ...PAGE, url: 'chrome-extension://abc/page.html' });

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('does nothing while the vault is locked', async () => {
    mockTab();
    getConfiguredBoolean.mockResolvedValueOnce(false);

    await onFrameDomContentLoaded(PAGE);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('leaves a background tab to onTabActivated', async () => {
    mockTab({ active: false });

    await onFrameDomContentLoaded(PAGE);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('skips the extension popup window and discarded tabs', async () => {
    mockTab();
    isTabIsPopupWindow.mockResolvedValueOnce(true);
    await onFrameDomContentLoaded(PAGE);

    mockTab({ discarded: true });
    await onFrameDomContentLoaded(PAGE);

    expect(checkPromptCS).not.toHaveBeenCalled();
  });

  it('does not throw for a closed tab, missing details or a failed injection', async () => {
    vi.spyOn(browser.tabs, 'get').mockRejectedValue(new Error('No tab with id: 42'));

    await expect(onFrameDomContentLoaded(PAGE)).resolves.toBe(false);
    await expect(onFrameDomContentLoaded(undefined)).resolves.toBe(false);
    await expect(onFrameDomContentLoaded({ ...PAGE, tabId: -1 })).resolves.toBe(false);

    mockTab();
    checkPromptCS.mockRejectedValueOnce(new Error('Frame was removed'));

    await expect(onFrameDomContentLoaded(PAGE)).resolves.toBe(false);
  });
});
