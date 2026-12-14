// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isStorageUnavailableError from './isStorageUnavailableError.js';

/**
* Returns the i18n key of the message shown for an unexpected error.
* @param {*} error - The caught value.
* @return {string} `error_storage_unavailable` when the browser storage failed, otherwise `error_general`.
*/
const getGeneralErrorKey = error => {
  return isStorageUnavailableError(error) ? 'error_storage_unavailable' : 'error_general';
};

export default getGeneralErrorKey;
