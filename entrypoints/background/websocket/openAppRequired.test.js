// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, vi } from 'vitest';

const saveWsSession = vi.fn();
const loadWsSession = vi.fn();
const markWsSessionOpenAppRequired = vi.fn();
const wsNotify = vi.fn();
const getCurrentDevice = vi.fn();
const sendPush = vi.fn();
const deletePush = vi.fn();

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/utils/getMessage.js', () => ({
  getMessage: key => key,
  initI18n: vi.fn(),
  resetI18nCache: vi.fn(),
  getI18nState: () => ({ lang: 'en', messages: {}, isInitialized: true })
}));
vi.mock('.', () => ({
  default: class MockTwoFasWebSocket {
    constructor (sessionId) {
      this.sessionId = sessionId;
      this.open = vi.fn();
      this.close = vi.fn();
      this.addEventListener = vi.fn();
      this.waitForOpen = vi.fn(async () => {});
    }

    static getInstance () {
      throw new Error('No instance');
    }
  }
}));
vi.mock('./wsNotify.js', () => ({ default: (...a) => wsNotify(...a) }));
vi.mock('./wsSessionPersistence.js', () => ({
  saveWsSession: (...a) => saveWsSession(...a),
  loadWsSession: (...a) => loadWsSession(...a),
  clearWsSession: vi.fn(async () => {}),
  bumpWsSessionActivity: vi.fn(async () => true),
  markWsSessionConversation: vi.fn(async () => true),
  markWsSessionOpenAppRequired: (...a) => markWsSessionOpenAppRequired(...a)
}));
vi.mock('./connect/generateSessionKeysNonces.js', () => ({ default: vi.fn(async () => {}) }));
vi.mock('./connect/generateEphemeralKeys.js', () => ({ default: vi.fn(async () => ({ publicKey: 'PK', uuid: 'U-1' })) }));
vi.mock('./fetch/calculateFetchSignature.js', () => ({ default: vi.fn(async () => 'SIG') }));
vi.mock('./connect/keepalive.js', () => ({
  KEEPALIVE_ALARM: 'wsConnectKeepalive',
  startKeepalive: vi.fn(async () => {}),
  stopKeepalive: vi.fn(async () => {})
}));
vi.mock('./selfTick.js', () => ({ startSelfTick: vi.fn(), stopSelfTick: vi.fn() }));
vi.mock('@/partials/functions', () => ({
  getCurrentDevice: (...a) => getCurrentDevice(...a),
  sendPush: (...a) => sendPush(...a),
  getNTPTime: vi.fn(async () => 1700000000000),
  networkTest: vi.fn(async key => key),
  deletePush: (...a) => deletePush(...a)
}));

import { startConnectPush, startFetch, resumeWsSession, cancelCurrentAction } from './wsManager.js';
import { wsState, getPublicState, resetState } from './wsState.js';

const DEVICE = { id: 'DEV-1', uuid: 'U-1', name: 'Pixel 8', sessionId: 'AAECAw==' };

describe('push message not delivered (fcmStatus failed or skipped)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    resetState();
    saveWsSession.mockResolvedValue(true);
    markWsSessionOpenAppRequired.mockResolvedValue(true);
    getCurrentDevice.mockResolvedValue({ ...DEVICE });
    await storage.setItem('local:devices', [DEVICE]);
  });

  it.each(['failed', 'skipped'])('connect by push keeps waiting and asks to open the app when fcmStatus is %s', async fcmStatus => {
    sendPush.mockResolvedValueOnce({ notificationId: 'N-1', fcmStatus });

    const result = await startConnectPush(DEVICE.id);

    expect(result.status).toBe('ok');
    expect(wsState.active).toBe(true);
    expect(getPublicState().openAppRequired).toBe(true);
    expect(markWsSessionOpenAppRequired).toHaveBeenCalled();
    expect(wsNotify).toHaveBeenCalledWith('stateChange', expect.objectContaining({ openAppRequired: true }));
  });

  it('starts nothing for a request without an action: no push, no active state', async () => {
    const result = await startFetch(undefined, undefined, undefined);

    expect(result.status).toBe('error');
    expect(getCurrentDevice).not.toHaveBeenCalled();
    expect(getPublicState().active).toBe(false);
  });

  it('connect by push does not ask to open the app when the push message was sent', async () => {
    sendPush.mockResolvedValueOnce({ notificationId: 'N-1', fcmStatus: 'success' });

    const result = await startConnectPush(DEVICE.id);

    expect(result.status).toBe('ok');
    expect(getPublicState().openAppRequired).toBe(false);
    expect(markWsSessionOpenAppRequired).not.toHaveBeenCalled();
  });

  it.each(['failed', 'skipped'])('fetch keeps waiting for the app instead of showing an error when fcmStatus is %s', async fcmStatus => {
    sendPush.mockResolvedValueOnce({ notificationId: 'N-1', fcmStatus });

    const result = await startFetch('passwordRequest', { deviceId: DEVICE.id }, 'popup');

    expect(result.status).toBe('ok');
    expect(wsState.active).toBe(true);
    expect(wsState.fetchState).toBe(0);
    expect(wsState.fetchErrorText).toBeNull();
    expect(getPublicState().openAppRequired).toBe(true);
    expect(wsState.fetchLocationState.notificationId).toBe('N-1');
    expect(deletePush).not.toHaveBeenCalled();
    expect(saveWsSession).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'fetch', openAppRequired: true }));
    expect(wsNotify).toHaveBeenCalledWith('stateChange', expect.objectContaining({ openAppRequired: true }));
  });

  it('fetch does not ask to open the app when the push message was sent', async () => {
    sendPush.mockResolvedValueOnce({ notificationId: 'N-1', fcmStatus: 'success' });

    await startFetch('passwordRequest', { deviceId: DEVICE.id }, 'popup');

    expect(getPublicState().openAppRequired).toBe(false);
    expect(saveWsSession).toHaveBeenLastCalledWith(expect.objectContaining({ openAppRequired: false }));
  });

  it.each([
    ['connect_push', { socketData: { uuid: 'U-1', path: 'connect_push', action: 'fullSync' }, ephemeralData: { publicKey: 'PK', uuid: 'U-1' } }],
    ['fetch', { socketData: { uuid: 'U-OLD', path: null, action: null }, fetchAction: 'passwordRequest', fetchLocationState: { action: 'passwordRequest', data: { deviceId: 'DEV-1' } } }]
  ])('a resumed %s session keeps asking to open the app', async (type, overrides) => {
    loadWsSession.mockResolvedValue({
      expired: false,
      descriptor: {
        version: 2,
        type,
        phase: 'awaiting_mobile',
        sessionID: 'a1b2c3d4',
        deviceId: 'DEV-1',
        deviceName: 'Pixel 8',
        openAppRequired: true,
        lastActivityAt: Date.now(),
        savedAt: Date.now(),
        ...overrides
      }
    });

    const result = await resumeWsSession();

    expect(result.status).toBe('ok');
    expect(getPublicState().openAppRequired).toBe(true);
    expect(wsNotify).toHaveBeenCalledWith('stateChange', expect.objectContaining({ openAppRequired: true }));
  });
});

