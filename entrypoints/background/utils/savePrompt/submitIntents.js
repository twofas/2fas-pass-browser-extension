// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Time before a request within which a login form submitted by the user counts for it.
* @type {number}
*/
export const SUBMIT_INTENT_WINDOW_MS = 3000;

/**
* Time after the start of a request within which a submit may still be reported: the page sends its request from the
* same click, so the content script message can reach the background a moment later.
* @type {number}
*/
const SUBMIT_INTENT_LATE_MS = 1000;

/**
* How long before the submit event a request may start and still come from that submit: a page handler running before
* the content script's capture listener (window capture phase) starts the request a moment earlier.
* @type {number}
*/
const SUBMIT_EVENT_TOLERANCE_MS = 100;

/**
* The last login form submit of each tab ({ origin, time, eventTime }), kept in memory only.
* @type {Map<number, Object>}
*/
const submitIntents = new Map();

/**
* Function to record that the user submitted a login form in a tab.
* @param {number} tabId - The ID of the tab.
* @param {string} origin - The origin of the frame with the form.
* @param {number} [time=Date.now()] - The time the submit was reported, in milliseconds.
* @param {number} [eventTime] - The time of the submit event as the content script saw it, in milliseconds. It can only
* narrow the match (a request started before the submit does not come from it), so a value outside the time the
* report needed to arrive is ignored.
* @return {void}
*/
export const recordSubmitIntent = (tabId, origin, time = Date.now(), eventTime) => {
  if (!tabId || !origin) {
    return;
  }

  const validEventTime = Number.isFinite(eventTime) && eventTime <= time && eventTime >= time - SUBMIT_INTENT_WINDOW_MS;

  submitIntents.set(tabId, { origin, time, eventTime: validEventTime ? eventTime : null });
};

/**
* Function to tell whether the user submitted a login form of the origin shortly before the request.
* @param {number} tabId - The ID of the tab.
* @param {string} origin - The origin of the page that sent the request.
* @param {number} requestTime - The time the request started, in milliseconds.
* @return {boolean} True when a submit counts for the request.
*/
export const hasRecentSubmitIntent = (tabId, origin, requestTime) => {
  if (!tabId || !origin || typeof requestTime !== 'number') {
    return false;
  }

  const intent = submitIntents.get(tabId);

  if (!intent || intent.origin !== origin) {
    return false;
  }

  if (intent.time < requestTime - SUBMIT_INTENT_WINDOW_MS || intent.time > requestTime + SUBMIT_INTENT_LATE_MS) {
    return false;
  }

  // The late margin is there for a request sent from the submit itself, not for one the page sent while the user was
  // still typing (reddit.com checks the login that way).
  if (intent.eventTime !== null && requestTime < intent.eventTime - SUBMIT_EVENT_TOLERANCE_MS) {
    return false;
  }

  return true;
};

/**
* Function to forget the submit of a tab.
* @param {number} tabId - The ID of the tab.
* @return {void}
*/
export const clearSubmitIntent = tabId => {
  submitIntents.delete(tabId);
};

/**
* Function to forget the submits of all tabs.
* @return {void}
*/
export const resetSubmitIntents = () => {
  submitIntents.clear();
};
