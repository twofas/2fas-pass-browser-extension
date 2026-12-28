// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import safariBlankLinks from './safariBlankLinks';

let tabsCreate;

/**
* Clicks a link with the Safari handler attached to the document.
* @param {string} html - The markup of the link.
* @param {string} selector - The element to click.
* @return {MouseEvent} The dispatched click event.
*/
const click = (html, selector = 'a') => {
  document.body.innerHTML = html;

  const event = new MouseEvent('click', { bubbles: true, cancelable: true });

  document.querySelector(selector).dispatchEvent(event);

  return event;
};

beforeEach(() => {
  tabsCreate = vi.spyOn(browser.tabs, 'create').mockResolvedValue({});
  document.addEventListener('click', safariBlankLinks);
});

afterEach(() => {
  document.removeEventListener('click', safariBlankLinks);
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('safariBlankLinks', () => {
  it('opens an https link with target="_blank" in a new tab', () => {
    const event = click('<a href="https://2fas.com/pass" target="_blank">site</a>');

    expect(tabsCreate).toHaveBeenCalledWith({ url: 'https://2fas.com/pass' });
    expect(event.defaultPrevented).toBe(true);
  });

  it('opens the link when an element inside it is clicked', () => {
    click('<a href="http://example.com/" target="_blank"><span>site</span></a>', 'span');

    expect(tabsCreate).toHaveBeenCalledWith({ url: 'http://example.com/' });
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,<b>1</b>',
    'file:///etc/passwd',
    'about:blank',
    'safari-web-extension://abc/popup.html',
    'safari-extension://abc/popup.html',
    'chrome://settings'
  ])('never opens %s', href => {
    const link = document.createElement('a');

    link.setAttribute('href', href);
    link.setAttribute('target', '_blank');
    link.textContent = 'link';

    const event = click(link.outerHTML);

    expect(tabsCreate).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves a link without target="_blank" alone', () => {
    const event = click('<a href="#/settings">settings</a>');

    expect(tabsCreate).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});
