// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import sendMessageToAllFrames from '../functions/sendMessageToAllFrames';
import filterInjectableFrames from '../functions/filterInjectableFrames';
import isInjectionVerified from './isInjectionVerified';
import isRecentlyVerifiedInjection from './isRecentlyVerifiedInjection';

/**
* Caches the timestamp (ms) of the last verified content-script injection per
* tab + script type, so the repeated calls within a single autofill pass (entry,
* resolveCrossDomainPermissions + its retry, pre-AUTOFILL re-check) can skip the
* full getAllFrames + polling loop and take a quick top-frame liveness check
* instead. Module-scoped: lives for the background service worker / popup
* lifetime and is rebuilt from scratch after a service-worker restart.
* @type {Map<string, number>}
*/
const verifiedInjectionCache = new Map();

/**
* Runs in progress per tab + script type. A call that arrives while another one is
* injecting into the same tab waits for it instead of injecting a second time.
* @type {Map<string, Promise<boolean>>}
*/
const pendingInjections = new Map();

/**
* Gets the count of injectable frames in a tab.
* @async
* @param {number} tabID - The ID of the tab.
* @return {Promise<number>} The number of injectable frames.
*/
const getInjectableFrameCount = async tabID => {
  let frames;

  try {
    frames = await browser.webNavigation.getAllFrames({ tabId: tabID });
  } catch {
    return 0;
  }

  if (!frames || frames.length <= 0) {
    return 0;
  }

  // Count http(s) frames plus about:blank / about:srcdoc frames with an http(s)
  // ancestor (same-origin JS-created iframes the content script reaches via
  // match_about_blank). Kept consistent with sendMessageToAllFrames so the
  // injection-verification loop's expected count matches the frames messaged.
  return filterInjectableFrames(frames).length;
};

/**
* Reads what a failed injection needs for diagnosis: the load status of the tab and the protocol of its URL
* (never the URL itself). A tab on about:blank or an error page reports a URL no script can be injected into.
* @async
* @param {number} tabID - The ID of the tab.
* @return {Promise<{tabStatus: string|null, tabProtocol: string|null}>} The tab status and URL protocol, null when unknown.
*/
const getTabDiagnostics = async tabID => {
  let tab;

  try {
    tab = await browser.tabs.get(tabID);
  } catch {
    return { tabStatus: null, tabProtocol: null };
  }

  let tabProtocol = null;

  try {
    tabProtocol = new URL(tab?.url).protocol;
  } catch {}

  return { tabStatus: tab?.status ?? null, tabProtocol };
};

/**
* Counts all frames of a tab, injectable or not.
* @async
* @param {number} tabID - The ID of the tab.
* @return {Promise<number|null>} The number of frames, null when it cannot be read.
*/
const getFrameCount = async tabID => {
  try {
    const frames = await browser.webNavigation.getAllFrames({ tabId: tabID });

    return Array.isArray(frames) ? frames.length : null;
  } catch {
    return null;
  }
};

