// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import copyValue from './copyValue.js';
import getSecretDigest from './getSecretDigest';

let writeText;

beforeEach(() => {
  vi.clearAllMocks();
  writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  vi.spyOn(storage, 'getItem').mockResolvedValue(null);
  vi.spyOn(browser.alarms, 'clear').mockResolvedValue(true);
  vi.spyOn(browser.alarms, 'create').mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('copyValue — the clipboard', () => {
  it('writes the value to the clipboard', async () => {
    await copyValue('secret');

    expect(writeText).toHaveBeenCalledWith('secret');
  });

  it.each([
    ['an empty string', ''],
    ['null', null],
    ['a non-string value', 42]
  ])('writes an empty text for %s', async (_, value) => {
    await copyValue(value);

    expect(writeText).toHaveBeenCalledWith('');
  });

  it('throws when writing to the clipboard fails', async () => {
    writeText.mockRejectedValue(new Error('denied'));

    await expect(copyValue('secret')).rejects.toThrow('Failed to copy to clipboard');
  });

  it('throws when the Clipboard API is missing', async () => {
    vi.stubGlobal('navigator', {});

    await expect(copyValue('secret')).rejects.toThrow('Clipboard API not supported');
  });
});

describe('copyValue — the digest for the clipboard auto clear', () => {
  const DIGEST_KEY = 'session:autoClearClipboardDigest';

  beforeEach(() => {
    vi.spyOn(storage, 'setItem').mockResolvedValue(undefined);
    vi.spyOn(storage, 'removeItem').mockResolvedValue(undefined);
  });

  it('stores a salted digest of the exact copied value with the alarm, never the value', async () => {
    storage.getItem.mockResolvedValue(5);

    await copyValue(' Secret1 ');

    expect(storage.setItem).toHaveBeenCalledTimes(1);

    const [key, stored] = storage.setItem.mock.calls[0];

    expect(key).toBe(DIGEST_KEY);
    expect(Object.keys(stored).sort()).toEqual(['digest', 'salt']);
    expect(stored.digest).toBe(await getSecretDigest(' Secret1 ', stored.salt));
    expect(JSON.stringify(stored)).not.toContain('Secret1');
    expect(browser.alarms.create).toHaveBeenCalledTimes(1);
    expect(browser.alarms.create).toHaveBeenCalledWith('autoClearClipboard', { delayInMinutes: 5 });
  });

  it('uses a new salt for every copy', async () => {
    storage.getItem.mockResolvedValue(5);

    await copyValue('secret');
    await copyValue('secret');

    const [first, second] = storage.setItem.mock.calls.map(call => call[1]);

    expect(first.salt).not.toBe(second.salt);
    expect(first.digest).not.toBe(second.digest);
  });

  it('removes the digest and sets no alarm when the auto clear is off', async () => {
    storage.getItem.mockResolvedValue('default');

    await copyValue('secret');

    expect(browser.alarms.clear).toHaveBeenCalledWith('autoClearClipboard');
    expect(storage.removeItem).toHaveBeenCalledWith(DIGEST_KEY);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(browser.alarms.create).not.toHaveBeenCalled();
  });

  it('removes the digest and sets no alarm for an empty value', async () => {
    storage.getItem.mockResolvedValue(5);

    await copyValue('');

    expect(browser.alarms.clear).toHaveBeenCalledWith('autoClearClipboard');
    expect(storage.removeItem).toHaveBeenCalledWith(DIGEST_KEY);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(browser.alarms.create).not.toHaveBeenCalled();
  });

  it.each(['123', '4111111111111111', '0000', 'true', 'null', '"quoted"'])('schedules the clear for the value %s, which used to be read as a number or JSON', async value => {
    storage.getItem.mockResolvedValue('5');

    await expect(copyValue(value)).resolves.toBe(true);

    const stored = storage.setItem.mock.calls[0][1];

    expect(stored.digest).toBe(await getSecretDigest(value, stored.salt));
  });

  it('keeps no digest when the alarm cannot be set', async () => {
    storage.getItem.mockResolvedValue('5');
    browser.alarms.create.mockRejectedValue(new Error('alarms unavailable'));

    await expect(copyValue('secret')).resolves.toBe(false);

    expect(storage.removeItem).toHaveBeenCalledWith(DIGEST_KEY);
  });
});
