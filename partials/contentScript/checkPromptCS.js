// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import injectPromptCSIntoFrames from './injectPromptCSIntoFrames';
import isSavePromptSupported from '@/partials/functions/isSavePromptSupported';

/**
* Checks per tab: the one in progress ({ current }) and the one queued behind it ({ next }). tabs.onActivated,
* tabs.onUpdated and webNavigation can reach checkPromptCS for the same tab at the same moment; running one check
* at a time keeps prompt.js from being injected twice into one document.
* @type {Map<number, { current: Promise<void>, next: Promise<void>|null }>}
*/
const pendingChecks = new Map();

/**
* Injects the prompt content script when the save prompt is enabled.
* @async
* @param {number} tabId - The ID of the tab to check.
* @return {Promise<void>}
*/
const injectPromptCS = async tabId => {
  if (!isSavePromptSupported()) {
    return;
  }

  const storagePrompt = await storage.getItem('local:savePrompt');

  if (!storagePrompt || storagePrompt === 'default' || storagePrompt === 'default_encrypted') {
    await injectPromptCSIntoFrames(tabId);
  }
};

/**
* Checks if the prompt content script is injected, and injects it if not. Skipped where the save prompt is unsupported
* (Safari older than 18.4). A call that arrives while a check of the tab is in progress gets one more check after it
* (shared by all such calls): the check in progress read the frames of the tab earlier, so a frame parsed since then
* (an iframe of a page that is still loading) would be missed.
* @param {number} tabId - The ID of the tab to check.
* @return {Promise<void>}
*/
const checkPromptCS = tabId => {
  const pending = pendingChecks.get(tabId);

  if (pending) {
    if (!pending.next) {
      pending.next = pending.current.catch(() => {}).then(() => checkPromptCS(tabId));
    }

    return pending.next;
  }

  const entry = { current: null, next: null };

  entry.current = injectPromptCS(tabId).finally(() => {
    pendingChecks.delete(tabId);
  });

  pendingChecks.set(tabId, entry);

  return entry.current;
};

export default checkPromptCS;
