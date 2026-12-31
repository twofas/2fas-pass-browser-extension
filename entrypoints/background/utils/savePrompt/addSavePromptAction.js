// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { getPageUrl } from '@/partials/functions';

/**
* Function to add a save prompt action.
* @async
* @param {Object} details - The details of the tab.
* @param {string} serviceTypeData - The type of service.
* @param {Object} values - The values to save.
* @param {Array} savePromptActions - The array of save prompt actions.
* @param {Object} [options] - Additional data.
* @param {boolean} [options.awaitsNextStep=false] - Whether the login goes on with another step (e.g. a one-time code), so
* the prompt is kept for the page that step leads to.
* @return {Promise<void>} A promise that resolves when the action is added.
*/
const addSavePromptAction = async (details, serviceTypeData, values, savePromptActions, options = {}) => {
  if (!details || !serviceTypeData || !values || !savePromptActions) {
    // FUTURE - throw error?
    return;
  }

  const { tabId } = details;
  const { username, password, usernameEncrypted, passwordEncrypted } = values;

  let tabUrl;

  try {
    const tab = await browser.tabs.get(tabId);
    tabUrl = tab?.url;
  } catch {}

  const url = getPageUrl(details, tabUrl);

  // Check if action for this tabId already exists, if it does, remove it
  const existingActionIndex = savePromptActions.findIndex(action => action.tabId === tabId);
  if (existingActionIndex !== -1) {
    savePromptActions.splice(existingActionIndex, 1);
  }

  const action = { tabId, url, tabUrl, username, password, usernameEncrypted: usernameEncrypted || false, passwordEncrypted: passwordEncrypted || false, serviceTypeData, createdAt: Date.now(), awaitsNextStep: options?.awaitsNextStep === true };
  savePromptActions.push(action);
};

export default addSavePromptAction;
