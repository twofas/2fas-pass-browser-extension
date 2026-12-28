// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// A custom icon is an image URL stored in the item. The popup must never request it directly (the request would tell a
// foreign server when the popup is opened); it goes through the icon proxy, like in the content script.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { createElement } from 'react';

vi.mock('@/entrypoints/popup/routes/ThisTab/components/Skeleton', () => ({ default: () => null }));
vi.mock('@/assets/popup-window/items/secure-note.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/items/payment-card.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/items/wifi.svg?react', () => ({ default: () => createElement('svg') }));

import ItemIcon from './index';

/**
* Renders the icon of a login with a custom image.
* @param {*} customImageUrl - The stored custom image URL.
* @return {HTMLElement} The render container.
*/
const renderCustomIcon = customImageUrl => render(createElement(ItemIcon, {
  item: { contentType: 'login', textColor: '#fff', content: { name: 'Example', iconType: 2, customImageUrl, labelText: 'EX' } }
})).container;

afterEach(() => {
  cleanup();
});

describe('ItemIcon — custom image', () => {
  it('loads an https image through the icon proxy', () => {
    const images = [...renderCustomIcon('https://example.com/icon.png?size=64&v=2').querySelectorAll('img')];

    expect(images).toHaveLength(2);

    images.forEach(image => {
      const src = new URL(image.getAttribute('src'));

      expect(src.origin).toBe('https://custom-icon.2fas.com');
      expect([...src.searchParams.keys()]).toEqual(['url']);
      expect(src.searchParams.get('url')).toBe('https://example.com/icon.png?size=64&v=2');
    });
  });

  it.each(['http://example.com/icon.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'not a url', '', null])('shows the label instead of requesting %s', customImageUrl => {
    const container = renderCustomIcon(customImageUrl);

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('EX');
  });

  it('shows the label when the image fails to load', () => {
    const container = renderCustomIcon('https://example.com/icon.png');

    fireEvent.error(container.querySelector('img'));

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('EX');
  });
});
