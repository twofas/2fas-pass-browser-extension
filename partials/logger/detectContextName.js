// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const EXTENSION_PROTOCOLS = /* @__PURE__ */ new Set(['chrome-extension:', 'moz-extension:', 'safari-web-extension:']);
const PAGE_CONTEXTS = /* @__PURE__ */ Object.freeze(['popup', 'install', 'prompt', 'focus', 'devpanel', 'share', 'background']);

/**
* Names the context a log entry comes from. Chromium runs the background as a service worker (no DOM);
* Safari and Firefox run it as a generated background page (`_generated_background_page.html`).
* @param {Object} [env] - The environment to inspect.
* @param {boolean} [env.hasDom] - Whether `window` and `document` exist.
* @param {string} [env.protocol] - The protocol of the current location.
* @param {string} [env.pathname] - The path of the current location.
* @return {string} One of LOGGER_CONSTANTS.CONTEXT_NAMES.
*/
const detectContextName = ({
  hasDom = typeof window !== 'undefined' && typeof document !== 'undefined',
  protocol = (typeof location !== 'undefined' && location.protocol) || '',
  pathname = (typeof location !== 'undefined' && location.pathname) || ''
} = {}) => {
  if (!hasDom) {
    return 'background';
  }

  if (!EXTENSION_PROTOCOLS.has(protocol)) {
    return 'content';
  }

  return PAGE_CONTEXTS.find(name => pathname.includes(name)) ?? 'extension-page';
};

export default detectContextName;
