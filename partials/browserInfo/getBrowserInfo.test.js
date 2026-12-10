// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, afterEach, vi } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({
  getMessage: key => key,
  initI18n: vi.fn(),
  resetI18nCache: vi.fn(),
  getI18nState: () => ({ lang: 'en', messages: {}, isInitialized: true })
}));

import getBrowserInfo from './getBrowserInfo.js';

describe('getBrowserInfo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the browser name, version and a display name with the system and a random suffix', () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15',
      platform: 'MacIntel'
    });

    const info = getBrowserInfo();

    expect(info.browserName).toBe('Safari');
    expect(info.browserVersion).toBe('26.2');
    expect(info.name).toMatch(/^Safari background_get_browser_info_on .+ \([0-9a-f]{4}\)$/);
  });
});
