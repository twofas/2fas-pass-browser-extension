// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import getCustomIconUrl from './getCustomIconUrl';

const PROXY = 'https://custom-icon.2fas.com/?url=';

describe('getCustomIconUrl', () => {
  it('wraps an https image URL in the icon proxy', () => {
    expect(getCustomIconUrl('https://example.com/icon.png')).toBe(`${PROXY}${encodeURIComponent('https://example.com/icon.png')}`);
  });

  it('keeps the query of the image URL inside the url parameter', () => {
    const result = getCustomIconUrl('https://example.com/icon.png?size=64&v=2#top');
    const parsed = new URL(result);

    expect([...parsed.searchParams.keys()]).toEqual(['url']);
    expect(parsed.searchParams.get('url')).toBe('https://example.com/icon.png?size=64&v=2#top');
    expect(parsed.hash).toBe('');
  });

  it('never lets the image URL add parameters to the proxy request', () => {
    const parsed = new URL(getCustomIconUrl('https://example.com/a.png&url=https://evil.example/x.png&debug=1'));

    expect([...parsed.searchParams.keys()]).toEqual(['url']);
    expect(parsed.origin).toBe('https://custom-icon.2fas.com');
  });

  it('trims the value', () => {
    expect(getCustomIconUrl('  https://example.com/icon.png \n')).toBe(`${PROXY}${encodeURIComponent('https://example.com/icon.png')}`);
  });

  it.each([
    'http://example.com/icon.png',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'file:///etc/passwd',
    'chrome-extension://abc/icon.png',
    '//example.com/icon.png',
    'example.com/icon.png',
    'https://',
    '',
    '   ',
    null,
    undefined,
    42,
    {}
  ])('returns null for %s', value => {
    expect(getCustomIconUrl(value)).toBeNull();
  });
});
