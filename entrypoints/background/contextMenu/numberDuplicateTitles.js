// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { parseDomain, ParseResultType } from 'parse-domain';

const EVERY_PAGE = '*';
const PATTERN_HOST_REGEX = /^[a-z*]+:\/\/(?:\*\.)?(\[[^\]]*\]|[^/:]+)/i;

/**
* Function to get the site a document URL pattern belongs to: the root domain of its host, or the host itself when
* it has no listed root domain (IP address, localhost).
* @param {string} pattern - The document URL pattern.
* @return {string} The site.
*/
const getPatternSite = pattern => {
  const host = PATTERN_HOST_REGEX.exec(pattern)?.[1];

  if (!host) {
    return pattern;
  }

  const parsed = parseDomain(host);

  if (parsed?.type === ParseResultType.Listed && parsed.domain && parsed.topLevelDomains?.length > 0) {
    return `${parsed.domain}.${parsed.topLevelDomains.join('.')}`;
  }

  return host;
};

/**
* Function to get the sites a context menu entry is shown on. An entry without patterns is shown on every page.
* @param {Object} contextMenuItem - The context menu entry.
* @return {Set<string>} The sites.
*/
const getSites = contextMenuItem => {
  const patterns = contextMenuItem?.documentUrlPatterns;

  if (!Array.isArray(patterns) || patterns.length === 0) {
    return new Set([EVERY_PAGE]);
  }

  return new Set(patterns.map(getPatternSite));
};

/**
* Function to split entries into groups that can be shown together: entries sharing a site, directly or through
* another entry of the group.
* @param {Object[]} entries - The entries ({ index, sites }) to group.
* @return {Array<Object>} The groups ({ sites, indexes }).
*/
const groupBySharedSite = entries => {
  let groups = [];

  for (const { index, sites } of entries) {
    const shared = groups.filter(group => [...sites].some(site => group.sites.has(site)));
    const merged = { sites: new Set(sites), indexes: [index] };

    for (const group of shared) {
      group.sites.forEach(site => merged.sites.add(site));
      merged.indexes.push(...group.indexes);
    }

    groups = groups.filter(group => !shared.includes(group));
    groups.push(merged);
  }

  return groups;
};

/**
* Function to tell apart context menu entries that would show the same title on one page: each of them gets a
* number, "Title (1)", "Title (2)", in the order of the entries. Entries with the same title that never meet on one
* page keep their titles.
* @param {Object[]} contextMenuItems - The context menu entries of one menu level.
* @return {Object[]} New entries, in the same order, with the numbered titles.
*/
const numberDuplicateTitles = contextMenuItems => {
  const byTitle = new Map();

  contextMenuItems.forEach((contextMenuItem, index) => {
    const entries = byTitle.get(contextMenuItem.title) || [];

    entries.push({ index, sites: getSites(contextMenuItem) });
    byTitle.set(contextMenuItem.title, entries);
  });

  const numbers = new Map();

  for (const entries of byTitle.values()) {
    if (entries.length < 2) {
      continue;
    }

    for (const group of groupBySharedSite(entries)) {
      if (group.indexes.length < 2) {
        continue;
      }

      group.indexes.sort((a, b) => a - b).forEach((index, position) => numbers.set(index, position + 1));
    }
  }

  return contextMenuItems.map((contextMenuItem, index) => {
    if (!numbers.has(index)) {
      return { ...contextMenuItem };
    }

    return { ...contextMenuItem, title: `${contextMenuItem.title} (${numbers.get(index)})` };
  });
};

export default numberDuplicateTitles;
