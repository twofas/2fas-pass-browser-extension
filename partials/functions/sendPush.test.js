// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@/partials/sessionStorage/getKey', () => ({ default: vi.fn(async () => 'epheKey') }));
vi.mock('@/partials/functions/compressPublicKey', () => ({ default: vi.fn(async () => new Uint8Array([1, 2, 3]).buffer) }));
vi.mock('./updateDeviceUpdatedAt', () => ({ default: vi.fn(async () => {}) }));
vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn(async () => {}) }));

import sendPush from './sendPush';
import CatchError from '@/utils/CatchError.js';

const DEVICE = { id: 'DEV-1', uuid: 'U-1', fcmToken: btoa('fcm-token'), platform: 'android' };

/**
* Builds a fetch response stub.
* @param {number} status - HTTP status.
* @param {Object} body - JSON body.
* @return {Object} The response stub.
*/
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('sendPush', () => {
  let fetchMock;

  beforeEach(async () => {
    await storage.setItem('local:persistentPublicKey', 'AQID');
    await storage.setItem('session:epheKey', 'AQID');
    fetchMock = vi.fn(async () => response(200, { notificationId: 'N-1', fcmStatus: 'success' }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('asks the server to queue the notification even when the push message fails', async () => {
    await sendPush(DEVICE, { messageType: 'be_request' });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(body.queueOnPushError).toBe(true);
    expect(body.fcmToken).toBe('fcm-token');
    expect(body.fcmTargetType).toBe('android');
  });

  it('returns the queued notification with fcmStatus failed instead of throwing', async () => {
    fetchMock.mockResolvedValueOnce(response(200, {
      notificationId: 'N-1',
      fcmStatus: 'failed',
      fcmError: { error: 'Invalid request: failed to send push message', firebaseError: 'x', firebaseErrorCode: 'UNREGISTERED' }
    }));

    const json = await sendPush(DEVICE);

    expect(json).toMatchObject({ notificationId: 'N-1', fcmStatus: 'failed' });
  });

  it('still throws when the server did not queue the notification', async () => {
    fetchMock.mockResolvedValueOnce(response(500, { error: 'Failed to send push message' }));

    await expect(sendPush(DEVICE)).rejects.toMatchObject({ name: 'TwoFasError' });
  });

  it('sends the notification without a push token when the stored token cannot be decoded', async () => {
    const json = await sendPush({ ...DEVICE, fcmToken: 'not base64!' }, { messageType: 'be_request' });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(json).toMatchObject({ notificationId: 'N-1' });
    expect(body.deviceId).toBe('DEV-1');
    expect(body).not.toHaveProperty('fcmToken');
    expect(body).not.toHaveProperty('fcmTargetType');
    expect(body).not.toHaveProperty('queueOnPushError');
  });

  it('reports the undecodable push token as a typed error without the token itself', async () => {
    await sendPush({ ...DEVICE, fcmToken: 'not base64!' });

    expect(CatchError).toHaveBeenCalledTimes(1);

    const reported = CatchError.mock.calls[0][0];

    expect(reported).toMatchObject({ name: 'TwoFasError', code: 9021 });
    expect(reported.event).toMatchObject({ name: 'InvalidCharacterError' });
    expect(JSON.stringify(reported.additional)).not.toContain('not base64!');
  });

  it('does not report anything when the push token is valid', async () => {
    await sendPush(DEVICE);

    expect(CatchError).not.toHaveBeenCalled();
  });
});
