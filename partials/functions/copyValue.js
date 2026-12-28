// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import AUTO_CLEAR_CLIPBOARD_ALARM from '@/constants/AUTO_CLEAR_CLIPBOARD_ALARM';
import getSecretDigest, { createSecretSalt } from './getSecretDigest';

const DIGEST_KEY = 'session:autoClearClipboardDigest';

/**
* Function to drop the pending clipboard auto clear: its alarm and the digest kept for it.
* @async
* @return {Promise<void>}
*/
const dropPendingAutoClear = async () => {
  try {
    await browser.alarms.clear(AUTO_CLEAR_CLIPBOARD_ALARM);
    await storage.removeItem(DIGEST_KEY);
  } catch {}
};

/**
* Function to copy a value to the clipboard. With the clipboard auto clear on, an alarm is set and a salted digest of the
* exact copied value is kept in the session storage, so the clear can tell later whether the clipboard still holds the value
* without reading it from the item (whose secret may be forgotten by then). Safari has no clipboard auto clear.
* @async
* @param {string} value - The value to copy.
* @return {Promise<boolean|undefined>} True when the auto clear was scheduled, false when it is on but nothing was scheduled.
*/
const copyValue = async value => {
  if (!value || typeof value !== 'string') {
    value = '';
  }

  if (!navigator?.clipboard) {
    throw new Error('Clipboard API not supported');
  }

  try {
    await navigator.clipboard.writeText(value);
  } catch {
    throw new Error('Failed to copy to clipboard');
  }

  if (import.meta.env.BROWSER === 'safari') {
    return;
  }

  const autoClearStorage = await storage.getItem('local:autoClearClipboard');

  if (autoClearStorage) {
    const salt = createSecretSalt();
    const autoClearMinutes = parseInt(autoClearStorage, 10);
    const digest = autoClearStorage === 'default' || !Number.isFinite(autoClearMinutes) ? null : await getSecretDigest(value, salt);

    if (!digest) {
      await dropPendingAutoClear();
      return false;
    }

    try {
      await storage.setItem(DIGEST_KEY, { salt, digest });
      await browser.alarms.create(AUTO_CLEAR_CLIPBOARD_ALARM, { delayInMinutes: autoClearMinutes });
    } catch {
      await dropPendingAutoClear();
      return false;
    }

    return true;
  }
};

export default copyValue;
