// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to check whether a message was sent by a page of this extension (popup, install page, popup in a separate
* window), not by a content script. A content script runs inside a web page's process, so actions that start requests to
* the mobile app, reset the extension or open pages must not accept it as a sender. The browser fills the sender: an
* extension page reports its own URL, a content script the URL of the frame it runs in and always a tab.
* @param {Object} sender - The sender of the runtime message.
* @return {boolean} True when the sender is a page of this extension.
*/
const isExtensionPageSender = sender => {
  if (!sender || sender.id !== browser.runtime.id) {
    return false;
  }

  if (typeof sender.url === 'string' && sender.url.length > 0) {
    return sender.url.startsWith(browser.runtime.getURL('/'));
  }

  return !sender.tab;
};

export default isExtensionPageSender;
