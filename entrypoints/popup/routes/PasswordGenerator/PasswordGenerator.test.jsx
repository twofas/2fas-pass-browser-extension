// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';

let storeData;
const setData = vi.fn((key, value) => {
  storeData = { ...storeData, [key]: value };
});

vi.mock('../../store/popupState/usePopupState', () => ({
  default: () => ({ data: storeData, setData, href: '/password-generator' })
}));

vi.mock('../../hooks/useScrollPosition', () => ({ default: vi.fn() }));

const getMessage = key => key;

vi.mock('@/partials/context/I18nContext', () => ({
  useI18n: () => ({ getMessage })
}));

vi.mock('@/entrypoints/popup/components/NavigationButton', () => ({ default: () => null }));
vi.mock('@/partials/functions/copyValue', () => ({ default: vi.fn() }));
vi.mock('@/assets/popup-window/copy-to-clipboard.svg?react', () => ({ default: () => createElement('svg') }));
vi.mock('@/assets/popup-window/refresh.svg?react', () => ({ default: () => createElement('svg') }));

import PasswordGenerator from './index';

/**
* Renders the password generator inside a router.
* @return {Object} The render result.
*/
const renderGenerator = () => render(createElement(MemoryRouter, { initialEntries: ['/password-generator'] }, createElement(PasswordGenerator)));

/**
* Reads the password shown by the generator.
* @return {string} The displayed password.
*/
const shownPassword = () => [...document.querySelectorAll('[data-index]')].map(node => node.textContent).join('');

describe('PasswordGenerator — random source', () => {
  beforeEach(() => {
    storeData = {};
    setData.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('generates the first password without Math.random', () => {
    const mathRandom = vi.spyOn(Math, 'random');
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues');

    renderGenerator();

    expect(shownPassword()).toHaveLength(16);
    expect(storeData.password).toBe(shownPassword());
    expect(getRandomValues).toHaveBeenCalled();
    expect(mathRandom).not.toHaveBeenCalled();
  });

  it('regenerates the password without Math.random', () => {
    renderGenerator();

    const first = shownPassword();
    const mathRandom = vi.spyOn(Math, 'random');
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues');

    fireEvent.click(screen.getByTitle('password_generator_regenerate'));

    expect(shownPassword()).toHaveLength(16);
    expect(shownPassword()).not.toBe(first);
    expect(storeData.password).toBe(shownPassword());
    expect(getRandomValues).toHaveBeenCalled();
    expect(mathRandom).not.toHaveBeenCalled();
  });
});
