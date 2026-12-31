// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Enter pressed by the user in a login field submits the form; the pending values are flushed to the background then.

import { describe, it, expect } from 'vitest';
import isSubmitKeydown from './isSubmitKeydown';

const make = html => {
  document.body.innerHTML = html;
};

const enterOn = (target, extra = {}) => ({ key: 'Enter', isComposing: false, isTrusted: true, target, ...extra });

describe('isSubmitKeydown', () => {
  it('matches Enter in a password field', () => {
    make('<input type="password">');

    expect(isSubmitKeydown(enterOn(document.querySelector('input')), [])).toBe(true);
  });

  it('matches Enter in a tracked username field', () => {
    make('<input type="text" twofas-pass-id="u1">');

    expect(isSubmitKeydown(enterOn(document.querySelector('input')), [])).toBe(true);
  });

  it('matches Enter in any field of a form with a password', () => {
    make('<form><input type="text" id="t"><input type="password"></form>');

    expect(isSubmitKeydown(enterOn(document.getElementById('t')), [])).toBe(true);
  });

  it('ignores Enter in an unrelated field', () => {
    make('<form><input type="search" id="s"></form>');

    expect(isSubmitKeydown(enterOn(document.getElementById('s')), [])).toBe(false);
  });

  it('ignores other keys and Enter while composing text', () => {
    make('<input type="password">');
    const input = document.querySelector('input');

    expect(isSubmitKeydown(enterOn(input, { key: 'a' }), [])).toBe(false);
    expect(isSubmitKeydown(enterOn(input, { isComposing: true }), [])).toBe(false);
  });

  it('ignores Enter the page dispatched from a script', () => {
    make('<input type="password">');

    expect(isSubmitKeydown(enterOn(document.querySelector('input'), { isTrusted: false }), [])).toBe(false);
  });

  // A control that is a button only by its role (Facebook and Instagram: div role="button") gets no click event from
  // the keyboard: the page submits from the keydown itself, so the keydown is the only sign of the submit.
  describe('keyboard activation of a role="button" control', () => {
    it('matches Enter and Space on a focused role="button" element', () => {
      make('<form><input type="password"><div role="button" tabindex="0" id="b"><span>Log in</span></div></form>');
      const button = document.getElementById('b');

      expect(isSubmitKeydown(enterOn(button), [])).toBe(true);
      expect(isSubmitKeydown(enterOn(button, { key: ' ' }), [])).toBe(true);
    });

    it('matches the key pressed on content inside the control', () => {
      make('<div role="button" tabindex="0"><span id="s" tabindex="0">Log in</span></div>');

      expect(isSubmitKeydown(enterOn(document.getElementById('s')), [])).toBe(true);
    });

    it('leaves native controls to their click event', () => {
      make('<form><input type="password"><button id="b">Log in</button><button role="button" id="r">Log in</button><a href="/x" role="button" id="a">Log in</a></form>');

      ['b', 'r', 'a'].forEach(id => {
        expect(isSubmitKeydown(enterOn(document.getElementById(id)), [])).toBe(false);
      });
    });

    it('ignores other keys, a held key and a key the page dispatched from a script', () => {
      make('<div role="button" tabindex="0" id="b">Log in</div>');
      const button = document.getElementById('b');

      expect(isSubmitKeydown(enterOn(button, { key: 'Tab' }), [])).toBe(false);
      expect(isSubmitKeydown(enterOn(button, { repeat: true }), [])).toBe(false);
      expect(isSubmitKeydown(enterOn(button, { isTrusted: false }), [])).toBe(false);
    });

    it('ignores Space in a field and Enter on an element that is no control', () => {
      make('<input type="password"><div tabindex="0" id="d">text</div>');

      expect(isSubmitKeydown(enterOn(document.querySelector('input'), { key: ' ' }), [])).toBe(false);
      expect(isSubmitKeydown(enterOn(document.getElementById('d')), [])).toBe(false);
    });
  });

  it('reads the field from the composed path (open shadow root)', () => {
    make('<div id="host"></div>');
    const root = document.getElementById('host').attachShadow({ mode: 'open' });
    root.innerHTML = '<input type="password">';
    const input = root.querySelector('input');

    expect(isSubmitKeydown(enterOn(document.getElementById('host'), { composedPath: () => [input] }), [])).toBe(true);
  });
});