/**
* Function to inject the content script and CSS if not already injected (one run).
* @async
* @param {number} tabID - The ID of the tab to inject the content script and CSS into.
* @param {string} type - The type of content script to inject.
* @return {Promise<boolean>} Indicates whether the content script was successfully injected.
*/
const runInjection = async (tabID, type) => {
  const injectScript = async () => {
    switch (type) {
      case REQUEST_TARGETS.CONTENT: {
        return browser.scripting.executeScript({
          target: { tabId: tabID, allFrames: true },
          files: ['content-scripts/content.js'],
          injectImmediately: true
        });
      }

      case REQUEST_TARGETS.PROMPT: {
        // all_frames so credentials typed in same-site iframes are captured for the
        // save prompt; prompt.js self-gates to the top frame + same-root-domain
        // sub-frames, so cross-domain iframes load it but never capture (finding #19).
        return browser.scripting.executeScript({
          target: { tabId: tabID, allFrames: true },
          files: ['content-scripts/prompt.js'],
          injectImmediately: true
        });
      }

      default: {
        throw new TwoFasError(TwoFasError.internalErrors.injectCSIfNotAlreadyUnknownTypeError);
      }
    }
  };

  const cacheKey = `${tabID}:${type}`;

  if (isRecentlyVerifiedInjection({ verifiedAt: verifiedInjectionCache.get(cacheKey), now: Date.now() })) {
    // A full verification succeeded moments ago in the same autofill pass. Confirm
    // the top frame's content script is still alive with a single quick check (no
    // getAllFrames, no polling, no re-injection) instead of repeating the expensive
    // up-to-30×50ms loop. The check self-validates against a navigation: if the page
    // changed and the script is gone, the top frame stops answering and we fall
    // through to the full path. Uncooperative sub-frames (ads/trackers) are ignored
    // here exactly as the full path's stabilised-top-frame policy already ignores them.
    try {
      const topRes = await browser.tabs.sendMessage(
        tabID,
        { action: REQUEST_ACTIONS.CONTENT_SCRIPT_CHECK, target: type },
        { frameId: 0 }
      );

      if (topRes?.status === 'ok') {
        verifiedInjectionCache.set(cacheKey, Date.now());
        return true;
      }
    } catch {}

    verifiedInjectionCache.delete(cacheKey);
  }

  let expectedFrameCount = await getInjectableFrameCount(tabID);

  if (expectedFrameCount === 0) {
    logger.warn(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - no injectable frames', { tabID, type, frameCount: await getFrameCount(tabID), ...await getTabDiagnostics(tabID) });
    verifiedInjectionCache.delete(cacheKey);
    return false;
  }

  let res;
  let beforeAttempts = 0;
  let injected = false;

  while (beforeAttempts < 5) {
    try {
      res = await sendMessageToAllFrames(tabID, { action: REQUEST_ACTIONS.CONTENT_SCRIPT_CHECK, target: type });
    } catch {}

    if (res) {
      const okResponses = res.filter(frameResponse => frameResponse?.status === 'ok');

      if (okResponses && okResponses.length >= expectedFrameCount) {
        injected = true;
        break;
      }

      // No frame has the script, so waiting cannot help: inject now. Safari takes about
      // 100 ms to reject each message to a frame without the script, so the retries cost
      // about half a second there. Retry only while some frames already answer (frames
      // still loading or an injection under way).
      if (!okResponses || okResponses.length === 0) {
        break;
      }
    }

    await new Promise(resolve => setTimeout(resolve, 20));

    beforeAttempts++;
  }

  if (injected === true) {
    verifiedInjectionCache.set(cacheKey, Date.now());
    return true;
  }

  let injectionResultCount = null;

  try {
    const injectionResults = await injectScript();

    injectionResultCount = Array.isArray(injectionResults) ? injectionResults.length : null;
  } catch (e) {
    logger.error(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - executeScript failed', { tabID, type, errorName: e?.name, errorMessage: e?.message });
    verifiedInjectionCache.delete(cacheKey);
    return false;
  }

  let attempts = 0;
  const maxAttempts = 30;
  const stableThreshold = 4;
  let lastOkCount = -1;
  let stableIterations = 0;

  while (attempts < maxAttempts) {
    try {
      res = await sendMessageToAllFrames(tabID, { action: REQUEST_ACTIONS.CONTENT_SCRIPT_CHECK, target: type });
    } catch {}

    if (res) {
      const okResponses = res.filter(frameResponse => frameResponse?.status === 'ok');
      const okCount = okResponses ? okResponses.length : 0;
      const currentFrameCount = await getInjectableFrameCount(tabID);

      if (currentFrameCount > expectedFrameCount) {
        try {
          await injectScript();
        } catch {}
      }

      expectedFrameCount = currentFrameCount;

      if (okCount === lastOkCount) {
        stableIterations++;
      } else {
        stableIterations = 0;
        lastOkCount = okCount;
      }

      let topFrameReady = false;

      if (stableIterations >= stableThreshold && okCount < expectedFrameCount) {
        try {
          const topRes = await browser.tabs.sendMessage(
            tabID,
            { action: REQUEST_ACTIONS.CONTENT_SCRIPT_CHECK, target: type },
            { frameId: 0 }
          );

          topFrameReady = topRes?.status === 'ok';
        } catch {}
      }

      if (isInjectionVerified({ okCount, frameCount: expectedFrameCount, topFrameReady, stableIterations, stableThreshold })) {
        injected = true;
        break;
      }
    }

    if ((attempts === 7 || attempts === 15) && type === REQUEST_TARGETS.CONTENT) {
      try {
        await injectScript();
      } catch {}
    }

    await new Promise(resolve => setTimeout(resolve, 50));

    attempts++;
  }

  if (!injected) {
    logger.error(LOGGER_CONSTANTS.CATEGORIES.CONTENT, 'injectCSIfNotAlready - injection verification timed out', {
      tabID,
      type,
      expectedFrameCount,
      attempts,
      okCount: Math.max(lastOkCount, 0),
      injectionResultCount,
      ...await getTabDiagnostics(tabID)
    });
    verifiedInjectionCache.delete(cacheKey);
  } else {
    verifiedInjectionCache.set(cacheKey, Date.now());
  }

  return injected;
};

/**
* Injects the content script and CSS if not already injected. Concurrent calls for the same
* tab and script type share one run.
* @async
* @param {number} tabID - The ID of the tab to inject the content script and CSS into.
* @param {string} type - The type of content script to inject.
* @return {Promise<boolean>} Indicates whether the content script was successfully injected.
*/
const injectCSIfNotAlready = (tabID, type = REQUEST_TARGETS.CONTENT) => { // content / prompt
  const pendingKey = `${tabID}:${type}`;
  const pending = pendingInjections.get(pendingKey);

  if (pending) {
    return pending;
  }

  const run = runInjection(tabID, type).finally(() => {
    if (pendingInjections.get(pendingKey) === run) {
      pendingInjections.delete(pendingKey);
    }
  });

  pendingInjections.set(pendingKey, run);

  return run;
};

export default injectCSIfNotAlready;
