// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

let registeredTabsInputData = null;

/**
* Function to make the values typed in the tabs (kept in memory by the background for the save prompt) reachable
* from background code that gets no reference to them. A message cannot be used for that: runtime.sendMessage never
* reaches the listener of the context that sent it.
* @param {Object} tabsInputData - The in-memory input data for all tabs.
* @return {void}
*/
export const registerTabsInputData = tabsInputData => {
  registeredTabsInputData = tabsInputData;
};

/**
* Function to forget the values typed in a tab, after the extension filled the form itself: what the user typed
* before the fill (a wrong password) must not come back as a proposal to update the login.
* @param {number} tabId - The tab ID.
* @return {boolean} True when the values of the tab were dropped.
*/
export const forgetTabInputData = tabId => {
  if (!registeredTabsInputData || tabId === undefined || tabId === null) {
    return false;
  }

  registeredTabsInputData[tabId] = {};

  return true;
};
