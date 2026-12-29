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
* Lists every color-scheme value declared by the rules matching a selector, in any media query.
* @param {Function} matches - Tells whether a rule selector is one to read.
* @return {Array<string>} The declared color-scheme values.
*/
const declaredColorSchemes = matches => {
  const values = [];

  for (const rule of rules.filter(candidate => matches(candidate.selector))) {
    for (const declaration of rule.body.matchAll(/(?:^|[;\s])color-scheme:\s*([^;!]+?)\s*(?:!important)?;/g)) {
      values.push(declaration[1].trim());
    }
  }

  return values;
};

beforeAll(() => {
  rules = compileRules();
});

describe('TwofasNotification.scss — themed roots opt out of browser color overrides', () => {
  it.each(THEMED_ROOTS)('%s is only light in every theme', root => {
    expect(declaredColorSchemes(selector => selector === root)).toEqual(['only light']);
  });

  it.each(THEMED_ROOTS)('%s theme classes never switch the color scheme', root => {
    expect(declaredColorSchemes(selector => selector.startsWith(`${root}.`))).toEqual([]);
  });

  it('nothing in the stylesheet uses a dark color scheme, which thins the text in Safari on macOS', () => {
    expect(declaredColorSchemes(() => true).filter(value => value !== 'only light')).toEqual([]);
  });
});
