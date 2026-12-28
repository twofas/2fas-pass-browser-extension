// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Two logins with the same username on one site produce two menu entries with the same title, which look like one
// entry shown twice.

import { describe, it, expect } from 'vitest';
import numberDuplicateTitles from './numberDuplicateTitles.js';

/**
* Builds a context menu entry.
* @param {string} id - The entry id.
* @param {string} title - The entry title.
* @param {string[]} [documentUrlPatterns] - The patterns of the pages the entry is shown on.
* @return {Object} The entry.
*/
const entry = (id, title, documentUrlPatterns) => ({ id, title, ...(documentUrlPatterns ? { documentUrlPatterns } : {}) });

/**
* Returns the titles of the numbered entries.
* @param {Object[]} entries - The entries to number.
* @return {string[]} The titles.
*/
const titles = entries => numberDuplicateTitles(entries).map(item => item.title);

describe('numberDuplicateTitles', () => {
  it('numbers entries with the same title shown on the same site', () => {
    expect(titles([
      entry('a', 'Autofill john', ['*://domain.com/*']),
      entry('b', 'Autofill john', ['*://domain.com/*'])
    ])).toEqual(['Autofill john (1)', 'Autofill john (2)']);
  });

  it('leaves the same title alone when the entries are shown on different sites', () => {
    expect(titles([
      entry('a', 'Autofill john', ['*://domain.com/*']),
      entry('b', 'Autofill john', ['*://other.org/*'])
    ])).toEqual(['Autofill john', 'Autofill john']);
  });

  it('treats a subdomain pattern and a root domain pattern as the same site', () => {
    expect(titles([
      entry('a', 'Autofill john', ['*://*.domain.co.uk/*']),
      entry('b', 'Autofill john', ['https://login.domain.co.uk:8443/app*'])
    ])).toEqual(['Autofill john (1)', 'Autofill john (2)']);
  });

  it('numbers entries that share a site through a third entry as one group', () => {
    expect(titles([
      entry('a', 'Autofill john', ['*://domain.com/*']),
      entry('b', 'Autofill john', ['*://other.org/*']),
      entry('c', 'Autofill john', ['*://domain.com/*', '*://other.org/*'])
    ])).toEqual(['Autofill john (1)', 'Autofill john (2)', 'Autofill john (3)']);
  });

  it('leaves different titles alone', () => {
    expect(titles([
      entry('a', 'Autofill john', ['*://domain.com/*']),
      entry('b', 'Autofill anna', ['*://domain.com/*'])
    ])).toEqual(['Autofill john', 'Autofill anna']);
  });

  it('numbers entries without patterns, which are shown on every page', () => {
    expect(titles([
      entry('a', 'Autofill Visa'),
      entry('b', 'Autofill Visa'),
      entry('c', 'Autofill Mastercard')
    ])).toEqual(['Autofill Visa (1)', 'Autofill Visa (2)', 'Autofill Mastercard']);
  });

  it('keeps the other properties and does not change the entries passed in', () => {
    const first = entry('a', 'Autofill john', ['*://domain.com/*']);
    const second = entry('b', 'Autofill john', ['*://domain.com/*']);
    const result = numberDuplicateTitles([first, second]);

    expect(first.title).toBe('Autofill john');
    expect(result[1]).toEqual({ ...second, title: 'Autofill john (2)' });
  });
});
