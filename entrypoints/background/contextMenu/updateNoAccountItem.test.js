// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The "no accounts" item is one flag for the whole menu. Safari does not reveal tab.url of a site the user has not
// allowed, and the flag used to keep the value computed for the previous tab.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn(async () => []) }));

import URIMatcher from '@/partials/URIMatcher';
import updateNoAccountItem, { hideNoAccountItem } from './updateNoAccountItem.js';

const NO_ACCOUNTS_ID = '2fas-pass-no-accounts';

/**
* Builds a login-like item for example.com.
* @return {Object} The item.
*/
const exampleLogin = () => ({
  id: 'example-login',
  content: { uris: [{ text: 'https://example.com', matcher: URIMatcher.M_DOMAIN_TYPE }] }
});

/**
* Makes browser.tabs.get answer with the given tab.
* @param {Object} tab - The tab properties.
* @return {void}
*/
const mockTab = tab => {
  vi.spyOn(browser.tabs, 'get').mockResolvedValue({ id: 7, active: true, ...tab });
};

beforeEach(() => {
  vi.clearAllMocks();
  browser.contextMenus.update = vi.fn(async () => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('updateNoAccountItem', () => {
  it('hides the item when the tab url is not known', async () => {
    mockTab({ url: undefined });

    const result = await updateNoAccountItem(7, [exampleLogin()]);

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: false });
    expect(result).toBe(false);
  });

  it('hides the item when the tab cannot be read', async () => {
    vi.spyOn(browser.tabs, 'get').mockRejectedValue(new Error('No tab'));

    await updateNoAccountItem(7, [exampleLogin()]);

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: false });
  });

  it('hides the item on a page that cannot be matched', async () => {
    mockTab({ url: 'about:blank' });

    await updateNoAccountItem(7, [exampleLogin()]);

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: false });
  });

  it('hides the item when a login matches the page', async () => {
    mockTab({ url: 'https://example.com/login' });

    const result = await updateNoAccountItem(7, [exampleLogin()]);

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: false });
    expect(result).toBe(true);
  });

  it('shows the item when no login matches the page', async () => {
    mockTab({ url: 'https://other.org/' });

    await updateNoAccountItem(7, [exampleLogin()]);

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: true });
  });
});

describe('updateNoAccountItem — count handed over by the caller', () => {
  it('uses the count worked out for the same page instead of matching the vault again', async () => {
    mockTab({ url: 'https://other.org/' });
    const match = vi.spyOn(URIMatcher, 'getMatchedAccounts');

    await updateNoAccountItem(7, [exampleLogin()], { url: 'https://other.org/', count: 0 });
    expect(browser.contextMenus.update).toHaveBeenLastCalledWith(NO_ACCOUNTS_ID, { visible: true });

    await updateNoAccountItem(7, [exampleLogin()], { url: 'https://other.org/', count: 3 });
    expect(browser.contextMenus.update).toHaveBeenLastCalledWith(NO_ACCOUNTS_ID, { visible: false });

    expect(match).not.toHaveBeenCalled();
  });

  it('matches the vault itself when the tab shows another page than the count was worked out for', async () => {
    mockTab({ url: 'https://example.com/login' });
    const match = vi.spyOn(URIMatcher, 'getMatchedAccounts');

    await updateNoAccountItem(7, [exampleLogin()], { url: 'https://other.org/', count: 0 });

    expect(match).toHaveBeenCalledTimes(1);
    expect(browser.contextMenus.update).toHaveBeenLastCalledWith(NO_ACCOUNTS_ID, { visible: false });
  });

  it('matches the vault itself when the count is not known', async () => {
    mockTab({ url: 'https://other.org/' });
    const match = vi.spyOn(URIMatcher, 'getMatchedAccounts');

    await updateNoAccountItem(7, [exampleLogin()], { url: 'https://other.org/', count: null });

    expect(match).toHaveBeenCalledTimes(1);
  });
});

describe('hideNoAccountItem', () => {
  it('hides the item', async () => {
    await hideNoAccountItem();

    expect(browser.contextMenus.update).toHaveBeenCalledWith(NO_ACCOUNTS_ID, { visible: false });
  });
});
