// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The badge and the context menu both need to know how many logins match the page. Each used to match the whole vault
// on its own; the count is now worked out once per handler run and handed to both. It is a number that lives for the
// run only.

import { describe, it, expect } from 'vitest';
import URIMatcher from '@/partials/URIMatcher';
import countMatchedItems from './countMatchedItems';

const login = (id, text) => ({ id, content: { uris: [{ text, matcher: URIMatcher.M_DOMAIN_TYPE }] } });

describe('countMatchedItems', () => {
  it('counts the logins matching the page', () => {
    const items = [login('a', 'https://example.com'), login('b', 'https://www.example.com/x'), login('c', 'https://other.org')];

    expect(countMatchedItems(items, 'https://login.example.com/')).toBe(2);
    expect(countMatchedItems(items, 'https://nothing.net/')).toBe(0);
    expect(countMatchedItems([], 'https://example.com/')).toBe(0);
  });

  it('returns null when the page cannot be matched', () => {
    expect(countMatchedItems([login('a', 'https://example.com')], 'not a url')).toBeNull();
    expect(countMatchedItems([login('a', 'https://example.com')], undefined)).toBeNull();
    expect(countMatchedItems(null, 'https://example.com/')).toBeNull();
  });
});
