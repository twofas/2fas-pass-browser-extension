// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The context menu shows an entry only on pages its patterns match. The patterns must cover everything the URI
// matchers accept: the page with and without a trailing slash, the host with and without www. Safari additionally
// rejects a pattern that carries a port (contextMenus.create() then throws for the whole item) and matches the path
// without the query.

import { describe, it, expect, vi, afterEach } from 'vitest';
import URIMatcher from './index.js';

/**
* Generates the patterns of a URI.
* @param {string} text - The URI text.
* @param {number} matcher - The matcher type.
* @return {string[]} The patterns.
*/
const patterns = (text, matcher) => URIMatcher.generateDocumentUrlPatterns({ text, matcher });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('generateDocumentUrlPatterns — pages with and without a trailing slash', () => {
  it('covers the exact page with and without the trailing slash', () => {
    const expected = ['https://domain.com/login', 'https://domain.com/login/'];

    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://domain.com/login', URIMatcher.M_EXACT_TYPE)).toEqual(expected);
    expect(patterns('https://domain.com/login/', URIMatcher.M_EXACT_TYPE)).toEqual(expected);
  });

  it('keeps one pattern per host for an exact page without a path', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://domain.com/', URIMatcher.M_EXACT_TYPE)).toEqual(['https://domain.com/']);
  });

  it('keeps the query of an exact page in both variants', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://domain.com/login?step=1', URIMatcher.M_EXACT_TYPE))
      .toEqual(['https://domain.com/login?step=1', 'https://domain.com/login/?step=1']);
  });

  it('covers everything a starts-with URI matches, the page itself included', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://domain.com/app', URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/app*', 'https://www.domain.com/app*']);
    expect(patterns('https://domain.com/app/', URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/app*', 'https://www.domain.com/app*']);
    expect(patterns('https://domain.com/app?tab=1', URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/app?tab=1*', 'https://www.domain.com/app?tab=1*']);
  });

  it('covers an exact page on an IP address with and without the trailing slash', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('10.10.10.10:8080/admin', URIMatcher.M_EXACT_TYPE)).toEqual(['http://10.10.10.10:8080/admin', 'http://10.10.10.10:8080/admin/']);
  });

  it('drops the query in Safari, which matches the path only', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(patterns('https://domain.com/login?step=1', URIMatcher.M_EXACT_TYPE)).toEqual(['https://domain.com/login', 'https://domain.com/login/']);
    expect(patterns('https://domain.com/app?tab=1', URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/app*', 'https://www.domain.com/app*']);
  });
});

describe('generateDocumentUrlPatterns — hosts with and without www', () => {
  it('covers both hosts whether the URI carries www or not', () => {
    vi.stubEnv('BROWSER', 'chrome');

    for (const text of ['https://domain.com/login', 'https://www.domain.com/login']) {
      expect(patterns(text, URIMatcher.M_HOST_TYPE)).toEqual(['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
      expect(patterns(text, URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/login*', 'https://www.domain.com/login*']);
    }
  });

  it('keeps the host of an exact URI as the user entered it, like the exact matcher', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://www.domain.com/login', URIMatcher.M_EXACT_TYPE)).toEqual(['https://www.domain.com/login', 'https://www.domain.com/login/']);
    expect(patterns('https://domain.com/login', URIMatcher.M_EXACT_TYPE)).toEqual(['https://domain.com/login', 'https://domain.com/login/']);
    expect(URIMatcher.exactMatch('https://www.domain.com/login', 'https://domain.com/login')).toBe(false);
    expect(URIMatcher.exactMatch('https://www.domain.com/login', 'https://www.domain.com/login/')).toBe(true);
  });

  it('covers www in front of a subdomain host, which the host matcher ignores too', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('sd.domain.com', URIMatcher.M_HOST_TYPE)).toEqual(['*://sd.domain.com/', '*://sd.domain.com/*', '*://www.sd.domain.com/', '*://www.sd.domain.com/*']);
  });

  it('adds no www host for an IP address or localhost', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('10.10.10.10', URIMatcher.M_HOST_TYPE)).toEqual(['http://10.10.10.10/', 'http://10.10.10.10/*']);
    expect(patterns('10.10.10.10/admin', URIMatcher.M_EXACT_TYPE)).toEqual(['http://10.10.10.10/admin', 'http://10.10.10.10/admin/']);
    expect(patterns('http://localhost/app', URIMatcher.M_START_WITH_TYPE)).toEqual(['http://localhost/app*']);
    expect(patterns('http://localhost', URIMatcher.M_HOST_TYPE)).toEqual(['http://localhost/', 'http://localhost/*']);
  });
});

describe('generateDocumentUrlPatterns — ports', () => {
  it('keeps the port outside Safari', () => {
    vi.stubEnv('BROWSER', 'chrome');

    expect(patterns('https://domain.com:8123', URIMatcher.M_HOST_TYPE))
      .toEqual(['*://domain.com:8123/', '*://domain.com:8123/*', '*://www.domain.com:8123/', '*://www.domain.com:8123/*']);
  });

  it('drops the port of a host pattern in Safari', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(patterns('https://domain.com:8123', URIMatcher.M_HOST_TYPE)).toEqual(['*://domain.com/', '*://domain.com/*', '*://www.domain.com/', '*://www.domain.com/*']);
  });

  it('drops the port of an IP address pattern in Safari and keeps it http only', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(patterns('127.0.0.1:8123', URIMatcher.M_HOST_TYPE)).toEqual(['http://127.0.0.1/', 'http://127.0.0.1/*']);
  });

  it('drops the port of starts-with and exact patterns in Safari', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(patterns('https://domain.com:8123/app', URIMatcher.M_START_WITH_TYPE)).toEqual(['https://domain.com/app*', 'https://www.domain.com/app*']);
    expect(patterns('https://domain.com:8123/app', URIMatcher.M_EXACT_TYPE)).toEqual(['https://domain.com/app', 'https://domain.com/app/']);
  });

  it('leaves a pattern without a port unchanged in Safari', () => {
    vi.stubEnv('BROWSER', 'safari');

    expect(patterns('https://mail.domain.com', URIMatcher.M_DOMAIN_TYPE)).toEqual(['*://domain.com/', '*://domain.com/*', '*://*.domain.com/', '*://*.domain.com/*']);
  });
});
