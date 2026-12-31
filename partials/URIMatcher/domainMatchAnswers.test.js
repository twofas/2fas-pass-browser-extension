// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The Domain matcher decides which logins are offered on a page, so a wrong answer fills a password on the wrong site
// or hides the right login. EXPECTED holds, for every pair of a saved address and a page address below, the answer
// the matcher gave before it was made faster (the page address prepared once per call, saved addresses that cannot
// share its domain not parsed): 1 match, 0 no match, x an error. ACCOUNTS holds what getMatchedAccounts returned for
// each page address with one login per saved address.

import { describe, it, expect } from 'vitest';
import URIMatcher from './index';

const SERVICES = [
  'https://example.com', 'https://www.example.com/login', 'https://login.example.com', 'https://a.b.c.example.com/x?y=1', 'example.com', 'www.example.com',
  'https://notexample.com', 'https://example.com.evil.com', 'https://evil-example.com', 'https://example.org', 'https://example.co.uk', 'https://www.example.co.uk',
  'https://mybank.com.pl', 'https://login.mybank.com.pl', 'https://mybank.com.ru', 'https://mybank.pl', 'https://com.pl', 'https://co.uk',
  'https://example.com.', 'https://www.example.com./path', 'https://EXAMPLE.com', 'https://Login.Example.COM/Path', 'https://example.com:8443', 'http://example.com',
  'https://zażółć.pl', 'https://xn--za-fsa5jmu8d.pl', 'https://sklep.zażółć.pl', 'https://bücher.example', 'https://münchen.de', 'https://www.xn--mnchen-3ya.de',
  'https://192.168.1.10', 'https://192.168.1.10:8080/admin', 'http://192.168.1.11', '192.168.1.10', 'https://10.0.0.1', 'https://[::1]/',
  'http://localhost', 'http://localhost:3000', 'https://intranet', 'https://router.local', 'https://my_host.example.com', 'https://foo.invalidtld',
  'https://user.github.io', 'https://other.github.io', 'https://github.io', 'https://foo.blogspot.com', 'https://bar.blogspot.com', 'https://s3.amazonaws.com',
  'chrome://settings', 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/popup.html', 'about:blank', 'file:///Users/x/a.html', 'https://-bad-.com', 'https://a..b.com',
  'https://example.com/', 'https://sub.example.com.pl', 'https://example.pl', 'https://www.gov.uk', 'https://service.gov.uk', 'https://city.kawasaki.jp'
];

const BROWSERS = [
  'https://example.com', 'https://www.example.com/account?utm_source=x', 'https://login.example.com/', 'https://deep.sub.example.com:8443/a#b', 'https://example.com.',
  'https://notexample.com', 'https://example.com.evil.com/login', 'https://example.org', 'https://example.co.uk', 'https://shop.example.co.uk',
  'https://mybank.com.pl', 'https://login.mybank.com.pl', 'https://mybank.com.ru', 'https://com.pl', 'https://co.uk',
  'https://zażółć.pl', 'https://xn--za-fsa5jmu8d.pl/konto', 'https://www.münchen.de', 'https://192.168.1.10', 'https://192.168.1.10:8080',
  'http://192.168.1.11/x', 'https://10.0.0.1', 'http://localhost', 'http://localhost:3000/app', 'https://intranet/',
  'https://router.local', 'https://user.github.io', 'https://github.io', 'https://foo.blogspot.com', 'https://s3.amazonaws.com',
  'chrome://settings', 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/popup.html', 'https://EXAMPLE.COM/PATH', 'https://my_host.example.com', 'https://foo.invalidtld',
  'https://sub.example.com.pl', 'https://www.gov.uk', 'https://service.gov.uk', 'https://city.kawasaki.jp', 'https://a.city.kawasaki.jp'
];

