// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const STORAGE_KEY = 'session:pendingFetchRequest';
const REFERENCE_PREFIX = 'ref-';
const MAX_AGE_MS = 1000 * 60 * config.webSocketInternalTimeout;

/**
* Function to keep a fetch request for the popup in session storage, so its secrets never appear in the popup URL.
* Only one request is kept: a new one replaces the previous one.
* @async
* @param {Object} request - The fetch request (action, from, data, deviceId).
* @return {Promise<string>} The reference to put in the popup route instead of the request.
*/
export const storePendingFetchRequest = async request => {
  const reference = `${REFERENCE_PREFIX}${crypto.randomUUID()}`;

  await storage.setItem(STORAGE_KEY, { reference, request, createdAt: Date.now() });

  return reference;
};

/**
* Function to check whether a route parameter is a reference to a stored fetch request.
* @param {*} value - The route parameter.
* @return {boolean} True for a reference created by storePendingFetchRequest.
*/
export const isPendingFetchRequestReference = value => typeof value === 'string' && value.startsWith(REFERENCE_PREFIX);

/**
* Function to read the stored fetch request once: it is removed from session storage whether or not it matches.
* @async
* @param {string} reference - The reference from the popup route.
* @return {Promise<Object|null>} The fetch request, null when there is none for this reference or it is too old.
*/
export const takePendingFetchRequest = async reference => {
  const pending = await storage.getItem(STORAGE_KEY);

  if (!pending) {
    return null;
  }

  await storage.removeItem(STORAGE_KEY);

  if (pending.reference !== reference || typeof pending.createdAt !== 'number' || Date.now() - pending.createdAt > MAX_AGE_MS) {
    return null;
  }

  return pending.request ?? null;
};
