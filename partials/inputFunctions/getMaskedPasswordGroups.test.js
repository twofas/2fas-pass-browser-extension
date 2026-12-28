// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import getMaskedPasswordGroups, { getMaskedPasswordBoxes } from './getMaskedPasswordGroups';

beforeAll(() => {
  if (typeof globalThis.CSS === 'undefined' || typeof globalThis.CSS.escape !== 'function') {
    globalThis.CSS = globalThis.CSS || {};
    globalThis.CSS.escape = value => String(value).replace(/[^a-zA-Z0-9_-]/g, char => `\\${char}`);
  }
});

afterEach(() => {
  document.body.innerHTML = '';
});

/**
* Builds a row of boxes; the ones at the given 0-based positions are enabled, the others disabled.
* @param {number} count - Number of boxes.
* @param {number[]} enabled - Enabled positions.
* @param {function(number, boolean): string} renderBox - Returns the HTML of one box.
* @return {string} The HTML.
*/
const row = (count, enabled, renderBox) => Array.from({ length: count }, (_, index) => renderBox(index, enabled.includes(index))).join('');

const requiredSummary = group => group.required.map(({ input, position }) => [input.getAttribute('name') || input.id, position]);

/**
* Gives every input a rendered size, which jsdom does not compute.
* @param {Element|ShadowRoot} root - The root to look in.
* @param {number} width - The width in CSS pixels.
* @return {void}
*/
const setBoxWidth = (root, width) => {
  root.querySelectorAll('input').forEach(input => {
    input.getBoundingClientRect = () => ({ width, height: 40, top: 0, left: 0, right: width, bottom: 40, x: 0, y: 0 });
  });
};

