// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The toolbar badge counts the logins matching the page. It must follow the vault in every window without a page
// reload, also when the vault becomes empty.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));

import URIMatcher from '@/partials/URIMatcher';
import badgeState from './badgeState.js';
import updateBadge from './updateBadge.js';

const TABS = [
  { id: 1, windowId: 1, active: true, url: 'https://example.com/login' },
  { id: 2, windowId: 1, active: false, url: 'https://example.com/other' },
  { id: 3, windowId: 2, active: true, url: 'https://other.org/' },
  { id: 4, windowId: 3, active: true, url: undefined }
];

/**
* Builds a login-like item for a site.
* @param {string} id - The item id.
* @param {string} text - The URI of the item.
* @return {Object} The item.
*/
const login = (id, text) => ({ id, content: { uris: [{ text, matcher: URIMatcher.M_DOMAIN_TYPE }] } });

/**
* Returns the badge text set for a tab, or undefined when none was set.
* @param {number} tabId - The tab id.
* @return {string|undefined} The text of the last call for the tab.
*/
const textOf = tabId => browser.action.setBadgeText.mock.calls.map(([details]) => details).filter(details => details.tabId === tabId).at(-1)?.text;

beforeEach(() => {
  vi.clearAllMocks();
  badgeState.connecting = false;

  browser.action.setIcon = vi.fn(async () => {});
  browser.action.setBadgeText = vi.fn(async () => {});
  browser.action.setBadgeTextColor = vi.fn(async () => {});
  browser.action.setBadgeBackgroundColor = vi.fn(async () => {});

  vi.spyOn(browser.tabs, 'query').mockImplementation(async query => TABS.filter(tab => !query?.active || tab.active));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('updateBadge — unlocked', () => {
  it('sets the count on the active tab of every window', async () => {
    await updateBadge(true, [login('a', 'https://example.com'), login('b', 'https://example.com'), login('c', 'https://other.org')]);

    expect(textOf(1)).toBe('2');
    expect(textOf(3)).toBe('1');
  });

  it('clears the count of an active tab that does not reveal its url', async () => {
    await updateBadge(true, [login('a', 'https://example.com')]);

    expect(textOf(4)).toBe('');
  });

  it('clears the counts when the vault becomes empty', async () => {
    await updateBadge(true, []);

    expect(textOf(1)).toBe('');
    expect(textOf(3)).toBe('');
  });

  it('sets the unlocked icon on every tab', async () => {
    await updateBadge(true, []);

    const tabIds = browser.action.setIcon.mock.calls.map(([details]) => details.tabId);

    expect(tabIds).toEqual(expect.arrayContaining([undefined, 1, 2, 3, 4]));
  });
});

describe('updateBadge — locked', () => {
  it('clears the count on every tab', async () => {
    await updateBadge(false);

    expect([1, 2, 3, 4].map(textOf)).toEqual(['', '', '', '']);
  });
});
