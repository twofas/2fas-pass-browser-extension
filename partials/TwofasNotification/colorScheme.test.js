// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeAll } from 'vitest';
import { compile } from 'sass';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const THEMED_ROOTS = ['.twofas-pass-notification-item', '.twofas-pass-cross-domain-dialog'];

let rules;

/**
* Compiles the content script stylesheet and lists its rules with the media query around them.
* @return {Array<{ selector: string, media: string|null, body: string }>} The compiled rules.
*/
const compileRules = () => {
  const { css } = compile(path.join(ROOT, 'partials/TwofasNotification/TwofasNotification.scss'), {
    importers: [{
      findFileUrl: url => (url.startsWith('@/') ? pathToFileURL(path.join(ROOT, url.slice(2))) : null)
    }]
  });
  const found = [];
  const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
  const mediaPattern = /@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
  const withoutMedia = css.replace(mediaPattern, (whole, query, content) => {
    for (const match of content.matchAll(rulePattern)) {
      found.push({ selector: match[1].trim(), media: query.trim(), body: match[2] });
    }

    return '';
  });

  for (const match of withoutMedia.matchAll(rulePattern)) {
    found.push({ selector: match[1].trim(), media: null, body: match[2] });
  }

  return found;
};

/**
* Reads the color-scheme declared by a theme class of a themed root.
* @param {string} root - The selector of the themed root.
* @param {string} theme - The theme class name.
* @param {boolean} darkMedia - True to read the rule inside the dark prefers-color-scheme query.
* @return {string|null} The declared color-scheme value, or null when there is none.
*/
const declaredColorScheme = (root, theme, darkMedia = false) => {
  const themeRules = rules.filter(rule => {
    const inDarkMedia = rule.media !== null && /prefers-color-scheme:\s*dark/.test(rule.media);

    return rule.selector === `${root}.${theme}` && inDarkMedia === darkMedia;
  });

  for (const rule of themeRules) {
    const declaration = rule.body.match(/(?:^|[;\s])color-scheme:\s*([^;!]+?)\s*(?:!important)?;/);

    if (declaration) {
      return declaration[1].trim();
    }
  }

  return null;
};

beforeAll(() => {
  rules = compileRules();
});

describe('TwofasNotification.scss — theme roots opt out of browser color overrides', () => {
  it.each(THEMED_ROOTS)('%s.light is only light', root => {
    expect(declaredColorScheme(root, 'light')).toBe('only light');
  });

  it.each(THEMED_ROOTS)('%s.dark is only dark', root => {
    expect(declaredColorScheme(root, 'dark')).toBe('only dark');
  });

  it.each(THEMED_ROOTS)('%s.unset follows the system: only light, only dark in the dark media query', root => {
    expect(declaredColorScheme(root, 'unset')).toBe('only light');
    expect(declaredColorScheme(root, 'unset', true)).toBe('only dark');
  });
});
