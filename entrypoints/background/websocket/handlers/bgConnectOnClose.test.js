// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const wsNotify = vi.fn();

vi.mock('@/utils/getMessage.js', () => ({
  getMessage: key => key,
  initI18n: vi.fn(),
  resetI18nCache: vi.fn(),
  getI18nState: () => ({ lang: 'en', messages: {}, isInitialized: true })
}));
vi.mock('../wsNotify.js', () => ({ default: (...a) => wsNotify(...a) }));
vi.mock('../wsSessionPersistence.js', () => ({ clearWsSession: vi.fn(async () => {}) }));
vi.mock('../connect/keepalive.js', () => ({ stopKeepalive: vi.fn(async () => {}) }));
vi.mock('../selfTick.js', () => ({ stopSelfTick: vi.fn() }));

import bgConnectOnClose from './bgConnectOnClose.js';
import { SOCKET_PATHS } from '@/constants';
import { wsState, resetState } from '../wsState.js';

const socketData = path => ({ uuid: 'U-1', path });

const toastMessages = () => wsNotify.mock.calls.filter(([type]) => type === 'toast').map(([, payload]) => payload.message);

describe('bgConnectOnClose — a connection that could not be opened', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetState();
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([SOCKET_PATHS.CONNECT.QR, SOCKET_PATHS.CONNECT.PUSH])('shows the server connection error for an abnormal close (1006) on %s', async path => {
    wsState._socketData = socketData(path);

    await bgConnectOnClose({ code: 1006, wasClean: false }, socketData(path));

    expect(toastMessages()).toEqual(['error_server_connection']);
  });

  it('marks the QR view as failed', async () => {
    wsState._socketData = socketData(SOCKET_PATHS.CONNECT.QR);

    await bgConnectOnClose({ code: 1006, wasClean: false }, socketData(SOCKET_PATHS.CONNECT.QR));

    expect(wsState.socketError).toBe(true);
  });

  it('shows no network connection when the browser is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    wsState._socketData = socketData(SOCKET_PATHS.CONNECT.QR);

    await bgConnectOnClose({ code: 1006, wasClean: false }, socketData(SOCKET_PATHS.CONNECT.QR));

    expect(toastMessages()).toEqual(['error_no_network_connection']);
  });

  it('keeps the general error for a close sent by the server', async () => {
    wsState._socketData = socketData(SOCKET_PATHS.CONNECT.QR);

    await bgConnectOnClose({ code: WEBSOCKET_STATES.INVALID_MESSAGE_ERROR, wasClean: true }, socketData(SOCKET_PATHS.CONNECT.QR));

    expect(toastMessages()).toEqual(['error_general']);
  });
});
