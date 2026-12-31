// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Name of the global (of the extension's isolated world in the frame) that holds the context of the running prompt.js.
* @type {string}
*/
export const PROMPT_INSTANCE_KEY = 'twofasPassPromptInstance';

/**
* Function to claim the document for one instance of prompt.js. The background asks a frame whether prompt.js runs
* there before injecting it, but prompt.js answers only after its start-up (it first asks the background for the
* settings), so a check made meanwhile injects it a second time. The claim is taken synchronously, before any await.
* An instance whose extension context is gone (the extension was reloaded or updated) no longer counts.
* @param {Object} ctx - The content script context of the instance.
* @return {boolean} True when the instance may run, false when another one already runs in the document.
*/
const claimPromptInstance = ctx => {
  const running = globalThis[PROMPT_INSTANCE_KEY];

  if (running && running !== ctx && running.isValid === true) {
    return false;
  }

  globalThis[PROMPT_INSTANCE_KEY] = ctx;

  return true;
};

export default claimPromptInstance;
