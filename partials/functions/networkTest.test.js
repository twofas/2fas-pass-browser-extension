// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import networkTest from './networkTest.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('networkTest', () => {
  it('reports no network connection when the browser is offline', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true }));
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('fetch', fetchMock);

    expect(await networkTest('error_server_connection')).toBe('error_no_network_connection');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a connection error when the API health check fails', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('NetworkError'); }));

    expect(await networkTest('error_server_connection')).toBe('error_connection_error');
  });

  it('reports a connection error when the API health check is not ok', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));

    expect(await networkTest('error_server_connection')).toBe('error_connection_error');
  });

  it('returns the given message when the network and the API are reachable', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));

    expect(await networkTest('error_server_connection')).toBe('error_server_connection');
  });
});
