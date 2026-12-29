// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import detectContextName from './detectContextName';

describe('detectContextName', () => {
  it('names a service worker (no DOM) the background', () => {
    expect(detectContextName({ hasDom: false, protocol: 'chrome-extension:', pathname: '/background.js' })).toBe('background');
  });

  it.each([
    ['safari-web-extension:', '/_generated_background_page.html'],
    ['moz-extension:', '/_generated_background_page.html'],
    ['safari-web-extension:', '/background.html']
  ])('names the background page of %s (%s) the background', (protocol, pathname) => {
    expect(detectContextName({ hasDom: true, protocol, pathname })).toBe('background');
  });

  it.each([
    ['/popup.html', 'popup'],
    ['/install.html', 'install'],
    ['/devpanel.html', 'devpanel'],
    ['/safari-download.html', 'extension-page']
  ])('names the extension page %s %s', (pathname, expected) => {
    expect(detectContextName({ hasDom: true, protocol: 'safari-web-extension:', pathname })).toBe(expected);
  });

  it('names a web page the content script context, whatever its path', () => {
    expect(detectContextName({ hasDom: true, protocol: 'https:', pathname: '/background/popup.html' })).toBe('content');
  });
});
