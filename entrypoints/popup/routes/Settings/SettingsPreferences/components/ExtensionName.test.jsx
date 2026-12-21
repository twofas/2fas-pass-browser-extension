// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import { createElement } from 'react';

let storeData;
const setData = vi.fn((key, value) => {
  storeData = { ...storeData, [key]: value };
});

vi.mock('../../../../store/popupState/usePopupState', () => ({
  default: () => ({ data: storeData, setData })
}));

const getMessage = key => key;

vi.mock('@/partials/context/I18nContext', () => ({
  useI18n: () => ({ getMessage })
}));

import ExtensionName from './ExtensionName';

beforeEach(async () => {
  storeData = {};
  setData.mockClear();
  await browser.storage.local.clear();
});

afterEach(() => {
  cleanup();
});

describe('ExtensionName', () => {
  it.each(['Greg\'s <Work> & Home', 'Chrome > Mac', 'a<!--b', '&lt;'])('shows the stored name %s exactly', async name => {
    await storage.setItem('local:browserInfo', { name });

    const { rerender } = render(createElement(ExtensionName));

    await waitFor(() => expect(setData).toHaveBeenCalledWith('extName', name));
    rerender(createElement(ExtensionName));

    await waitFor(() => expect(document.getElementById('ext-name').value).toBe(name));
  });
});
