// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import getSecretDigest, { createSecretSalt } from './getSecretDigest';
import clearClipboardByDigest from './clearClipboardByDigest';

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

const digestOf = async value => {
  const salt = createSecretSalt();

  return { salt, digest: await getSecretDigest(value, salt) };
};

describe('clearClipboardByDigest', () => {
  beforeEach(() => {
    clipboardText = '';
    stubClipboard();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['123', '4111111111111111', ' Password1 ', 'https://github.com/', 'line one\nline two'])('clears the clipboard that still holds the copied value "%s"', async value => {
    const { salt, digest } = await digestOf(value);
    clipboardText = value;

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(true);

    expect(clipboardText).toBe('');
  });

  it('keeps a clipboard that holds something else and still counts as checked', async () => {
    const { salt, digest } = await digestOf('Password1');
    clipboardText = 'Password1 ';

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(true);

    expect(clipboardText).toBe('Password1 ');
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('counts an empty clipboard as checked', async () => {
    const { salt, digest } = await digestOf('Password1');

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(true);

    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('reports a clipboard that cannot be read, so the check can run again', async () => {
    const { salt, digest } = await digestOf('Password1');
    clipboardText = 'Password1';
    navigator.clipboard.readText.mockRejectedValue(new Error('Document is not focused'));

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(false);

    expect(clipboardText).toBe('Password1');
  });

  it('reports a clipboard that cannot be written', async () => {
    const { salt, digest } = await digestOf('Password1');
    clipboardText = 'Password1';
    navigator.clipboard.writeText.mockRejectedValue(new Error('denied'));

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(false);
  });

  it('reports a page without Web Crypto as unable to check and leaves the clipboard alone', async () => {
    const { salt, digest } = await digestOf('Password1');
    clipboardText = 'Password1';
    vi.stubGlobal('crypto', {});

    await expect(clearClipboardByDigest(salt, digest)).resolves.toBe(false);

    expect(clipboardText).toBe('Password1');
    expect(navigator.clipboard.readText).not.toHaveBeenCalled();
  });
});
