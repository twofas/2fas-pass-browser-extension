// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Function to get the request the fetch view is showing. The view normally gets it in the navigation state. A popup
* that was closed and opened again is sent back to the fetch view without one; the background still holds the request
* it is running, so that one is used.
* @param {Object|null} routeState - The navigation state of the fetch view.
* @param {Object|null} backgroundRequest - The request held by the background (wsState.fetchLocationState).
* @return {Object|null} The request (action, data, from, …), null when neither side has one.
*/
const getRequestState = (routeState, backgroundRequest) => {
  if (routeState?.action) {
    return routeState;
  }

  if (backgroundRequest?.action) {
    return backgroundRequest;
  }

  return null;
};

export default getRequestState;
