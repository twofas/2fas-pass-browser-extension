// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { SAVE_PROMPT_ACTION_TTL_MS } from './savePromptActionDisplay';

/**
* How often the tab is checked while its document is being parsed.
* @type {number}
*/
const DEFAULT_STEP = 25; // milliseconds

/**
* Function to read document.readyState of the page of a tab.
* @async
* @param {number} tabId - The ID of the tab.
* @return {Promise<string|null>} The ready state, or null when the page cannot be asked.
*/
const readDocumentState = async tabId => {
  try {
    const results = await browser.scripting.executeScript({
      target: { tabId },
      func: () => document.readyState,
      injectImmediately: true
    });

    return results?.[0]?.result || null;
  } catch {
    return null;
  }
};

/**
* Function to wait until the document of a tab is parsed, so the save prompt can be shown in it. The tab status is not
* enough: a tab stays "loading" until its last resource has loaded, and a slow image, ad or tracker would hold the
* prompt back for that long. Where the page cannot be asked (a document being replaced, a restricted page), the tab
* status decides as before.
* @async
* @param {number} tabId - The ID of the tab.
* @param {Object} [options] - Optional timing overrides.
* @param {number} [options.step=25] - Polling interval in milliseconds.
* @param {number} [options.maxWait] - Total time to wait in milliseconds; the time to live of a save prompt action by default.
* @return {Promise<Object|null>} The tab as last read, or null when the tab is gone.
*/
const waitForTabDocumentParsed = async (tabId, options = {}) => {
  const step = typeof options.step === 'number' ? options.step : DEFAULT_STEP;
  const maxWait = typeof options.maxWait === 'number' ? options.maxWait : SAVE_PROMPT_ACTION_TTL_MS;
  const start = Date.now();

  for (;;) {
    let tab;

    try {
      tab = await browser.tabs.get(tabId);
    } catch {
      return null;
    }

    if (tab?.status === 'complete') {
      return tab;
    }

    const state = await readDocumentState(tabId);

    if (state === 'interactive' || state === 'complete' || Date.now() - start >= maxWait) {
      return tab;
    }

    await new Promise(resolve => setTimeout(resolve, step));
  }
};

export default waitForTabDocumentParsed;
