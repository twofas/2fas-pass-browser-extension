// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const KEPT_KEYS = /* @__PURE__ */ Object.freeze(['session:autoClearClipboardDigest', 'session:autoClearActions']);

/**
* Function to clear the session storage when the extension is locked. The pending clipboard auto clear survives: it is
* only a salted digest of the copied value, and without it a value copied before the lock would stay in the clipboard.
* @async
* @return {Promise<void>} A promise that resolves when the session storage is cleared.
*/
const clearSessionOnLock = async () => {
  const keptValues = await Promise.all(KEPT_KEYS.map(key => storage.getItem(key).catch(() => null)));

  await browser.storage.session.clear();

  await Promise.all(KEPT_KEYS.map((key, index) => {
    const value = keptValues[index];

    if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) {
      return null;
    }

    return storage.setItem(key, value).catch(() => {});
  }));
};

export default clearSessionOnLock;
