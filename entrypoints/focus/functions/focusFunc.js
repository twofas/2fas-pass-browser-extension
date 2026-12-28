// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/** 
* Function to handle focus events.
* @async
* @return {Promise<void>} A promise that resolves when the message is sent.
*/
const focusFunc = async () => {
  await browser.runtime.sendMessage({
    action: REQUEST_ACTIONS.TAB_FOCUS,
    target: REQUEST_TARGETS.BACKGROUND
  });
};

export default focusFunc;
