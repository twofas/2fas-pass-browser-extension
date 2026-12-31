// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Splitting a host name into its domain and public suffix is the costliest step of the Domain matcher.
// getMatchedAccounts did it twice for every login: for the saved address and again for the page address, which is the
// same for all of them. Nothing is kept between calls: the page address is prepared inside the call.

import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];

vi.mock('parse-domain', async importOriginal => {
  const real = await importOriginal();

  return {
    ...real,
    parseDomain: (...args) => {
      calls.push(args[0]);

      return real.parseDomain(...args);
    }
  };
});

import URIMatcher from './index';

const PAGE = 'https://login.mybank.com.pl/session?utm_source=mail';

/**
* Creates logins of unrelated sites, each with its own Domain matcher address.
* @param {number} count - The number of logins.
* @return {Object[]} The logins.
*/
const unrelated = count => Array.from({ length: count }, (_, i) => ({ id: `u${i}`, content: { uris: [{ text: `https://www.shop${i}.example.net/login`, matcher: URIMatcher.M_DOMAIN_TYPE }] } }));

const login = (id, text) => ({ id, content: { uris: [{ text, matcher: URIMatcher.M_DOMAIN_TYPE }] } });

describe('URIMatcher.getMatchedAccounts — work per call', () => {
  beforeEach(() => {
    URIMatcher.NORMALIZE_URL_CACHE.clear();
    calls.length = 0;
  });

  it('splits the page host once and only the saved hosts that can share its domain', () => {
    const items = [...unrelated(200), login('bank', 'https://mybank.com.pl'), login('bank-www', 'https://www.mybank.com.pl/start'), login('look-alike', 'https://notmybank.com.pl')];

    const matched = URIMatcher.getMatchedAccounts(items, PAGE);

    expect(matched.map(item => item.id)).toEqual(['bank', 'bank-www']);
    expect(calls.filter(host => host === 'login.mybank.com.pl')).toHaveLength(1);
    expect(calls.filter(host => host.includes('example.net'))).toHaveLength(0);
    expect(calls.length).toBeLessThanOrEqual(4);
  });

  it('keeps nothing of the page or the logins for the next call', () => {
    const before = Object.getOwnPropertyNames(URIMatcher).sort();

    URIMatcher.getMatchedAccounts([login('bank', 'https://mybank.com.pl')], PAGE);
    calls.length = 0;
    URIMatcher.getMatchedAccounts([login('bank', 'https://mybank.com.pl')], PAGE);

    expect(calls.filter(host => host === 'login.mybank.com.pl')).toHaveLength(1);
    expect(Object.getOwnPropertyNames(URIMatcher).sort()).toEqual(before);
  });
});
