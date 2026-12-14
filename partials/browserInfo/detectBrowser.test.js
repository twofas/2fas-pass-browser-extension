// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, afterEach, vi } from 'vitest';
import detectBrowser from './detectBrowser.js';

const USER_AGENTS = {
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15',
  chrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.3537.57',
  firefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:144.0) Gecko/20100101 Firefox/144.0',
  opera: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 OPR/123.0.0.0'
};

describe('detectBrowser', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['safari', 'Safari', '26.2'],
    ['chrome', 'Chrome', '141.0.0.0'],
    ['edge', 'Edge', '141.0.3537.57'],
    ['firefox', 'Firefox', '144.0'],
    ['opera', 'Opera', '123.0.0.0']
  ])('detects %s from the user agent', (key, browserName, browserVersion) => {
    expect(detectBrowser(USER_AGENTS[key])).toEqual({ browserName, browserVersion });
  });

  it('reads the user agent of the current context by default', () => {
    vi.stubGlobal('navigator', { userAgent: USER_AGENTS.safari });

    expect(detectBrowser()).toEqual({ browserName: 'Safari', browserVersion: '26.2' });
  });

  it('detects Brave from the user agent data', () => {
    vi.stubGlobal('navigator', { userAgent: USER_AGENTS.chrome, userAgentData: { brands: [{ brand: 'Brave', version: '141' }] } });

    expect(detectBrowser()).toEqual({ browserName: 'Brave', browserVersion: '141.0.0.0' });
  });

  it('returns unknown for an unrecognized user agent', () => {
    expect(detectBrowser('SomethingElse/1.0')).toEqual({ browserName: 'unknown', browserVersion: '0.0.0.0' });
    expect(detectBrowser('')).toEqual({ browserName: 'unknown', browserVersion: '0.0.0.0' });
  });
});
