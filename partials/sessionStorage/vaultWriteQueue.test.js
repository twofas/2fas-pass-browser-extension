// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';
import enqueueVaultWrite from './vaultWriteQueue';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
* Runs two read-modify-write tasks on one shared value, started together.
* @return {Promise<string[]>} The value after both tasks.
*/
const runTwoWriters = async () => {
  let stored = [];

  const writer = (name, delay) => enqueueVaultWrite(async () => {
    const snapshot = [...stored];

    await wait(delay);
    stored = [...snapshot, name];
  });

  await Promise.all([writer('first', 20), writer('second', 1)]);

  return stored;
};

describe('enqueueVaultWrite', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs the writes one after another, so neither undoes the other', async () => {
    await expect(runTwoWriters()).resolves.toEqual(['first', 'second']);
  });

  it('does the same in a browser without Web Locks', async () => {
    vi.stubGlobal('navigator', {});

    await expect(runTwoWriters()).resolves.toEqual(['first', 'second']);
  });

  it('gives back the result of the write and lets the next write run after a failed one', async () => {
    await expect(enqueueVaultWrite(async () => { throw new Error('write failed'); })).rejects.toThrow('write failed');
    await expect(enqueueVaultWrite(async () => 'saved')).resolves.toBe('saved');

    vi.stubGlobal('navigator', {});

    await expect(enqueueVaultWrite(async () => { throw new Error('write failed'); })).rejects.toThrow('write failed');
    await expect(enqueueVaultWrite(async () => 'saved')).resolves.toBe('saved');
  });
});
