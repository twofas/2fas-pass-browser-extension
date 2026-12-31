// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { sendDomainToPopupWindow, sendSavePromptToTab, removeSavePromptAction, checkDomainOnIgnoredList, getRootDomain, setBadgeLocked, setBadgeIcon, setBadgeText } from '../utils';
import isTabIsPopupWindow from './isTabIsPopupWindow';
import updateNoAccountItem, { hideNoAccountItem } from '../contextMenu/updateNoAccountItem';
import checkPromptCS from '@/partials/contentScript/checkPromptCS';
import injectCSIfNotAlready from '@/partials/contentScript/injectCSIfNotAlready';
import getItems from '@/partials/sessionStorage/getItems';
import countMatchedItems from '../utils/countMatchedItems';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import { markSavePromptActionDisplayed, releaseIgnoredSavePromptAction, releaseExpiredSavePromptAction } from '../utils/savePrompt/savePromptActionDisplay';
import { releaseSavePromptDomainSuppression } from '../utils/savePrompt/savePromptDomainSuppression';

/**
* Function to get the update data of a tab, creating it when missing.
* @param {number} tabID - The ID of the tab.
* @param {Object} tabUpdateData - The update data of all tabs.
* @return {Object} The update data of the tab.
*/
const ensureTabUpdateData = (tabID, tabUpdateData) => {
  tabUpdateData[tabID] = tabUpdateData[tabID] && typeof tabUpdateData[tabID] === 'object' ? tabUpdateData[tabID] : { url: null, savePromptVisible: false };

  return tabUpdateData[tabID];
};

/**
* Function to serve the page of a tab: the badge always, and once the page is ready (its DOM is parsed or the tab has
* completed) the badge text, the popup window, the context menu, prompt.js and a save prompt waiting for the tab.
* It runs for both moments of one page; the second run finds prompt.js in place and the prompt already shown, and
* does not read the vault and match it against the page again: the page that completes is the one already served.
* @async
* @param {number} tabID - The ID of the tab.
* @param {boolean} pageReady - Whether the page of the tab is ready.
* @param {Array} savePromptActions - An array of actions related to saving prompts.
* @param {Object} tabUpdateData - An object containing data related to the tab updates.
* @param {boolean} [domParsed=false] - Whether the run is the one made when the DOM of the page was parsed.
* @return {Promise<boolean>} A promise that resolves to true if the page was served, false otherwise.
*/
const serveTabPage = async (tabID, pageReady, savePromptActions, tabUpdateData, domParsed = false) => {
  let configured;

  try {
    configured = await getConfiguredBoolean('configured');

    if (!configured) {
      throw new Error();
    } else {
      await setBadgeIcon(true, tabID).catch(() => {});
    }
  } catch {
    await setBadgeLocked(tabID).catch(() => {});
    return false;
  }

  if (!pageReady) {
    return false;
  }

  let tab;

  try {
    tab = await browser.tabs.get(tabID);

    if (!tab || !tab?.active) {
      return false;
    }

    if (!tab?.url || tab?.url === 'about:blank') {
      await hideNoAccountItem().catch(() => {});
      return false;
    }
  } catch {
    return false;
  }

  let pw = false;
  
  try {
    pw = await isTabIsPopupWindow(tabID);
  } catch {}

  if (pw) {
    return true;
  }
  
  try {
    if (tab.url && (!tabUpdateData[tabID].url || tabUpdateData[tabID].url !== tab.url)) {
      tabUpdateData[tabID].url = tab.url;
      tabUpdateData[tabID].savePromptVisible = false;
      await storage.removeItem(`session:savePromptSuppressed-${tabID}`);
      logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - onTabUpdated (clear suppressed)');
    }

    // Decided before the first await below, so a tab completing while the DOM run still reads the vault skips it too.
    // The mark is used once: a later "complete" of the tab (an iframe navigated) serves the page in full again.
    const pageDataServed = !domParsed && tabUpdateData[tabID].domServedUrl === tab.url;

    tabUpdateData[tabID].domServedUrl = domParsed ? tab.url : null;

    if (pageDataServed) {
      await checkPromptCS(tabID).catch(() => {});
    } else {
      let items;

      try {
        items = await getItems();
      } catch {}

      // The vault is matched against the page once; the badge and the context menu get the count.
      const count = countMatchedItems(items, tab.url);

      await Promise.all([
        setBadgeText(configured, items, tab.url, tabID, count).catch(e => CatchError(e)),
        sendDomainToPopupWindow(tabID).catch(() => {}),
        updateNoAccountItem(tabID, items, { url: tab.url, count }).catch(() => {}),
        checkPromptCS(tabID).catch(() => {})
      ]);
    }

    if (releaseExpiredSavePromptAction(tabID, savePromptActions)) {
      return;
    }

    const action = savePromptActions.filter(a => a.tabId === tabID)[0];

    if (action && !tabUpdateData[tabID].savePromptVisible) {
      const storageSavePrompt = await storage.getItem('local:savePrompt');

      if (storageSavePrompt && storageSavePrompt !== 'default' && storageSavePrompt !== 'default_encrypted') {
        removeSavePromptAction(tabID, savePromptActions);
        return;
      }

      const tabUrlIgnored = await checkDomainOnIgnoredList(tab.url);
      const requestUrlIgnored = action?.url ? await checkDomainOnIgnoredList(action.url) : false;

      if (tabUrlIgnored || requestUrlIgnored) {
        removeSavePromptAction(tabID, savePromptActions);
        return;
      }

      tabUpdateData[tabID].savePromptVisible = true;

      await injectCSIfNotAlready(tabID, REQUEST_TARGETS.CONTENT).catch(() => {});

      let actionDomain = null;
      let tabDomain = null;

      try {
        actionDomain = getRootDomain(new URL(action.url).hostname);
        tabDomain = getRootDomain(new URL(tab.url).hostname);
      } catch {
        removeSavePromptAction(tabID, savePromptActions);
        return;
      }

      if (actionDomain !== tabDomain) {
        removeSavePromptAction(tabID, savePromptActions);
        return;
      }

      const storageKey = `session:savePromptContext-${tabID}`;
      const existingContext = await storage.getItem(storageKey);

      if (!existingContext) {
        await storage.setItem(storageKey, JSON.stringify({
          tabId: tabID,
          url: action.url,
          tabUrl: action.tabUrl || tab.url,
          values: {
            username: action.username,
            password: action.password,
            usernameEncrypted: action.usernameEncrypted || false,
            passwordEncrypted: action.passwordEncrypted || false
          }
        }));
        logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - onTabUpdated (savePromptContext)');
      }

      const displayed = await sendSavePromptToTab(tabID, action.serviceTypeData, storageKey);

      if (displayed) {
        markSavePromptActionDisplayed(tabID, savePromptActions);
      }
    }          
  } catch (e) {
    await CatchError(e);
  }
};


