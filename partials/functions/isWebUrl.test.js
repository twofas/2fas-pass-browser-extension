// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import isWebUrl from './isWebUrl';

describe('isWebUrl', () => {
  it.each(['https://example.com', 'http://example.com/path?a=1#b', 'HTTPS://EXAMPLE.COM', 'https://192.168.0.1:8443/'])('accepts %s', value => {
    expect(isWebUrl(value)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<b>1</b>',
    'file:///etc/passwd',
    'chrome://settings',
    'chrome-extension://abc/popup.html',
    'moz-extension://abc/popup.html',
    'safari-web-extension://abc/popup.html',
    'about:blank',
    'about://blank',
    'blob:https://example.com/1',
    'view-source:https://example.com',
    'ftp://example.com',
    'example.com',
    '/popup.html',
    '#/settings',
    '',
    null,
    undefined,
    42
  ])('rejects %s', value => {
    expect(isWebUrl(value)).toBe(false);
  });
});
