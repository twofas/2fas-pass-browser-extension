// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { storePendingFetchRequest, takePendingFetchRequest, isPendingFetchRequestReference } from './pendingFetchRequest';

const REQUEST = { action: 'addData', from: 'savePrompt', data: { content: { s_password: { value: 'S3cret!', action: 'set' } } } };

describe('pendingFetchRequest', () => {
  beforeEach(async () => {
    await storage.removeItem('session:pendingFetchRequest');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns a reference that carries nothing of the request', async () => {
    const reference = await storePendingFetchRequest(REQUEST);

    expect(isPendingFetchRequestReference(reference)).toBe(true);
    expect(reference).not.toContain('S3cret!');
    expect(reference).toMatch(/^ref-[0-9a-f-]{36}$/);
  });

  it('gives the request back once', async () => {
    const reference = await storePendingFetchRequest(REQUEST);

    expect(await takePendingFetchRequest(reference)).toEqual(REQUEST);
    expect(await takePendingFetchRequest(reference)).toBeNull();
    expect(await storage.getItem('session:pendingFetchRequest')).toBeNull();
  });

  it('gives nothing for another reference and still removes the stored request', async () => {
    await storePendingFetchRequest(REQUEST);

    expect(await takePendingFetchRequest('ref-00000000-0000-4000-8000-000000000000')).toBeNull();
    expect(await storage.getItem('session:pendingFetchRequest')).toBeNull();
  });

  it('gives nothing for a request older than the connection timeout', async () => {
    vi.useFakeTimers();

    const reference = await storePendingFetchRequest(REQUEST);

    vi.advanceTimersByTime(1000 * 60 * config.webSocketInternalTimeout + 1);

    expect(await takePendingFetchRequest(reference)).toBeNull();
  });

  it('does not take a JSON route parameter for a reference', () => {
    expect(isPendingFetchRequestReference('%7B%22action%22%3A%22sifRequest%22%7D')).toBe(false);
    expect(isPendingFetchRequestReference(undefined)).toBe(false);
  });
});
