// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Checks whether the server queued the notification without delivering a push message
* (`fcmStatus` `failed`: Firebase refused it, e.g. an invalid FCM token; `skipped`: the device has no FCM token).
* The mobile app still fetches the queued request when the user opens it.
* @param {Object} json - The response of sendPush.
* @return {boolean} True when the user has to open the mobile app.
*/
const isPushNotDelivered = json => {
  if (!json?.notificationId) {
    return false;
  }

  return json.fcmStatus === 'failed' || json.fcmStatus === 'skipped';
};

export default isPushNotDelivered;
