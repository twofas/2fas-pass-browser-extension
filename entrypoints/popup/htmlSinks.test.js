// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Values (passwords, usernames, URLs, notes) are never rewritten to make them "safe": an HTML filter turned a generated
// password with < or > into &lt; / &gt; and saved it that way. Safety comes from the place a value is used instead:
// React escapes text and attribute values, content scripts build their UI with createElement and textContent. That
// only holds while no code parses a string as HTML or JavaScript, which this test guards.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '@/tests/importGraph/findImportLeaks';

const SOURCE_DIRS = ['entrypoints', 'models', 'partials', 'hooks', 'utils', 'constants'];
const SOURCE_FILE_REGEX = /\.(m?js|jsx)$/;
const TEST_FILE_REGEX = /\.test\.(m?js|jsx)$/;

// DEV-only page: a constant message written when the panel is opened in a production build.
const HTML_SINK_ALLOWED_FILES = new Set(['entrypoints/devpanel/main.jsx']);

const HTML_SINK_PATTERNS = [
  /dangerouslySetInnerHTML/,
  /\.(innerHTML|outerHTML)\s*[+]?=(?!=)/,
  /\.insertAdjacentHTML\s*\(/,
  /\bdocument\.write(ln)?\s*\(/,
  /\.createContextualFragment\s*\(/,
  /\bsrcdoc\s*=/i,
  /\beval\s*\(/,
  /\bnew\s+Function\s*\(/,
  /\bset(Timeout|Interval)\s*\(\s*['"`]/
];

const HTML_FILTER_PATTERNS = [
  /from\s*['"]xss['"]/,
  /\bfilterXSS\b/,
  /from\s*['"](dompurify|sanitize-html|isomorphic-dompurify)['"]/
];

const listSourceFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(dirent => {
  const fullPath = path.join(dir, dirent.name);

  if (dirent.isDirectory()) {
    return listSourceFiles(fullPath);
  }

  return SOURCE_FILE_REGEX.test(dirent.name) && !TEST_FILE_REGEX.test(dirent.name) ? [fullPath] : [];
});

const sourceFiles = SOURCE_DIRS.flatMap(dir => listSourceFiles(path.join(ROOT, dir))).map(file => ({
  name: path.relative(ROOT, file).split(path.sep).join('/'),
  code: fs.readFileSync(file, 'utf8')
}));

/**
* Lists the source files matching any of the patterns.
* @param {Array<RegExp>} patterns - The patterns to look for.
* @return {Array<string>} The repository-relative file names.
*/
const filesMatching = patterns => sourceFiles.filter(({ code }) => patterns.some(pattern => pattern.test(code))).map(({ name }) => name);

describe('HTML and script sinks', () => {
  it('reads the extension sources', () => {
    expect(sourceFiles.length).toBeGreaterThan(300);
    expect(sourceFiles.some(({ name }) => name === 'entrypoints/popup/Popup.jsx')).toBe(true);
    expect(sourceFiles.some(({ name }) => name === 'entrypoints/content/index.js')).toBe(true);
  });

  it('no source file parses a string as HTML or JavaScript', () => {
    expect(filesMatching(HTML_SINK_PATTERNS).filter(name => !HTML_SINK_ALLOWED_FILES.has(name))).toEqual([]);
  });

  it('the allowed file still needs its exception', () => {
    expect(filesMatching(HTML_SINK_PATTERNS).filter(name => HTML_SINK_ALLOWED_FILES.has(name))).toEqual([...HTML_SINK_ALLOWED_FILES]);
  });

  it('no source file filters values as HTML', () => {
    expect(filesMatching(HTML_FILTER_PATTERNS)).toEqual([]);
  });

  it('no HTML filter package is a dependency', () => {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

    expect(Object.keys({ ...dependencies, ...devDependencies }).filter(name => ['xss', 'dompurify', 'sanitize-html', 'isomorphic-dompurify'].includes(name))).toEqual([]);
  });

  it.each([
    ['el.innerHTML = value;', true],
    ['el.innerHTML += value;', true],
    ['if (el.innerHTML === value) {}', false],
    ['<div dangerouslySetInnerHTML={{ __html: value }} />', true],
    ['el.insertAdjacentHTML(\'beforeend\', value);', true],
    ['setTimeout(\'run()\', 10);', true],
    ['setTimeout(() => run(), 10);', false],
    ['el.textContent = value;', false]
  ])('pattern check: %s', (code, expected) => {
    expect(HTML_SINK_PATTERNS.some(pattern => pattern.test(code))).toBe(expected);
  });
});
