// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router';

let storeData;
const setBatchData = vi.fn(values => {
  storeData = { ...storeData, ...values };
});
const setData = vi.fn((key, value) => {
  storeData = { ...storeData, [key]: value };
});
const clearData = vi.fn(() => {
  storeData = {};
});

vi.mock('../../store/popupState/usePopupState', () => ({
  default: () => ({ data: storeData, setBatchData, setData, clearData })
}));

vi.mock('../../hooks/useScrollPosition', () => ({ default: vi.fn() }));

const getMessage = key => key;

vi.mock('@/partials/context/I18nContext', () => ({
  useI18n: () => ({ getMessage })
}));

vi.mock('@/entrypoints/popup/components/NavigationButton', () => ({ default: () => null }));
vi.mock('./views/ShareImportPasswordView', () => ({ default: () => null }));
vi.mock('./views/LoginShareImportView', () => ({ default: () => null }));
vi.mock('./views/SecureNoteShareImportView', () => ({ default: () => null }));
vi.mock('./views/PaymentCardShareImportView', () => ({ default: () => null }));
vi.mock('./views/WifiShareImportView', () => ({ default: () => null }));
vi.mock('./views/CustomShareImportView', () => ({ default: () => null }));

vi.mock('@/partials/share/ShareAPI', () => ({ getSecret: vi.fn() }));

vi.mock('@/partials/share/ShareCrypto', () => ({
  fromBase64Url: vi.fn(() => new Uint8Array(1)),
  deriveKeyFromPassword: vi.fn(),
  decryptShareData: vi.fn()
}));

import ShareImport from './index';
import { getSecret } from '@/partials/share/ShareAPI';
import { decryptShareData } from '@/partials/share/ShareCrypto';

const HTML_LOOKING_VALUE = 'aB3>x<y&"\'<!--z<script>1</script>&lt;';

/**
* Renders the share import route for a share without a password.
* @return {Object} The render result.
*/
const renderShareImport = () => render(createElement(
  MemoryRouter,
  { initialEntries: ['/share-import/id/v1k/nonce/key'] },
  createElement(Routes, null, createElement(Route, { path: '/share-import/:id/:type/:nonce/:key', element: createElement(ShareImport) }))
));

describe('ShareImport — shared values are kept exactly, never HTML-escaped', () => {
  beforeEach(() => {
    storeData = {};
    setBatchData.mockClear();
    getSecret.mockResolvedValue({ data: 'ciphertext' });
  });

  afterEach(() => {
    cleanup();
  });

  it('stores the shared login as decrypted', async () => {
    decryptShareData.mockResolvedValue({
      contentType: 'login',
      content: {
        name: HTML_LOOKING_VALUE,
        username: HTML_LOOKING_VALUE,
        password: HTML_LOOKING_VALUE,
        notes: HTML_LOOKING_VALUE,
        uris: [{ text: `https://example.com/#${HTML_LOOKING_VALUE}`, matcher: 0 }],
        tags: [HTML_LOOKING_VALUE]
      }
    });

    renderShareImport();

    await waitFor(() => expect(storeData.shareDecrypted).toBe(true));
    expect(storeData.shareContentType).toBe('login');
    expect(storeData.name).toBe(HTML_LOOKING_VALUE);
    expect(storeData.username).toBe(HTML_LOOKING_VALUE);
    expect(storeData.password).toBe(HTML_LOOKING_VALUE);
    expect(storeData.notes).toBe(HTML_LOOKING_VALUE);
    expect(storeData.uris).toEqual([{ text: `https://example.com/#${HTML_LOOKING_VALUE}`, matcher: 0 }]);
    expect(storeData.tags).toEqual([HTML_LOOKING_VALUE]);
  });
});
