// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import isLoginForPage from './isLoginForPage';

const login = (text, matcher) => ({ contentType: 'login', content: { uris: [{ text, matcher }] } });
const EXACT = login('https://a.com/login', 3);

describe('isLoginForPage', () => {
  it('accepts the page of the login, also opened with tracking parameters', () => {
    expect(isLoginForPage(EXACT, { pageUrl: 'https://a.com/login' }, { url: 'https://a.com/login' })).toBe(true);
    expect(isLoginForPage(EXACT, { pageUrl: 'https://a.com/login?utm_source=x' }, { url: 'https://a.com/login?utm_source=x' })).toBe(true);
  });

  it('rejects a page an Exact login does not match although a URL pattern of its menu entry does', () => {
    const url = 'https://a.com/login?utm_source=x&tab=1';

    expect(isLoginForPage(EXACT, { pageUrl: url }, { url })).toBe(false);
  });

  it('accepts a login that matches the frame the menu was opened in, whatever the page around it', () => {
    expect(isLoginForPage(login('https://sso-provider.com', 0), { frameUrl: 'https://login.sso-provider.com/form', pageUrl: 'https://shop.net/' }, { url: 'https://shop.net/' })).toBe(true);
  });

  it('rejects another port for a Host login (Safari shows the entry for every port)', () => {
    expect(isLoginForPage(login('http://10.0.0.1:8080', 1), { pageUrl: 'http://10.0.0.1:9090/' }, { url: 'http://10.0.0.1:9090/' })).toBe(false);
  });

  it('accepts the login when the browser gave no address to check', () => {
    expect(isLoginForPage(EXACT, {}, { id: 7 })).toBe(true);
    expect(isLoginForPage(EXACT, undefined, undefined)).toBe(true);
  });
});
