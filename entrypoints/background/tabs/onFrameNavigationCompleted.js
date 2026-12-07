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
* Function to inject prompt.js into a same-site iframe that loaded its document after the page. onTabUpdated and
* onTabActivated inject it only into the frames that exist when the tab completes or is activated, so a login form
* opened later in an iframe (e.g. a sign-in modal) had no capture and never showed a save prompt.
* @async
* @param {Object} details - The details of webNavigation.onCompleted.
* @return {Promise<boolean>} True when prompt.js was checked in the tab.
*/
const onFrameNavigationCompleted = async details => {
  const tabId = details?.tabId;
  const url = details?.url;

  if (!tabId || tabId < 0 || !details?.frameId || details.frameId <= 0) {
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

  // A loading tab gets prompt.js in every frame from onTabUpdated, a background tab from onTabActivated.
  if (!tab?.active || tab.status !== 'complete' || tab.discarded || !tab.url || tabIsInternal(tab)) {
    return false;
  }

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

export default onFrameNavigationCompleted;
