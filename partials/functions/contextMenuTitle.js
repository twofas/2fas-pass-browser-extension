// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to prepare a context menu item title for the browser. Safari reads a single ampersand as a shortcut
* marker and removes it from the title; a doubled ampersand is shown as one.
* @param {string} title - The title to show.
* @return {string} The title to pass to the context menu API.
*/
const contextMenuTitle = title => {
  if (import.meta.env.BROWSER !== 'safari') {
    return title;
  }

  return title.replaceAll('&', '&&');
};

export default contextMenuTitle;
