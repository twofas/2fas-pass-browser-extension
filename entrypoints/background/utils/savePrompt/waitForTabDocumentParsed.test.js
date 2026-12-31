// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The save prompt can be shown as soon as the document of the tab is parsed. Waiting for the tab to complete delayed
// it by the slowest resource of the page (an image held back for 12 s delayed the prompt by 10 s).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import waitForTabDocumentParsed from './waitForTabDocumentParsed';

const tab = status => ({ id: 9, status, url: 'https://example.com/login' });

describe('waitForTabDocumentParsed', () => {
  let executeScript;

  beforeEach(() => {
    executeScript = vi.spyOn(browser.scripting, 'executeScript');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns a complete tab at once, without asking the page', async () => {
    vi.spyOn(browser.tabs, 'get').mockResolvedValue(tab('complete'));

    await expect(waitForTabDocumentParsed(9)).resolves.toEqual(tab('complete'));
    expect(executeScript).not.toHaveBeenCalled();
  });

  it('returns a loading tab whose document is parsed', async () => {
    vi.spyOn(browser.tabs, 'get').mockResolvedValue(tab('loading'));
    executeScript.mockResolvedValue([{ result: 'interactive' }]);

    await expect(waitForTabDocumentParsed(9)).resolves.toEqual(tab('loading'));
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 9 }, injectImmediately: true }));
  });

  it('waits while the document is still being parsed', async () => {
    vi.spyOn(browser.tabs, 'get').mockResolvedValue(tab('loading'));
    executeScript
      .mockResolvedValueOnce([{ result: 'loading' }])
      .mockResolvedValueOnce([{ result: 'loading' }])
      .mockResolvedValue([{ result: 'interactive' }]);

    await waitForTabDocumentParsed(9, { step: 1 });

    expect(executeScript).toHaveBeenCalledTimes(3);
  });

  it('falls back to the tab status when the page cannot be asked', async () => {
    vi.spyOn(browser.tabs, 'get')
      .mockResolvedValueOnce(tab('loading'))
      .mockResolvedValueOnce(tab('loading'))
      .mockResolvedValue(tab('complete'));
    executeScript.mockRejectedValue(new Error('Frame with ID 0 was removed.'));

    await expect(waitForTabDocumentParsed(9, { step: 1 })).resolves.toEqual(tab('complete'));
  });

  it('returns null when the tab was closed', async () => {
    vi.spyOn(browser.tabs, 'get').mockRejectedValue(new Error('No tab with id: 9'));

    await expect(waitForTabDocumentParsed(9)).resolves.toBeNull();
  });

  it('stops waiting after the maximum time', async () => {
    vi.spyOn(browser.tabs, 'get').mockResolvedValue(tab('loading'));
    executeScript.mockResolvedValue([{ result: 'loading' }]);

    await expect(waitForTabDocumentParsed(9, { step: 1, maxWait: 20 })).resolves.toEqual(tab('loading'));
  });
});