const EXPECTED = [
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '0000010000000000000000000000000000000000',
  '0000001000000000000000000000000000000000',
  '0000000000000000000000000000000000000000',
  '0000000100000000000000000000000000000000',
  '0000000011000000000000000000000000000000',
  '0000000011000000000000000000000000000000',
  '0000000000110000000000000000000000000000',
  '0000000000110000000000000000000000000000',
  '0000000000001000000000000000000000000000',
  '0000000000000000000000000000000000000000',
  '0000000000000100000000000000000000000000',
  '0000000000000010000000000000000000000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '1111100000000000000000000000000010000000',
  '0000000000000001000000000000000000000000',
  '0000000000000000100000000000000000000000',
  '0000000000000001000000000000000000000000',
  '0000000000000000000000000000000000000000',
  '0000000000000000010000000000000000000000',
  '0000000000000000010000000000000000000000',
  '0000000000000000001100000000000000000000',
  '0000000000000000001100000000000000000000',
  '0000000000000000000010000000000000000000',
  '0000000000000000001100000000000000000000',
  '0000000000000000000001000000000000000000',
  '0000000000000000000000000000000000000000',
  '0000000000000000000000110000000000000000',
  '0000000000000000000000110000000000000000',
  '0000000000000000000000001000000000000000',
  '0000000000000000000000000100000000000000',
  '0000000000000000000000000000000001000000',
  '0000000000000000000000000000000000100000',
  '0000000000000000000000000010000000000000',
  '0000000000000000000000000000000000000000',
  '0000000000000000000000000001000000000000',
  '0000000000000000000000000000100000000000',
  '0000000000000000000000000000000000000000',
  '0000000000000000000000000000010000000000',
  '0000000000000000000000000000001100000000',
  '0000000000000000000000000000001100000000',
  '0000000000000000000000000000001100000000',
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  '0000000000000000000000000000000000000000',
  '0000000000000000000000000000000000000000',
  '1111100000000000000000000000000010000000',
  '0000000000000000000000000000000000010000',
  '0000000000000000000000000000000000000000',
  '0000000000000000000000000000000000001000',
  '0000000000000000000000000000000000000100',
  '0000000000000000000000000000000000000011'
];

const ACCOUNTS = [
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [6],
  [7],
  [9],
  [10, 11],
  [10, 11],
  [12, 13],
  [12, 13],
  [14],
  [16],
  [17],
  [24, 26],
  [25],
  [28, 29],
  [30, 31, 33],
  [30, 31, 33],
  [32],
  [34],
  [36, 37],
  [36, 37],
  [38],
  [39],
  [42],
  [44],
  [45],
  [47],
  [48, 49, 50],
  [48, 49, 50],
  [0, 1, 2, 3, 4, 5, 18, 19, 20, 21, 22, 23, 54],
  [40],
  [41],
  [55],
  [57],
  [58],
  [59],
  [59]
];

/**
* Asks the Domain matcher about a pair of addresses.
* @param {string} service - The saved address.
* @param {string} browser - The page address.
* @return {number|string} 1 for a match, 0 for none, 'x' when the matcher throws.
*/
const ask = (service, browser) => {
  try {
    return URIMatcher.baseDomainMatch(service, browser, true) ? 1 : 0;
  } catch {
    return 'x';
  }
};

describe('URIMatcher — Domain matcher answers', () => {
  it('answers every pair of addresses as before', () => {
    const rows = SERVICES.map(service => BROWSERS.map(browser => ask(service, browser)).join(''));

    expect(rows).toEqual(EXPECTED);
  }, 20000);

  it('answers the same when pairs are asked in another order (nothing carried over between calls)', () => {
    const picked = [...SERVICES.keys()].filter(index => index % 4 === 0).reverse();
    const rows = new Map(picked.map(index => [index, []]));

    [...BROWSERS.keys()].reverse().forEach(b => {
      picked.forEach(s => {
        rows.get(s)[b] = ask(SERVICES[s], BROWSERS[b]);
      });
    });

    picked.forEach(index => {
      expect(rows.get(index).join('')).toBe(EXPECTED[index]);
    });
  }, 20000);

  it('returns the same logins for every page address as before', () => {
    const accounts = BROWSERS.map(browser => {
      const items = SERVICES.map((text, i) => ({ id: `s${i}`, content: { uris: [{ text, matcher: URIMatcher.M_DOMAIN_TYPE }] } }));

      try {
        return URIMatcher.getMatchedAccounts(items, browser).map(item => Number(item.id.slice(1)));
      } catch {
        return 'x';
      }
    });

    expect(accounts).toEqual(ACCOUNTS);
  });
});
