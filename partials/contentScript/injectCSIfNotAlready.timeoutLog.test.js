// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Safari, 1.8.18: executeScript resolved, yet no frame of the tab ever answered CONTENT_SCRIPT_CHECK.
// The log held only the frame count and the attempts, so the cause could not be told.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn() }));

vi.mock('@/utils/logger', () => {
  const logger = { info: vi.fn(), debug: vi.fn(), warn: (...args) => h.warn(...args), error: (...args) => h.error(...args) };

  return { logger, default: logger };
});

import injectCSIfNotAlready from './injectCSIfNotAlready.js';

const top = { frameId: 0, parentFrameId: -1, url: 'https://example.com/login' };

describe('injectCSIfNotAlready — verification timeout log', () => {
  let originalWebNavigation;
  let originalScripting;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    originalWebNavigation = browser.webNavigation;
    originalScripting = browser.scripting;
    browser.webNavigation = { getAllFrames: vi.fn(async () => [top]) };
  });

  afterEach(() => {
    browser.webNavigation = originalWebNavigation;
    browser.scripting = originalScripting;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /**
  * Runs the injection to its end while the fake clock advances.
  * @param {number} tabId - The tab ID.
  * @return {Promise<boolean>} The injection result.
  */
  const run = async tabId => {
    const result = injectCSIfNotAlready(tabId, REQUEST_TARGETS.CONTENT);

    await vi.runAllTimersAsync();

    return result;
  };

  it('logs what the tab and the injection looked like when no frame answered', async () => {
    browser.scripting = { executeScript: vi.fn(async () => []) };
    vi.spyOn(browser.tabs, 'sendMessage').mockRejectedValue(new Error('no receiver'));
    vi.spyOn(browser.tabs, 'get').mockResolvedValue({ id: 2001, status: 'complete', url: 'https://example.com/login?secret=1' });

    await expect(run(2001)).resolves.toBe(false);

    expect(h.error).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - injection verification timed out', {
      tabID: 2001,
      type: REQUEST_TARGETS.CONTENT,
      expectedFrameCount: 1,
      attempts: 30,
      okCount: 0,
      injectionResultCount: 0,
      tabStatus: 'complete',
      tabProtocol: 'https:'
    });
  });

  it('logs the number of frames executeScript reported and the frames that answered', async () => {
    const sub = { frameId: 4, parentFrameId: 0, url: 'https://example.com/frame' };

    browser.webNavigation = { getAllFrames: vi.fn(async () => [top, sub]) };
    browser.scripting = { executeScript: vi.fn(async () => [{ frameId: 4, result: null }]) };
    vi.spyOn(browser.tabs, 'sendMessage').mockImplementation(async (id, message, { frameId }) => {
      if (frameId === 0) {
        throw new Error('no receiver');
      }

      return { status: 'ok' };
    });
    vi.spyOn(browser.tabs, 'get').mockRejectedValue(new Error('no tab'));

    await expect(run(2002)).resolves.toBe(false);

    expect(h.error).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - injection verification timed out', {
      tabID: 2002,
      type: REQUEST_TARGETS.CONTENT,
      expectedFrameCount: 2,
      attempts: 30,
      okCount: 1,
      injectionResultCount: 1,
      tabStatus: null,
      tabProtocol: null
    });
  });

  it('logs the protocol of a tab that has no frame to inject into', async () => {
    browser.webNavigation = { getAllFrames: vi.fn(async () => [{ frameId: 0, parentFrameId: -1, url: 'about:blank' }]) };
    browser.scripting = { executeScript: vi.fn(async () => []) };
    vi.spyOn(browser.tabs, 'get').mockResolvedValue({ id: 2003, status: 'complete', url: 'about:blank' });

    await expect(run(2003)).resolves.toBe(false);

    expect(h.warn).toHaveBeenCalledWith(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - no injectable frames', {
      tabID: 2003,
      type: REQUEST_TARGETS.CONTENT,
      frameCount: 1,
      tabStatus: 'complete',
      tabProtocol: 'about:'
    });
  });
});
