// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { decryptValueFromTransmission } from '@/partials/functions';

/**
* Unwraps an autofill password — and the characters for masked password fields (maskedPassword) — that were kept
* encrypted with the local key while they sat in session storage (finding #5). When the target page lacks
* crypto.subtle the content script cannot decrypt the values itself, so they must be handed over as plaintext — this
* restores them just before transmission. When the page can decrypt (cryptoAvailable), the values stay encrypted and
* are forwarded untouched, so this is a no-op.
* Mutates actionData in place: replaces the values with plaintext and drops the markers.
* @async
* @param {Object} actionData - The autofill action data loaded from session storage.
* @return {Promise<{status: string}>} 'ok' when nothing was needed or the unwrap succeeded, 'error' otherwise.
*/
const restoreActionDataPassword = async actionData => {
  if (actionData?.passwordEncryptedAtRest) {
    const result = await decryptValueFromTransmission(actionData.password);

    if (result.status !== 'ok') {
      return { status: 'error' };
    }

    actionData.password = result.data;
    delete actionData.passwordEncryptedAtRest;
  }

  if (actionData?.maskedPasswordEncryptedAtRest) {
    const result = await decryptValueFromTransmission(actionData.maskedPassword);

    if (result.status !== 'ok') {
      return { status: 'error' };
    }

    actionData.maskedPassword = result.data;
    delete actionData.maskedPasswordEncryptedAtRest;
  }

  return { status: 'ok' };
};

export default restoreActionDataPassword;
