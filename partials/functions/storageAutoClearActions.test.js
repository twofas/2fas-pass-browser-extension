// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import getSecretDigest, { createSecretSalt } from './getSecretDigest';
import storageAutoClearActions from './storageAutoClearActions';

const KEY = 'session:autoClearActions';

let clipboardText = '';

const stubClipboard = () => {
  vi.stubGlobal('navigator', {
    clipboard: {
      readText: vi.fn(async () => clipboardText),
      writeText: vi.fn(async text => {
        clipboardText = text;
      })
    }
  });
};

const queueActionFor = async value => {
  const salt = createSecretSalt();

  await storage.setItem(KEY, [{ salt, digest: await getSecretDigest(value, salt), timestamp: 1 }]);
};

describe('storageAutoClearActions', () => {
  beforeEach(async () => {
    clipboardText = '';
    stubClipboard();
    await storage.setItem(KEY, []);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not touch the clipboard without a waiting action', async () => {
    clipboardText = 'Password1';

    await storageAutoClearActions();

    expect(navigator.clipboard.readText).not.toHaveBeenCalled();
    expect(clipboardText).toBe('Password1');
  });

  it('clears the copied value from its digest alone, with no item to read it from', async () => {
    clipboardText = 'Password1';
    await queueActionFor('Password1');

    await storageAutoClearActions();

    expect(clipboardText).toBe('');
    await expect(storage.getItem(KEY)).resolves.toEqual([]);
  });

  it('keeps a clipboard that holds something else and drops the action', async () => {
    clipboardText = 'something else';
    await queueActionFor('Password1');

    await storageAutoClearActions();

    expect(clipboardText).toBe('something else');
    await expect(storage.getItem(KEY)).resolves.toEqual([]);
  });

  it('keeps the action when the clipboard cannot be read, for the next focus', async () => {
    clipboardText = 'Password1';
    await queueActionFor('Password1');
    navigator.clipboard.readText.mockRejectedValueOnce(new Error('Document is not focused'));

    await storageAutoClearActions();

    expect(clipboardText).toBe('Password1');
    await expect(storage.getItem(KEY)).resolves.toHaveLength(1);

    await storageAutoClearActions();

    expect(clipboardText).toBe('');
    await expect(storage.getItem(KEY)).resolves.toEqual([]);
  });
});
