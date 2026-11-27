// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The masked password (partial password) protocol end to end: the content script reports the masked password groups
// (checkAutofillInputs), the sender keeps only the characters they ask for (applyMaskedPasswordToAutofill) and the
// content script fills them (autofill). The real code runs against a jsdom DOM; only the layout-dependent visibility
// check and the animation are stubbed. Also covers autofill and maxlength on regular fields.

import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';

vi.mock('@/partials/functions/isVisible', () => ({ default: () => true }));
vi.mock('./autofillFunctions/animateAutofilledInput', () => ({ default: () => {} }));
vi.mock('./autofillFunctions/checkCrossDomainFramePermission', () => ({ default: () => ({ allowed: true }) }));

import { AUTOFILL_RESULT_CODES } from '@/constants';
import autofill from './autofill';
import checkAutofillInputs from './checkAutofillInputs';
import applyMaskedPasswordToAutofill from '@/partials/functions/applyMaskedPasswordToAutofill';

beforeAll(() => {
  if (typeof globalThis.CSS === 'undefined' || typeof globalThis.CSS.escape !== 'function') {
    globalThis.CSS = globalThis.CSS || {};
    globalThis.CSS.escape = value => String(value).replace(/[^a-zA-Z0-9_-]/g, char => `\\${char}`);
  }
});

afterEach(() => {
  document.body.innerHTML = '';
});

const PASSWORD = 'Abcdefghij#2026';

/**
* Renders a masked password row inside a form; the boxes at the given 0-based positions are enabled.
* @param {number} count - Number of boxes.
* @param {number[]} enabled - Positions the page asks for.
* @param {string} [extra=''] - HTML placed before the row.
* @return {HTMLInputElement[]} The boxes in order.
*/
const renderMaskedForm = (count, enabled, extra = '') => {
  document.body.innerHTML = `<form>${extra}${Array.from({ length: count }, (_, index) => `
    <label for="box-${index}">Wpisz ${index + 1}. znak hasła</label>
    <input type="password" id="box-${index}" name="password-${index}" maxlength="1"${enabled.includes(index) ? '' : ' disabled'}>
  `).join('')}<button type="submit">Zaloguj</button></form>`;

  return Array.from(document.querySelectorAll('input[type="password"]'));
};

/**
* Builds the AUTOFILL message the way the senders do: probes the page, then lets applyMaskedPasswordToAutofill keep
* only the characters masked password fields ask for.
* @param {Object} [overrides] - Message fields to override.
* @return {Promise<Object>} The message.
*/
const buildMessage = async (overrides = {}) => {
  const message = {
    action: REQUEST_ACTIONS.AUTOFILL,
    target: REQUEST_TARGETS.CONTENT,
    password: PASSWORD,
    noUsername: true,
    cryptoAvailable: false,
    iframePermissionGranted: true,
    ...overrides
  };
  const result = await applyMaskedPasswordToAutofill(message, [checkAutofillInputs()]);

  expect(result.status).toBe('ok');

  return result.actionData;
};

