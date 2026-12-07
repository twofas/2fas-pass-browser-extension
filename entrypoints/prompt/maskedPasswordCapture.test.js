// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The save prompt must never capture the boxes of a masked password (partial password): they hold single characters
// of the password, and saving them would replace the stored password with a few of its characters. The real password
// detection runs against a jsdom DOM; only the layout-dependent visibility check is stubbed.

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/partials/functions/isVisible', () => ({ default: () => true }));

import handleInputEvent from './handleInputEvent';
import withoutMaskedPasswordBoxes from './withoutMaskedPasswordBoxes';
import getPasswordInputs from '@/partials/inputFunctions/getPasswordInputs';

const DEBOUNCE = 100;

beforeAll(() => {
  if (typeof globalThis.CSS === 'undefined' || typeof globalThis.CSS.escape !== 'function') {
    globalThis.CSS = globalThis.CSS || {};
    globalThis.CSS.escape = value => String(value).replace(/[^a-zA-Z0-9_-]/g, char => `\\${char}`);
  }
});

/**
* Renders a masked password row; the boxes at positions 1, 4 and 7 are enabled.
* @return {HTMLInputElement[]} The enabled boxes.
*/
const renderMaskedRow = () => {
  document.body.innerHTML = `<form>${Array.from({ length: 12 }, (_, index) => `
    <input type="password" name="masked[${index + 1}]" maxlength="1"${[1, 4, 7].includes(index) ? '' : ' disabled'}>
  `).join('')}</form>`;

  return Array.from(document.querySelectorAll('input:not([disabled])'));
};

const promptInputCalls = () => browser.runtime.sendMessage.mock.calls.filter(([message]) => message?.action === REQUEST_ACTIONS.PROMPT_INPUT);

describe('save prompt and masked passwords', () => {
  let timers;

  beforeEach(() => {
    vi.useFakeTimers();
    timers = {};
    browser.runtime.sendMessage = vi.fn().mockResolvedValue({ status: 'ok' });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('leaves masked password boxes out of the tracked password inputs', () => {
    const enabledBoxes = renderMaskedRow();

    expect(getPasswordInputs([])).toEqual(enabledBoxes);
    expect(withoutMaskedPasswordBoxes(getPasswordInputs([]), [])).toEqual([]);
  });

  it('keeps regular password inputs', () => {
    document.body.innerHTML = '<form><input type="text" name="user"><input type="password" name="password"></form>';
    const passwordInputs = getPasswordInputs([]);

    expect(withoutMaskedPasswordBoxes(passwordInputs, [])).toEqual(passwordInputs);
  });

  it('does not send a character typed into an untracked masked password box', async () => {
    const [box] = renderMaskedRow();
    box.value = 'x';

    await handleInputEvent({ target: box }, [], { data: 'present' }, timers, { value: false }, false);
    await vi.advanceTimersByTimeAsync(DEBOUNCE + 50);

    expect(promptInputCalls()).toHaveLength(0);
    expect(box.getAttribute('twofas-pass-skip')).toBe('true');
  });

  it('does not send a character typed into a masked password box that was tracked before', async () => {
    const [box] = renderMaskedRow();
    box.setAttribute('twofas-pass-id', 'tracked-box');
    box.value = 'x';

    await handleInputEvent({ target: box }, [box], { data: 'present' }, timers, { value: false }, false);
    await vi.advanceTimersByTimeAsync(DEBOUNCE + 50);

    expect(promptInputCalls()).toHaveLength(0);
  });

  it('still sends a regular password', async () => {
    document.body.innerHTML = '<form><input type="text" name="user"><input type="password" name="password"></form>';
    const password = document.querySelector('input[type="password"]');
    password.value = 'secret-password';

    await handleInputEvent({ target: password }, [], { data: 'present' }, timers, { value: false }, false);
    await vi.advanceTimersByTimeAsync(DEBOUNCE + 50);

    expect(promptInputCalls()).toHaveLength(1);
    expect(promptInputCalls()[0][0].data).toMatchObject({ type: 'password', value: 'secret-password' });
  });
});
