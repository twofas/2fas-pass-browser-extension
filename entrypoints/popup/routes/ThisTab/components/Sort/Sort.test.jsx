// @vitest-environment jsdom

// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { createElement } from 'react';
import thisTabMessages from '../../_locales/en/messages.json';
import filtersMessages from '../Filters/_locales/en/messages.json';
import sortMessages from './_locales/en/messages.json';

const messages = { ...thisTabMessages, ...filtersMessages, ...sortMessages };
const stableI18n = { getMessage: key => messages[key]?.message ?? '', lang: 'en' };

vi.mock('@/partials/context/I18nContext', () => ({ useI18n: () => stableI18n }));
vi.mock('@/assets/popup-window/sort.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/partials/components/AdvancedSelect', () => ({ default: () => null }));
vi.mock('./components/SortCustomOption', () => ({ default: () => null }));

import Sort from './index.jsx';

afterEach(() => {
  cleanup();
});

describe('Sort — button title', () => {
  it('describes sorting, not tag filtering', () => {
    render(createElement(Sort, { selectedSort: 'az', onSortChange: vi.fn(), forceClose: false }));

    const button = screen.getByRole('button');

    expect(button.getAttribute('title')).toBe(thisTabMessages.this_tab_sort.message);
    expect(button.getAttribute('title')).not.toBe(filtersMessages.filters_button_title.message);
  });
});
