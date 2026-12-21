// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { useParams, Navigate } from 'react-router';
import { PULL_REQUEST_TYPES } from '@/constants';

const EXTERNAL_FETCH_ACTIONS = /* @__PURE__ */ new Set([
  PULL_REQUEST_TYPES.SIF_REQUEST,
  PULL_REQUEST_TYPES.DELETE_DATA,
  PULL_REQUEST_TYPES.ADD_DATA,
  PULL_REQUEST_TYPES.UPDATE_DATA,
  PULL_REQUEST_TYPES.FULL_SYNC
]);

/**
* Function to check whether a value is a plain object.
* @param {*} value - The value to check.
* @return {boolean} True for an object that is not null and not an array.
*/
const isPlainObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
* Function to read the fetch request carried in the route parameter: JSON with a known request to the mobile app.
* @param {string} param - The raw route parameter.
* @return {Object|null} The navigation state for the fetch view, null when the parameter is not a valid request.
*/
const parseExternalFetchRequest = param => {
  if (typeof param !== 'string' || param.length === 0) {
    return null;
  }

  let decodedData;

  try {
    decodedData = decodeURIComponent(param);
  } catch {
    decodedData = param;
  }

  let parsed;

  try {
    parsed = JSON.parse(decodedData);
  } catch {
    return null;
  }

  if (!isPlainObject(parsed) || !EXTERNAL_FETCH_ACTIONS.has(parsed.action)) {
    return null;
  }

  if (parsed.data !== undefined && parsed.data !== null && !isPlainObject(parsed.data)) {
    return null;
  }

  return {
    action: parsed.action,
    from: parsed.from,
    data: parsed.data,
    originalData: parsed.originalData,
    model: parsed.model,
    deviceId: parsed.deviceId
  };
};

/**
* Function to handle the FetchExternal component: opens the fetch view with the request carried in the URL, or the main
* view when the URL carries no valid request.
* @return {JSX.Element} The rendered component.
*/
function FetchExternal () {
  const routeParams = useParams();
  const state = parseExternalFetchRequest(routeParams?.data);

  if (!state) {
    return <Navigate to='/' replace />;
  }

  return <Navigate to='/fetch' state={state} />;
}

export default FetchExternal;
