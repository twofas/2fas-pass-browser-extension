// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The background asks a frame whether prompt.js runs there before injecting it, but prompt.js answers only once its
// start-up finished (it first asks the background for the settings). A second check made meanwhile injects it again:
// two instances would capture and send every value twice. The second instance must stop at once.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/partials/functions/isVisible', () => ({ default: () => true }));
vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));

import promptContentScript from '../prompt.content';
import { PROMPT_INSTANCE_KEY } from './promptInstance';

/**
* Collects the PROMPT_INPUT messages sent to the background.
* @return {Object[]} The data of the messages.
*/
const sentInputs = () => browser.runtime.sendMessage.mock.calls
  .map(([message]) => message)
  .filter(message => message?.action === REQUEST_ACTIONS.PROMPT_INPUT)
  .map(message => message.data);

/**
* Types a value into an input the way the page sees it.
* @param {HTMLInputElement} input - The input.
* @param {string} value - The value.
* @return {void}
*/
const typeInto = (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
};

/**
* Creates a content script context the way WXT reports it.
* @return {Object} The context; set its isInvalid to true to invalidate it.
*/
const createCtx = () => ({
  isInvalid: false,
  get isValid () {
    return !this.isInvalid;
  }
});

describe('prompt.content — injected twice into one document', () => {
  let addListener;

  beforeEach(() => {
    delete globalThis[PROMPT_INSTANCE_KEY];
    document.body.innerHTML = '<form><input type="text" name="email" autocomplete="username" id="u"><input type="password" name="password" id="p"><button type="submit">Sign in</button></form>';
    addListener = vi.spyOn(browser.runtime.onMessage, 'addListener');
    browser.runtime.sendMessage = vi.fn(async message => {
      if (message?.action === REQUEST_ACTIONS.GET_SAVE_PROMPT) {
        return { status: 'ok', data: 'default', eligible: true };
      }

      if (message?.action === REQUEST_ACTIONS.GET_LOCAL_KEY) {
        return { status: 'error' };
      }

      return { status: 'ok' };
    });
  });

  afterEach(() => {
    delete globalThis[PROMPT_INSTANCE_KEY];
    vi.restoreAllMocks();
  });

  it('starts only once when the second injection comes while the first one is still starting', async () => {
    await Promise.all([promptContentScript.main(createCtx()), promptContentScript.main(createCtx())]);

    expect(addListener).toHaveBeenCalledTimes(1);

    browser.runtime.sendMessage.mockClear();
    typeInto(document.getElementById('p'), 'Only-once-1!');

    await vi.waitFor(() => expect(sentInputs()).toHaveLength(1), { timeout: 1000 });
    await new Promise(resolve => setTimeout(resolve, 250));

    expect(sentInputs()).toHaveLength(1);
  });

  it('starts again when the instance that ran before lost its extension context', async () => {
    const first = createCtx();

    await promptContentScript.main(first);
    first.isInvalid = true;
    await promptContentScript.main(createCtx());

    expect(addListener).toHaveBeenCalledTimes(2);
  });
});
