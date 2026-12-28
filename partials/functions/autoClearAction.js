// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import clearClipboardByDigest from './clearClipboardByDigest';

/**
* Function to handle auto-clear actions: clears the clipboard when it still holds the copied value, told by its salted digest.
* @async
* @param {Object} request - The request object with the salt and digest of the copied value.
* @return {Promise<Object>} The status: OK when the clipboard was checked, ERROR when it could not be read or written.
*/
const autoClearAction = async request => {
  const checked = await clearClipboardByDigest(request?.salt, request?.digest);

  return { status: checked ? 'ok' : 'error' };
};

export default autoClearAction;