/** 
* Function to handle tab updates in the browser.
* @async
* @param {number} tabID - The ID of the tab that was updated.
* @param {Object} changeInfo - Information about the change that occurred to the tab.
* @param {Array} savePromptActions - An array of actions related to saving prompts.
* @param {Object} tabUpdateData - An object containing data related to the tab updates.
* @return {Promise<boolean>} A promise that resolves to true if the tab update was handled successfully, false otherwise.
*/
const onTabUpdated = async (tabID, changeInfo, savePromptActions, tabUpdateData) => {
  if (!tabID || !changeInfo || !changeInfo?.status) {
    return false;
  }

  ensureTabUpdateData(tabID, tabUpdateData);

  // Only a navigation of the page itself reports a url; a frame of the page loading (ads, captcha) does not.
  if (changeInfo.status === 'loading' && changeInfo.url) {
    releaseIgnoredSavePromptAction(tabID, savePromptActions);
    await releaseSavePromptDomainSuppression(tabID, changeInfo.url).catch(() => {});
  }

  return serveTabPage(tabID, changeInfo.status === 'complete', savePromptActions, tabUpdateData);
};

/**
* Function to serve the page of a tab as soon as its DOM is parsed (webNavigation.onDOMContentLoaded). A tab completes
* only after its last resource has loaded: on a page a slow image, ad or tracker keeps loading, the badge, the context
* menu and the popup window showed the previous page meanwhile, prompt.js was missing (a login made then was not
* captured) and a save prompt taken along from the login page was not shown.
* @async
* @param {Object} details - The details of webNavigation.onDOMContentLoaded.
* @param {Array} savePromptActions - An array of actions related to saving prompts.
* @param {Object} tabUpdateData - An object containing data related to the tab updates.
* @return {Promise<boolean>} A promise that resolves to true if the page was served, false otherwise.
*/
export const onTabDomContentLoaded = async (details, savePromptActions, tabUpdateData) => {
  if (!details?.tabId || details.tabId < 0 || details.frameId !== 0) {
    return false;
  }

  // A prerendered page is not the one the tab shows; it is served when the tab completes after its activation.
  if (details.documentLifecycle && details.documentLifecycle !== 'active') {
    return false;
  }

  ensureTabUpdateData(details.tabId, tabUpdateData);

  return serveTabPage(details.tabId, true, savePromptActions, tabUpdateData, true);
};

export default onTabUpdated;
