// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The matching logins notification runs inside the visited page: a custom icon is requested only through the icon proxy
// and only for an https image URL.

import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({
  getMessage: key => key,
  initI18n: vi.fn(),
  resetI18nCache: vi.fn(),
  getI18nState: () => ({ lang: 'en', messages: {}, isInitialized: true })
}));

import matchingLogins from './matchingLogins';

/**
* Shows the matching logins notification for one login with a custom image.
* @param {*} customImageUrl - The stored custom image URL.
* @return {HTMLElement} The icon element of the login.
*/
const showLoginIcon = customImageUrl => {
  const container = document.createElement('div');
  document.body.appendChild(container);

  matchingLogins({
    tabId: 1,
    theme: 'light',
    data: [{ id: 'i', vaultId: 'v', deviceId: 'd', contentType: 'login', securityType: 2, textColor: '#fff', content: { name: 'Example', username: 'user', iconType: 2, customImageUrl, labelText: 'EX' } }]
  }, vi.fn(), container);

  return container.querySelector('.twofas-pass-notification-matching-logins-item-icon');
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('matchingLogins — custom image', () => {
  it('loads an https image through the icon proxy', () => {
    const images = [...showLoginIcon('https://example.com/icon.png?size=64&v=2').querySelectorAll('img')];

    expect(images).toHaveLength(2);

    images.forEach(image => {
      const src = new URL(image.getAttribute('src'));

      expect(src.origin).toBe('https://custom-icon.2fas.com');
      expect([...src.searchParams.keys()]).toEqual(['url']);
      expect(src.searchParams.get('url')).toBe('https://example.com/icon.png?size=64&v=2');
    });
  });

  it.each(['http://example.com/icon.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'not a url', '', null])('shows the label instead of requesting %s', customImageUrl => {
    const icon = showLoginIcon(customImageUrl);

    expect(icon.querySelector('img')).toBeNull();
    expect(icon.classList.contains('icon-label')).toBe(true);
    expect(icon.textContent).toBe('EX');
  });
});
