// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import URIMatcher from '@/partials/URIMatcher';
import setBadgeText from './setBadgeText';

const login = (id, text) => ({ id, content: { uris: [{ text, matcher: URIMatcher.M_DOMAIN_TYPE }] } });
const ITEMS = [login('a', 'https://example.com'), login('b', 'https://shop.example.com'), login('c', 'https://other.org')];

describe('setBadgeText', () => {
  let match;

  beforeEach(() => {
    browser.action.setBadgeText = vi.fn(async () => {});
    browser.action.setBadgeTextColor = vi.fn(async () => {});
    browser.action.setBadgeBackgroundColor = vi.fn(async () => {});
    match = vi.spyOn(URIMatcher, 'getMatchedAccounts');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the number of logins matching the page', async () => {
    await setBadgeText(true, ITEMS, 'https://example.com/login', 5);

    expect(browser.action.setBadgeText).toHaveBeenCalledWith({ text: '2', tabId: 5 });
  });

  it('uses the count the caller already has instead of matching the vault again', async () => {
    await setBadgeText(true, ITEMS, 'https://example.com/login', 5, 2);

    expect(match).not.toHaveBeenCalled();
    expect(browser.action.setBadgeText).toHaveBeenCalledWith({ text: '2', tabId: 5 });
  });

  it('clears the badge for a count of zero and caps it at 9+', async () => {
    await setBadgeText(true, ITEMS, 'https://example.com/login', 5, 0);
    expect(browser.action.setBadgeText).toHaveBeenLastCalledWith({ text: '', tabId: 5 });

    await setBadgeText(true, ITEMS, 'https://example.com/login', 5, 12);
    expect(browser.action.setBadgeText).toHaveBeenLastCalledWith({ text: '9+', tabId: 5 });
  });

  it('matches the vault itself when the caller has no count', async () => {
    await setBadgeText(true, ITEMS, 'https://example.com/login', 5, null);

    expect(match).toHaveBeenCalledTimes(1);
    expect(browser.action.setBadgeText).toHaveBeenCalledWith({ text: '2', tabId: 5 });
  });
});
