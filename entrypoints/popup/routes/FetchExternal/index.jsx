// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router';
import { PULL_REQUEST_TYPES } from '@/constants';
import { isPendingFetchRequestReference, takePendingFetchRequest } from '@/partials/functions/pendingFetchRequest';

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
* Function to turn a fetch request into the navigation state for the fetch view.
* @param {*} request - The request: an object with a known action to the mobile app.
* @return {Object|null} The navigation state, null when the request is not valid.
*/
const toFetchState = request => {
  if (!isPlainObject(request) || !EXTERNAL_FETCH_ACTIONS.has(request.action)) {
    return null;
  }

  if (request.data !== undefined && request.data !== null && !isPlainObject(request.data)) {
    return null;
  }

  return {
    action: request.action,
    from: request.from,
    data: request.data,
    originalData: request.originalData,
    model: request.model,
    deviceId: request.deviceId
  };
};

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

  return toFetchState(parsed);
};

/**
* Function to handle the FetchExternal component: opens the fetch view with the request carried in the URL or, for
* requests with secrets, kept in session storage under the reference from the URL. Opens the main view when there is no
* valid request.
* @return {JSX.Element|null} The rendered component, nothing while a stored request is being read.
*/
function FetchExternal () {
  const routeParams = useParams();
  const param = routeParams?.data;
  const isReference = isPendingFetchRequestReference(param);
  const [storedState, setStoredState] = useState(undefined);

  useEffect(function loadStoredFetchRequest() {
    if (!isReference) {
      return;
    }

    let cancelled = false;

    takePendingFetchRequest(param)
      .then(request => {
        if (!cancelled) {
          setStoredState(toFetchState(request));
        }
      })
      .catch(async e => {
        await CatchError(e);

        if (!cancelled) {
          setStoredState(null);
        }
      });

    return function cancelStoredFetchRequestLoad() {
      cancelled = true;
    };
  }, [param, isReference]);

  if (isReference && storedState === undefined) {
    return null;
  }

  const state = isReference ? storedState : parseExternalFetchRequest(param);

  if (!state) {
    return <Navigate to='/' replace />;
  }

  return <Navigate to='/fetch' state={state} replace={isReference} />;
}

export default FetchExternal;
