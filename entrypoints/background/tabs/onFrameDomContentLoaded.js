// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import isTabIsPopupWindow from './isTabIsPopupWindow';
import checkPromptCS from '@/partials/contentScript/checkPromptCS';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import tabIsInternal from '@/partials/functions/tabIsInternal';
import isFrameSameRootDomain from '../utils/savePrompt/isFrameSameRootDomain';

/**
* Function to inject prompt.js into a same-site iframe of the active tab as soon as its DOM is parsed, whatever the
* state of the tab. The page itself is served by onTabDomContentLoaded. onTabUpdated injects prompt.js only when the
* tab completes, i.e. after every resource has loaded: on a page kept loading by a slow resource a login form in an
* iframe (e.g. a sign-in modal) is usable long before that, and a user who signed in meanwhile had nothing captured.
* @async
* @param {Object} details - The details of webNavigation.onDOMContentLoaded.
* @return {Promise<boolean>} True when prompt.js was checked in the tab.
*/
const onFrameDomContentLoaded = async details => {
  const tabId = details?.tabId;
  const url = details?.url;

  if (!tabId || tabId < 0 || typeof details?.frameId !== 'number' || details.frameId <= 0) {
    return false;
  }

  // A prerendered page is not the one the tab shows.
  if (details.documentLifecycle && details.documentLifecycle !== 'active') {
    return false;
  }

  if (typeof url !== 'string' || (!url.startsWith('https://') && !url.startsWith('http://'))) {
    return false;
  }

  let tab;

  try {
    tab = await browser.tabs.get(tabId);
  } catch {
    return false;
  }

  // A background tab gets prompt.js from onTabActivated.
  if (!tab?.active || tab.discarded || !tab.url || tabIsInternal(tab)) {
    return false;
  }

  // Cross-site iframes (ads, captchas, SSO widgets) never get prompt.js.
  if (!isFrameSameRootDomain(url, tab.url)) {
    return false;
  }

  try {
    const [configured, isPopupWindow] = await Promise.all([
      getConfiguredBoolean('configured'),
      isTabIsPopupWindow(tabId).catch(() => false)
    ]);

    if (!configured || isPopupWindow) {
      return false;
    }

    await checkPromptCS(tabId);
  } catch {
    return false;
  }

  return true;
};

export default onFrameDomContentLoaded;
