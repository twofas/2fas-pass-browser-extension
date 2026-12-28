// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import getSecretDigest, { createSecretSalt } from './getSecretDigest';
import autoClearAction from './autoClearAction';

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

const requestFor = async value => {
  const salt = createSecretSalt();

  return { salt, digest: await getSecretDigest(value, salt) };
};

describe('autoClearAction', () => {
  beforeEach(() => {
    clipboardText = '';
    stubClipboard();
    vi.spyOn(browser.runtime, 'sendMessage');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(['123', '4111111111111111', '98765432', 'true', 'Password1'])('clears the value "%s" from its digest, without the local key', async value => {
    clipboardText = value;

    const result = await autoClearAction(await requestFor(value));

    expect(result).toEqual({ status: 'ok' });
    expect(clipboardText).toBe('');
    expect(browser.runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('keeps a clipboard that holds something else and answers that it was checked', async () => {
    clipboardText = 'other';

    const result = await autoClearAction(await requestFor('123'));

    expect(result).toEqual({ status: 'ok' });
    expect(clipboardText).toBe('other');
  });

  it('answers with an error when the clipboard cannot be read', async () => {
    clipboardText = '123';
    navigator.clipboard.readText.mockRejectedValue(new Error('Document is not focused'));

    const result = await autoClearAction(await requestFor('123'));

    expect(result).toEqual({ status: 'error' });
    expect(clipboardText).toBe('123');
  });
});