describe('masked password autofill protocol', () => {
  it('reports the positions asked for and the number of boxes, and no regular password field', () => {
    renderMaskedForm(32, [2, 3, 5, 8, 14]);

    const check = checkAutofillInputs();

    expect(check.canAutofillPassword).toBe(true);
    expect(check.canAutofillRegularPassword).toBe(false);
    expect(check.maskedPasswordGroups).toEqual([{ positions: [2, 3, 5, 8, 14], boxCount: 32 }]);
  });

  it('sends only the characters asked for, never the whole password', async () => {
    renderMaskedForm(32, [2, 3, 5, 8, 14]);

    const message = await buildMessage();

    expect(message.password).toBeUndefined();
    expect(JSON.stringify(message)).not.toContain(PASSWORD);
    expect(JSON.parse(message.maskedPassword)).toEqual({ groups: [{ positions: [2, 3, 5, 8, 14], boxCount: 32, characters: ['c', 'd', 'f', 'i', '6'] }] });
  });

  it('types one character per box the page asks for', async () => {
    const boxes = renderMaskedForm(32, [2, 3, 5, 8, 14]);

    const result = await autofill(await buildMessage());

    expect(result.status).toBe('ok');
    expect([2, 3, 5, 8, 14].map(position => boxes[position].value)).toEqual(['c', 'd', 'f', 'i', '6']);
    expect(boxes.filter(box => box.disabled).every(box => box.value === '')).toBe(true);
    expect(boxes.every(box => box.value.length <= 1)).toBe(true);
  });

  it('sends no characters and fills nothing when the page asks for a character beyond the end of the password', async () => {
    const boxes = renderMaskedForm(32, [1, 4, 20]);

    const message = await buildMessage({ password: 'short-pass' });
    const result = await autofill(message);

    expect(JSON.parse(message.maskedPassword)).toEqual({ groups: [] });
    expect(result.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(boxes.every(box => box.value === '')).toBe(true);
  });

  it('fills nothing when the page changed its row after the check', async () => {
    renderMaskedForm(32, [2, 3, 5]);

    const message = await buildMessage();
    const boxes = renderMaskedForm(32, [2, 3, 6]);
    const result = await autofill(message);

    expect(result.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(boxes.every(box => box.value === '')).toBe(true);
  });

  it('fills nothing from a whole password: masked password fields take only approved characters', async () => {
    const boxes = renderMaskedForm(32, [2, 3, 5]);

    const result = await autofill({ password: PASSWORD, noUsername: true, cryptoAvailable: false, iframePermissionGranted: true });

    expect(result.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(boxes.every(box => box.value === '')).toBe(true);
  });

  it('fills a password split into boxes only when its length matches the number of boxes', async () => {
    document.body.innerHTML = `<form>${Array.from({ length: 6 }, (_, index) => `<input type="password" name="pin${index}" maxlength="1">`).join('')}</form>`;
    const boxes = Array.from(document.querySelectorAll('input'));

    const mismatch = await autofill(await buildMessage({ password: '1234' }));

    expect(mismatch.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(boxes.every(box => box.value === '')).toBe(true);

    const match = await autofill(await buildMessage({ password: '482916' }));

    expect(match.status).toBe('ok');
    expect(boxes.map(box => box.value).join('')).toBe('482916');
  });

  it('reports no group and fills nothing when the numbering of the boxes contradicts their order', async () => {
    document.body.innerHTML = `<form>${[10, 11, 14, 17].map(position => `
      <label for="char-${position}">Znak nr ${position}</label><input type="password" id="char-${position}" maxlength="1">
    `).join('')}</form>`;
    const boxes = Array.from(document.querySelectorAll('input'));

    expect(checkAutofillInputs().maskedPasswordGroups).toEqual([]);

    const result = await autofill(await buildMessage({ password: 'abcdefghijklmnopqrstuvwxyz' }));

    expect(result.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(boxes.every(box => box.value === '')).toBe(true);
  });

  it('still fills a username field shown next to the masked password', async () => {
    const boxes = renderMaskedForm(20, [0, 1, 4, 9], '<input type="text" name="login" autocomplete="username">');

    const result = await autofill(await buildMessage({ username: 'qwerty1234', noUsername: false }));

    expect(result.status).toBe('ok');
    expect(document.querySelector('input[name="login"]').value).toBe('qwerty1234');
    expect([0, 1, 4, 9].map(position => boxes[position].value)).toEqual(['A', 'b', 'e', 'j']);
  });

  it('keeps the whole password when the page also has a regular password field', async () => {
    document.body.innerHTML = `
      <form><input type="text" name="user"><input type="password" name="password"></form>
      <form>${Array.from({ length: 8 }, (_, index) => `<input type="password" name="masked${index}" maxlength="1"${[1, 3].includes(index) ? '' : ' disabled'}>`).join('')}</form>
    `;

    const message = await buildMessage({ username: 'user', noUsername: false });
    const result = await autofill(message);

    expect(message.password).toBe(PASSWORD);
    expect(result.status).toBe('ok');
    expect(document.querySelector('input[name="password"]').value).toBe(PASSWORD);
    expect(document.querySelector('input[name="masked1"]').value).toBe('b');
    expect(document.querySelector('input[name="masked3"]').value).toBe('d');
  });

  it('leaves a message for a page without masked password fields unchanged', async () => {
    document.body.innerHTML = '<form><input type="text" name="user"><input type="password" name="password"></form>';

    const message = await buildMessage();

    expect(message.password).toBe(PASSWORD);
    expect(message.maskedPassword).toBeUndefined();
  });
});

describe('autofill and maxlength', () => {
  it('does not write a password longer than the field allows', async () => {
    document.body.innerHTML = '<form><input type="text" name="username"><input type="password" name="password" maxlength="8"></form>';

    const result = await autofill(await buildMessage({ username: 'user', noUsername: false }));

    expect(result.status).toBe('error');
    expect(result.code).toBe(AUTOFILL_RESULT_CODES.PASSWORD_NOT_FILLED);
    expect(document.querySelector('input[name="password"]').value).toBe('');
  });

  it('fills a password that fits the maxlength', async () => {
    document.body.innerHTML = '<form><input type="text" name="username"><input type="password" name="password" maxlength="15"></form>';

    const result = await autofill(await buildMessage({ username: 'user', noUsername: false }));

    expect(result.status).toBe('ok');
    expect(document.querySelector('input[name="password"]').value).toBe(PASSWORD);
  });

  it('does not write a username longer than the field allows', async () => {
    document.body.innerHTML = '<form><input type="text" name="username" maxlength="4"><input type="password" name="password"></form>';

    await autofill(await buildMessage({ username: 'longer-user', noUsername: false }));

    expect(document.querySelector('input[name="username"]').value).toBe('');
    expect(document.querySelector('input[name="password"]').value).toBe(PASSWORD);
  });
});
