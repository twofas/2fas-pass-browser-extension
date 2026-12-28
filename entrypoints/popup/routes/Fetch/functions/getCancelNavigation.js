// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to decide where the popup goes after the user cancels a request on the fetch view.
* @param {Object|null} state - The navigation state the fetch view was opened with.
* @param {boolean} connectionFailed - True when the fetch ended with a connection error.
* @return {{to: string|number, options: Object|undefined}} The arguments for navigate().
*/
const getCancelNavigation = (state, connectionFailed) => {
  if (state?.from === 'contextMenu' || state?.from === 'shortcut' || state?.from === 'savePrompt' || state?.from === 'share-import') {
    return { to: '/', options: undefined };
  }

  if (state?.from === 'add-new' && state?.originalData && state?.model) {
    return { to: `/add-new/${state.model}`, options: { state: { data: state.originalData, from: 'fetch' } } };
  }

  // No state: the details view keeps what the user was editing (item, edit flags and typed values stay together in
  // the popup state), the same as after the request is declined in the mobile app.
  if (state?.from === 'details' && state?.data) {
    return { to: `/details/${state.data.deviceId}/${state.data.vaultId}/${state.data.itemId}`, options: undefined };
  }

  return { to: connectionFailed ? '/' : -1, options: undefined };
};

export default getCancelNavigation;
