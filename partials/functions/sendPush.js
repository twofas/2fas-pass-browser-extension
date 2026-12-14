// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getKey from '@/partials/sessionStorage/getKey';
import compressPublicKey from '@/partials/functions/compressPublicKey';
import updateDeviceUpdatedAt from './updateDeviceUpdatedAt';

/** 
* Sends a push notification to a device.
* @async
* @param {Object} device - The device object to send the notification to.
* @param {Object} [data={}] - The data to include in the notification.
* The server queues the notification even when the push message fails (`queueOnPushError`);
* the response then has `fcmStatus: 'failed'` and the mobile app fetches the request when opened.
* A stored push token that cannot be decoded is reported and the notification is sent without it, as for a device
* with no token (`fcmStatus: 'skipped'`).
* @return {Promise<Object>} The response from the push notification service (`notificationId`, `fcmStatus`, `fcmError`).
*/
const sendPush = async (device, data = {}) => {
  if (!device || !device.id || !device?.uuid) {
    throw new TwoFasError(TwoFasError.internalErrors.fetchSendPushInvalidDevice, { additional: { func: 'sendPush' } });
  }

  await updateDeviceUpdatedAt(device);

  let pkPersBe;

  try {
    const storagePkPersBe = await storage.getItem('local:persistentPublicKey');
    const storagePkPersBeAB = Base64ToArrayBuffer(storagePkPersBe);
    const storageCompressedPkPersBeAB = await compressPublicKey(storagePkPersBeAB);
    pkPersBe = ArrayBufferToBase64(storageCompressedPkPersBeAB);
  } catch (e) {
    throw new TwoFasError(TwoFasError.internalErrors.fetchSendPushStorageGetPkPersBe, { event: e, additional: { func: 'sendPush' } });
  }

  let pkEpheBe;

  try {
    const pkEpheBeKey = await getKey('ephe_public_key', { uuid: device.uuid });
    const storagePkEpheBe = await storage.getItem(`session:${pkEpheBeKey}`);
    const storagePkEpheBeAB = Base64ToArrayBuffer(storagePkEpheBe);
    const storageCompressedPkEpheBeAB = await compressPublicKey(storagePkEpheBeAB);
    pkEpheBe = ArrayBufferToBase64(storageCompressedPkEpheBeAB);
  } catch (e) {
    throw new TwoFasError(TwoFasError.internalErrors.fetchSendPushGetKey, { event: e, additional: { func: 'sendPush' } });
  }

  const body = {
    deviceId: device.id,
    data: {
      ...data,
      pkPersBe,
      pkEpheBe,
      scheme: String(config.scheme)
    }
  };

  if (device?.fcmToken && device?.fcmToken?.length > 0 && device?.platform && device?.platform?.length > 0) {
    let fcmToken = null;

    try {
      fcmToken = Base64ToString(device.fcmToken);
    } catch (e) {
      await CatchError(new TwoFasError(TwoFasError.internalErrors.fetchSendPush, { event: e, additional: { func: 'sendPush - fcmToken decode' } }));
    }

    if (fcmToken) {
      body.fcmToken = fcmToken;
      body.fcmTargetType = device.platform;
      body.queueOnPushError = true;
    }
  }

  let response;

  try {
    response = await fetch(`https://${import.meta.env.VITE_API_URL_ORIGIN}/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (e) {
    throw new TwoFasError(
      TwoFasError.internalErrors.fetchSendPushResponseIsNotOk,
      { event: e, additional: { func: 'sendPush - fetch' } }
    );
  }

  let json;

  try {
    json = await response?.json();
  } catch (e) {
    throw new TwoFasError(
      TwoFasError.internalErrors.fetchSendPushResponseJsonParse,
      { event: e, additional: { func: 'sendPush - response.json' } }
    );
  }

  if (!response || !response.ok) {
    if (json?.firebaseErrorCode === 'UNREGISTERED') {
      return { error: 'UNREGISTERED' };
    }

    throw new TwoFasError(
      TwoFasError.internalErrors.fetchSendPushResponseIsNotOk,
      { event: response, additional: { func: 'sendPush - response' } }
    );
  }

  return json;
};

export default sendPush;
