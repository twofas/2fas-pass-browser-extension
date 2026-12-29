// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Tells whether the popup was opened by the background in a separate window
* (`popup.html#<path>?newWindow`, see openPopupWindowInNewWindow).
* @param {string} hash - The location hash the popup started with.
* @return {boolean} True for a separate window.
*/
const isNewWindowHash = hash => typeof hash === 'string' && hash.endsWith('?newWindow');

export default isNewWindowHash;