describe('fetch cancelled while the push request is in flight', () => {
  /**
  * Starts a fetch whose push request stays pending until `resolvePush` or `rejectPush` is called.
  * @return {Promise<{ pending: Promise<Object>, resolvePush: Function, rejectPush: Function }>} The pending fetch and the push controls.
  */
  const startFetchWithPendingPush = async () => {
    let resolvePush, rejectPush;

    sendPush.mockImplementationOnce(() => new Promise((resolve, reject) => {
      resolvePush = resolve;
      rejectPush = reject;
    }));

    const pending = startFetch('passwordRequest', { deviceId: DEVICE.id }, 'popup');

    await vi.waitFor(() => expect(sendPush).toHaveBeenCalledTimes(1));

    return { pending, resolvePush, rejectPush };
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    resetState();
    saveWsSession.mockResolvedValue(true);
    getCurrentDevice.mockResolvedValue({ ...DEVICE });
    await storage.setItem('local:devices', [DEVICE]);
  });

  it('ends quietly when the push answer arrives after the cancel', async () => {
    const { pending, resolvePush } = await startFetchWithPendingPush();

    await cancelCurrentAction();
    wsNotify.mockClear();
    resolvePush({ notificationId: 'N-1', fcmStatus: 'success' });

    const result = await pending;

    expect(result).toEqual({ status: 'cancelled' });
    expect(CatchError).not.toHaveBeenCalled();
    expect(wsState.active).toBe(false);
    expect(wsState.fetchState).toBeNull();
    expect(wsState.fetchErrorText).toBeNull();
    expect(wsNotify).not.toHaveBeenCalled();
  });

  it('removes the push notification that was sent for the cancelled request', async () => {
    const { pending, resolvePush } = await startFetchWithPendingPush();

    await cancelCurrentAction();
    resolvePush({ notificationId: 'N-1', fcmStatus: 'success' });
    await pending;

    expect(deletePush).toHaveBeenCalledWith(DEVICE.id, 'N-1');
  });

  it('ends quietly when the push request fails after the cancel', async () => {
    const { pending, rejectPush } = await startFetchWithPendingPush();

    await cancelCurrentAction();
    wsNotify.mockClear();
    rejectPush(new TwoFasError(TwoFasError.errors.sendPush));

    expect(await pending).toEqual({ status: 'cancelled' });
    expect(CatchError).not.toHaveBeenCalled();
    expect(wsState.fetchState).toBeNull();
    expect(wsNotify).not.toHaveBeenCalled();
  });

  it('leaves a newer request untouched when the old push answer arrives', async () => {
    const { pending, resolvePush } = await startFetchWithPendingPush();

    await cancelCurrentAction();
    sendPush.mockResolvedValueOnce({ notificationId: 'N-2', fcmStatus: 'success' });
    await startFetch('passwordRequest', { deviceId: DEVICE.id }, 'popup');
    resolvePush({ notificationId: 'N-1', fcmStatus: 'success' });

    expect(await pending).toEqual({ status: 'cancelled' });
    expect(wsState.active).toBe(true);
    expect(wsState.fetchLocationState.notificationId).toBe('N-2');
    expect(wsState.fetchState).toBe(0);
  });
});
