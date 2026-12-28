// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getSecretDigest from './getSecretDigest';

/**
* Function to clear the clipboard when it still holds the value copied from the extension. The value itself is not known
* here: the clipboard text is compared through its salted digest (getSecretDigest) with the digest taken at copy time.
* @async
* @param {string} salt - The salt stored at copy time.
* @param {string} digest - The digest of the copied value stored at copy time.
* @return {Promise<boolean>} True when the clipboard was checked (cleared, or left alone because it holds something else),
* false when it could not be read, compared or written, so the check should run again.
*/
const clearClipboardByDigest = async (salt, digest) => {
  // A page that is not a secure context (http) has no Web Crypto: it cannot compare, so another page or the popup must.
  if (typeof crypto?.subtle?.digest !== 'function') {
    return false;
  }

  let clipboardValue;

  try {
    clipboardValue = await navigator.clipboard.readText();
  } catch {
    return false;
  }

  const clipboardDigest = await getSecretDigest(clipboardValue, salt);
  clipboardValue = null;

  if (!clipboardDigest || clipboardDigest !== digest) {
    return true;
  }

  try {
    await navigator.clipboard.writeText('');
  } catch {
    return false;
  }

  return true;
};

export default clearClipboardByDigest;
