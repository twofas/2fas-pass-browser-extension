// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const sendPush = vi.fn();
let waitForOpenError = null;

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
      this.waitForOpen = vi.fn(async () => {
        if (waitForOpenError) {
          throw waitForOpenError;
        }
      });
    }

    static getInstance () {
      throw new Error('No instance');
    }
  }
}));
vi.mock('./wsNotify.js', () => ({ default: vi.fn() }));
vi.mock('./wsSessionPersistence.js', () => ({
  saveWsSession: vi.fn(async () => true),
  loadWsSession: vi.fn(),
  clearWsSession: vi.fn(),
  bumpWsSessionActivity: vi.fn(),
  markWsSessionConversation: vi.fn()
}));
vi.mock('./connect/generateSessionKeysNonces.js', () => ({ default: vi.fn(async () => {}) }));
vi.mock('./connect/generateEphemeralKeys.js', () => ({ default: vi.fn(async () => ({ publicKey: 'PK', uuid: 'U-1' })) }));
vi.mock('./fetch/calculateFetchSignature.js', () => ({ default: vi.fn(async () => 'SIG') }));
vi.mock('./connect/keepalive.js', () => ({
  KEEPALIVE_ALARM: 'wsConnectKeepalive',
  startKeepalive: vi.fn(),
  stopKeepalive: vi.fn()
}));
vi.mock('./selfTick.js', () => ({ startSelfTick: vi.fn(), stopSelfTick: vi.fn() }));
vi.mock('@/partials/functions', async () => {
  const { default: networkTest } = await vi.importActual('@/partials/functions/networkTest.js');

  return {
    getCurrentDevice: vi.fn(),
    sendPush: (...a) => sendPush(...a),
    getNTPTime: vi.fn(async () => 1700000000000),
    networkTest,
    deletePush: vi.fn()
  };
});

import generateEphemeralKeys from './connect/generateEphemeralKeys.js';
import { startConnectPush, startConnectQR } from './wsManager.js';
import { resetState } from './wsState.js';

const DEVICE = { id: 'DEV-1', name: 'Pixel 8', sessionId: 'AAECAw==', scheme: 2 };

describe('startConnectPush — the socket cannot be opened', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    resetState();
    waitForOpenError = null;
    await storage.setItem('local:devices', [DEVICE]);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the server connection error for a WebSocket error', async () => {
    waitForOpenError = new TwoFasError(TwoFasError.internalErrors.websocketError);

    const result = await startConnectPush(DEVICE.id);

    expect(result).toEqual({ status: 'error', message: 'error_server_connection' });
    expect(sendPush).not.toHaveBeenCalled();
  });

  it('keeps the general error when sending the push fails', async () => {
    sendPush.mockRejectedValueOnce(new TwoFasError(TwoFasError.errors.sendPush));

    const result = await startConnectPush(DEVICE.id);

    expect(result).toEqual({ status: 'error', message: 'error_general' });
  });
});

describe('connecting while the browser storage fails', () => {
  const storageError = () => new TwoFasError(TwoFasError.errors.generateEphemeralKeys, {
    event: new Error('Invalid call to browser.storage.local.set(). Disk I/O error.')
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    resetState();
    waitForOpenError = null;
    await storage.setItem('local:devices', [DEVICE]);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the storage message for a push connect', async () => {
    generateEphemeralKeys.mockRejectedValueOnce(storageError());

    expect(await startConnectPush(DEVICE.id)).toEqual({ status: 'error', message: 'error_storage_unavailable' });
  });

  it('returns the storage message for a QR connect', async () => {
    generateEphemeralKeys.mockRejectedValueOnce(storageError());

    expect(await startConnectQR()).toEqual({ status: 'error', message: 'error_storage_unavailable' });
  });

  it('keeps the general message when the keys fail for another reason', async () => {
    generateEphemeralKeys.mockRejectedValueOnce(new TwoFasError(TwoFasError.errors.generateEphemeralKeys, { event: new TypeError('boom') }));

    expect(await startConnectQR()).toEqual({ status: 'error', message: 'error_general' });
  });
});