describe('getMaskedPasswordGroups', () => {
  it('reads an ING-like row in a shadow root: no maxlength, narrow boxes, 0-based names and 1-based labels', () => {
    const host = document.createElement('ing-input-masked-password');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    shadowRoot.innerHTML = `<form>${row(32, [2, 3, 5, 8, 17], (index, isEnabled) => `
      <label for="ing-box-${index}a">Wpisz ${index + 1}. znak hasła</label>
      <input type="password" id="ing-box-${index}a" name="password-${index}" autocomplete="current-password" class="form-control"${isEnabled ? '' : ' disabled'}>
    `)}</form>`;
    setBoxWidth(shadowRoot, 30);

    const groups = getMaskedPasswordGroups([shadowRoot]);

    expect(groups).toHaveLength(1);
    expect(groups[0].valid).toBe(true);
    expect(groups[0].inputs).toHaveLength(32);
    expect(requiredSummary(groups[0])).toEqual([['password-2', 2], ['password-3', 3], ['password-5', 5], ['password-8', 8], ['password-17', 17]]);
  });

  it('skips the Alior-like trap fields placed around the boxes', () => {
    document.body.innerHTML = `<div class="js-password-masked-fields">${row(24, [0, 3, 6], (index, isEnabled) => `
      <div class="masked-input-wrapper">
        ${isEnabled ? '<input type="password" tabindex="-1" class="visually-hidden">' : ''}
        <input type="password" name="masked[${index + 1}]" title="Wprowadź znak hasła." maxlength="1" autocomplete="off"${isEnabled ? '' : ' disabled'}>
        ${isEnabled ? '<input type="password" tabindex="-1" class="visually-hidden">' : ''}
        <label>${index + 1}</label>
      </div>
    `)}</div><input type="text" name="extra-input-179578444">`;
    setBoxWidth(document.body, 31);

    const groups = getMaskedPasswordGroups([]);

    expect(groups).toHaveLength(1);
    expect(groups[0].valid).toBe(true);
    expect(groups[0].inputs).toHaveLength(24);
    expect(groups[0].inputs.every(input => input.getAttribute('tabindex') !== '-1')).toBe(true);
    expect(requiredSummary(groups[0])).toEqual([['masked[1]', 0], ['masked[4]', 3], ['masked[7]', 6]]);
  });

  it('reads a VeloBank-like row next to a disabled login field', () => {
    document.body.innerHTML = `<form><input type="text" name="login" value="qwerty1234" disabled>${row(20, [0, 1, 3, 4, 5, 9, 13], (index, isEnabled) => `
      <label aria-label="Wpisz ${index + 1} znak hasła"><input id="password-masked-input-${index}" name="maskedPassword${index}" type="password" maxlength="1" autocomplete="off"${isEnabled ? '' : ' disabled'}></label>
    `)}</form>`;

    const groups = getMaskedPasswordGroups([]);

    expect(groups).toHaveLength(1);
    expect(groups[0].valid).toBe(true);
    expect(groups[0].required.map(({ position }) => position)).toEqual([0, 1, 3, 4, 5, 9, 13]);
  });

  it('reads a BNP-like row where only the boxes asked for have a name and every box has a 1-based placeholder', () => {
    document.body.innerHTML = `<bnp-masked-password-input><div class="input-row">${row(30, [0, 1, 2, 3, 4, 10, 12, 14, 15], (index, isEnabled) => `
      <input required type="password" maxlength="1" autocomplete="off" placeholder="${index + 1}"${isEnabled ? ` name="repeat-end-${index}"` : ' disabled'}>
    `)}</div></bnp-masked-password-input>`;

    const groups = getMaskedPasswordGroups([]);

    expect(groups).toHaveLength(1);
    expect(groups[0].valid).toBe(true);
    expect(groups[0].required.map(({ position }) => position)).toEqual([0, 1, 2, 3, 4, 10, 12, 14, 15]);
  });

  it('reads a Pekao-like row with random ids ending in the position and autocomplete="new-password"', () => {
    const uuid = 'e9925131-a6d4-41b8-3952-fd9c84ffebcf';

    document.body.innerHTML = `<pekao-masked-input-field id="password">${row(16, [0, 3, 4, 6, 8, 10, 12], (index, isEnabled) => `
      <div class="masked-input-wrapper">
        <label class="visually-hidden" for="${uuid}-${index}">Wprowadź znak numer ${index + 1}</label>
        <input maxlength="1" id="${uuid}-${index}" type="password" autocomplete="new-password"${isEnabled ? '' : ' disabled'}>
      </div>
    `)}</pekao-masked-input-field>`;

    const groups = getMaskedPasswordGroups([]);

    expect(groups).toHaveLength(1);
    expect(groups[0].valid).toBe(true);
    expect(groups[0].required.map(({ position }) => position)).toEqual([0, 3, 4, 6, 8, 10, 12]);
  });

  it('treats a row with every box enabled as a password split into boxes', () => {
    document.body.innerHTML = `<form>${row(6, [0, 1, 2, 3, 4, 5], index => `<input type="password" name="pin${index}" maxlength="1">`)}</form>`;

    const [group] = getMaskedPasswordGroups([]);

    expect(group.valid).toBe(true);
    expect(group.required).toHaveLength(6);
    expect(group.required.map(({ position }) => position)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('rejects a row whose own numbering contradicts the order of the boxes', () => {
    document.body.innerHTML = `<form>${[10, 11, 14, 17].map(position => `
      <label for="char-${position}">Znak nr ${position}</label><input type="password" id="char-${position}" maxlength="1">
    `).join('')}</form>`;

    const [group] = getMaskedPasswordGroups([]);

    expect(group.valid).toBe(false);
  });

  it('ignores numbers inside random ids', () => {
    const ids = ['a1b2c3d4ef56', 'b9c8d7e6fa12', 'c0d1e2f3ab34', 'd5e6f7a8bc78'];

    document.body.innerHTML = `<form>${ids.map(id => `<input type="password" id="${id}" maxlength="1">`).join('')}</form>`;

    const [group] = getMaskedPasswordGroups([]);

    expect(group.valid).toBe(true);
  });

  it('does not treat regular login, sign-up or one-time code fields as a masked password', () => {
    document.body.innerHTML = `
      <form><input type="text" name="user"><input type="password" name="password"></form>
      <form><input type="password" name="new"><input type="password" name="confirm"></form>
      <form>${row(6, [0, 1, 2, 3, 4, 5], index => `<input type="password" name="otp${index}" maxlength="1" autocomplete="one-time-code">`)}</form>
      <form>${row(3, [0, 1, 2], index => `<input type="password" name="short${index}" maxlength="1">`)}</form>
    `;

    expect(getMaskedPasswordGroups([])).toEqual([]);
  });

  it('does not count wide boxes without a maxlength as one-character boxes', () => {
    document.body.innerHTML = `<form>${row(5, [0, 1, 2, 3, 4], index => `<input type="password" name="password-${index}">`)}</form>`;
    setBoxWidth(document.body, 200);

    expect(getMaskedPasswordGroups([])).toEqual([]);
  });

  it('returns the boxes of every group, the disabled ones too', () => {
    document.body.innerHTML = `<form>${row(8, [1, 5], (index, isEnabled) => `<input type="password" name="masked${index}" maxlength="1"${isEnabled ? '' : ' disabled'}>`)}</form>`;

    expect(getMaskedPasswordBoxes([]).size).toBe(8);
  });
});

describe('getMaskedPasswordGroups — boxes the page does not render', () => {
  /**
  * Gives every input the browser's checkVisibility(), which jsdom lacks: false for the inputs marked data-hidden.
  * @return {void}
  */
  const stubCheckVisibility = () => {
    document.querySelectorAll('input').forEach(input => {
      input.checkVisibility = () => !input.hasAttribute('data-hidden');
    });
  };

  const numberedRow = (enabled, numberOf = index => index + 1) => row(8, enabled, (index, isEnabled) => `<input type="password" maxlength="1" name="pass-${numberOf(index)}"${isEnabled ? '' : ' disabled'}>`);

  it('does not trust a row with a hidden disabled box before boxes numbered from 1: every position would be one too late', () => {
    document.body.innerHTML = `<form><input type="password" maxlength="1" disabled data-hidden>${numberedRow([1, 4])}</form>`;
    stubCheckVisibility();

    const [group] = getMaskedPasswordGroups([]);

    expect(group.valid).toBe(false);
  });

  it('does not trust a row with a hidden box and no numbering at all', () => {
    document.body.innerHTML = `<form><input type="password" maxlength="1" disabled data-hidden>${row(8, [1, 4], (index, isEnabled) => `<input type="password" maxlength="1"${isEnabled ? '' : ' disabled'}>`)}</form>`;
    stubCheckVisibility();

    expect(getMaskedPasswordGroups([])[0].valid).toBe(false);
  });

  it('does not trust a row with a hidden enabled box or a hidden box after the row', () => {
    document.body.innerHTML = `<form><input type="password" maxlength="1" data-hidden>${numberedRow([1, 4])}</form>`;
    stubCheckVisibility();

    expect(getMaskedPasswordGroups([])[0].valid).toBe(false);

    document.body.innerHTML = `<form>${numberedRow([1, 4])}<input type="password" maxlength="1" disabled data-hidden></form>`;
    stubCheckVisibility();

    expect(getMaskedPasswordGroups([])[0].valid).toBe(false);
  });

  it('still keeps the boxes of such a row away from the regular password fill', () => {
    document.body.innerHTML = `<form><input type="password" maxlength="1" disabled data-hidden>${numberedRow([1, 4])}</form>`;
    stubCheckVisibility();

    expect(getMaskedPasswordBoxes([]).size).toBe(9);
  });

  it('trusts a row whose boxes are rendered but have no height until focused', () => {
    document.body.innerHTML = `<form>${numberedRow([1, 4])}</form>`;
    stubCheckVisibility();
    document.querySelectorAll('input').forEach(input => {
      input.getBoundingClientRect = () => ({ width: 30, height: 0, top: 0, left: 0, right: 30, bottom: 0, x: 0, y: 0 });
    });

    const [group] = getMaskedPasswordGroups([]);

    expect(group.valid).toBe(true);
    expect(group.required.map(({ position }) => position)).toEqual([1, 4]);
  });
});

