// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { createElement } from 'react';

let mockData;
let mockInputValue;
const setData = vi.fn();
const setItem = vi.fn();
const receivedValues = [];
const inputOnChange = vi.fn(e => {
  receivedValues.push(e.target.value);
});

vi.mock('../../../store/popupState/usePopupState', () => ({
  default: () => ({ data: mockData, setData, setItem })
}));

vi.mock('react-final-form', () => ({
  Field: ({ children }) => children({ input: { value: mockInputValue, onChange: inputOnChange }, meta: {} })
}));

vi.mock('@/partials/functions/copyValue', () => ({
  default: vi.fn()
}));

vi.mock('@/partials/sessionStorage/getItem', () => ({
  default: vi.fn()
}));

vi.mock('../functions/updateItem', () => ({
  default: vi.fn(async (item, changes) => ({ ...item, content: { ...item.content, ...changes.content } }))
}));

vi.mock('@/partials/context/I18nContext', () => {
  const getMessage = key => key;
  return { useI18n: () => ({ getMessage }) };
});

vi.mock('@/assets/popup-window/copy-to-clipboard.svg?react', () => ({ default: () => createElement('svg') }));

import Name from './Name';
import updateItem from '../functions/updateItem';
import pI from '@/partials/global-styles/pass-input.module.scss';

const FAMILY = '\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}';
const FIRE = '\u{1F525}';

const renderName = () => render(createElement(Name, { formData: { inputError: null } }));

describe('Name — length limit', () => {
  beforeEach(() => {
    setData.mockClear();
    setItem.mockClear();
    inputOnChange.mockClear();
    receivedValues.length = 0;
    updateItem.mockClear();
    mockData = {
      item: { deviceId: 'd', vaultId: 'v', id: 'i', content: { name: 'Example' }, internalData: {} },
      nameEditable: true
    };
    mockInputValue = 'Example';
  });

  afterEach(() => {
    cleanup();
  });

  it('cuts a typed or pasted name to 255 characters without splitting an emoji', async () => {
    const { container } = renderName();
    const input = container.querySelector('#name');
    const typed = `${'a'.repeat(254)}${FAMILY}${FIRE}`;

    await act(async () => {
      fireEvent.change(input, { target: { value: typed } });
    });

    const expected = `${'a'.repeat(254)}${FAMILY}`;

    expect(inputOnChange).toHaveBeenCalledTimes(1);
    expect(receivedValues).toEqual([expected]);
    expect(updateItem).toHaveBeenCalledWith(mockData.item, expect.objectContaining({ content: { name: expected } }));
  });

  it('keeps a name of 255 emoji whole', async () => {
    const { container } = renderName();
    const input = container.querySelector('#name');
    const typed = FIRE.repeat(255);

    await act(async () => {
      fireEvent.change(input, { target: { value: typed } });
    });

    expect(updateItem).toHaveBeenCalledWith(mockData.item, expect.objectContaining({ content: { name: typed } }));
  });

  it('does not mark a long name set on the phone as invalid while the field is not edited', () => {
    mockData.nameEditable = false;
    mockData.item.content.name = 'n'.repeat(400);
    mockInputValue = mockData.item.content.name;

    const { container } = renderName();

    expect(container.querySelector('#name').className).not.toContain(pI.inputTextError);
  });

  it('marks an edited name longer than 255 characters as invalid', () => {
    mockData.item.content.name = 'n'.repeat(400);
    mockInputValue = mockData.item.content.name;

    const { container } = renderName();

    expect(pI.inputTextError).toBeTruthy();
    expect(container.querySelector('#name').className).toContain(pI.inputTextError);
  });
});
