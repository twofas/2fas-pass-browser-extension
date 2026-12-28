// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The URIs of a login are shown in the item menu. Only a web address is a link; an internal address (chrome://,
// about:, an extension page) is shown as text, so a stored item can never open a browser or extension page.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { createElement } from 'react';

const getMessage = key => key;

vi.mock('@/partials/context/I18nContext', () => ({
  useI18n: () => ({ getMessage })
}));

vi.mock('@/entrypoints/popup/context/QrDialogContext', () => ({
  useQrDialog: () => ({ showQr: vi.fn() })
}));

vi.mock('@/entrypoints/popup/components/ClearLink', () => ({ default: ({ children }) => createElement('span', null, children) }));
vi.mock('../functions/handleUriCopyClick', () => ({ default: vi.fn() }));
vi.mock('../functions/handleForgetPassword', () => ({ default: vi.fn() }));
vi.mock('@/assets/popup-window/copy-to-clipboard.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/details.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/more-url.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/trash.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/qr.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/share.svg?react', () => ({ default: () => createElement('svg') }));

import ItemCustomOption from './ItemCustomOption';
import handleUriCopyClick from '../functions/handleUriCopyClick';

/**
* Renders the menu option of one login URI.
* @param {string} uri - The URI of the login.
* @param {Function} setMore - The menu state setter.
* @return {HTMLElement} The render container.
*/
const renderUriOption = (uri, setMore = vi.fn()) => render(createElement(ItemCustomOption, {
  data: { value: uri, label: uri, deviceId: 'd', vaultId: 'v', itemId: 'i' },
  setMore
})).container;

afterEach(() => {
  cleanup();
});

describe('ItemCustomOption — login URI', () => {
  it.each(['https://example.com', 'http://example.com/login'])('renders %s as a link opened in a new tab', uri => {
    const setMore = vi.fn();
    const link = renderUriOption(uri, setMore).querySelector('a');

    expect(link.getAttribute('href')).toBe(uri);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('title')).toBe(uri);
    expect(link.textContent).toBe(uri);

    fireEvent.click(link);

    expect(setMore).toHaveBeenCalledWith(false);
  });

  it.each([
    'chrome://settings',
    'chrome-extension://abc/popup.html',
    'moz-extension://abc/popup.html',
    'safari-extension://abc/popup.html',
    'about://blank',
    'javascript:alert(1)',
    'data:text/html,<b>1</b>'
  ])('renders %s as text, not as a link', uri => {
    const container = renderUriOption(uri);

    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('[href]')).toBeNull();
    expect(container.querySelector('.react-select-dropdown__option--uri').getAttribute('title')).toBe(uri);
    expect(container.textContent).toBe(uri);
  });

  it('still copies an address shown as text', () => {
    const container = renderUriOption('chrome://settings');

    fireEvent.click(container.querySelector('button'));

    expect(handleUriCopyClick).toHaveBeenCalledTimes(1);
  });
});
