// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import isExtensionPageSender from './isExtensionPageSender';

const EXTENSION_URL = browser.runtime.getURL('/popup.html');

describe('isExtensionPageSender', () => {
  it('accepts the popup opened from the toolbar', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id, url: `${EXTENSION_URL}#/` })).toBe(true);
  });

  it('accepts the popup opened in a separate window (an extension page in a tab)', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id, url: `${EXTENSION_URL}#/fetch?newWindow`, tab: { id: 7 }, frameId: 0 })).toBe(true);
  });

  it('accepts an extension page whose URL the browser does not report', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id })).toBe(true);
  });

  it('rejects a content script', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id, url: 'https://example.com/login', tab: { id: 7 }, frameId: 0 })).toBe(false);
  });

  it('rejects a content script in a frame without its own URL', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id, url: 'about:blank', tab: { id: 7 }, frameId: 3 })).toBe(false);
    expect(isExtensionPageSender({ id: browser.runtime.id, tab: { id: 7 }, frameId: 3 })).toBe(false);
  });

  it('rejects a page whose URL only contains the extension URL', () => {
    expect(isExtensionPageSender({ id: browser.runtime.id, url: `https://example.com/?next=${EXTENSION_URL}`, tab: { id: 7 } })).toBe(false);
    expect(isExtensionPageSender({ id: browser.runtime.id, url: `${new URL(EXTENSION_URL).origin}.example.com/popup.html`, tab: { id: 7 } })).toBe(false);
  });

  it('rejects another extension and a missing sender', () => {
    expect(isExtensionPageSender({ id: 'another-extension', url: EXTENSION_URL })).toBe(false);
    expect(isExtensionPageSender(undefined)).toBe(false);
  });
});
