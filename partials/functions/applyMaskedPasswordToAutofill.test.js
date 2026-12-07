// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const decryptValueFromTransmission = vi.fn();
const encryptValueForTransmission = vi.fn();

vi.mock('./decryptValueFromTransmission', () => ({ default: (...args) => decryptValueFromTransmission(...args) }));
vi.mock('./encryptValueForTransmission', () => ({ default: (...args) => encryptValueForTransmission(...args) }));

import applyMaskedPasswordToAutofill, { collectMaskedPasswordGroups } from './applyMaskedPasswordToAutofill';

const PASSWORD = 'Abcdefghij#2026';
const maskedFrame = (positions, boxCount, extra = {}) => ({ status: 'ok', canAutofillPassword: true, canAutofillRegularPassword: false, maskedPasswordGroups: [{ positions, boxCount }], ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  decryptValueFromTransmission.mockResolvedValue({ status: 'ok', data: PASSWORD });
  encryptValueForTransmission.mockImplementation(async value => ({ status: 'ok', data: `enc(${value})` }));
});

describe('applyMaskedPasswordToAutofill', () => {
  it('leaves the message unchanged when no frame has masked password fields', async () => {
    const actionData = { password: PASSWORD, cryptoAvailable: false };

    const result = await applyMaskedPasswordToAutofill(actionData, [{ status: 'ok', canAutofillPassword: true, canAutofillRegularPassword: true, maskedPasswordGroups: [] }]);

    expect(result.actionData).toBe(actionData);
    expect(decryptValueFromTransmission).not.toHaveBeenCalled();
  });

  it('leaves a message without a password unchanged', async () => {
    const actionData = { username: 'user', cryptoAvailable: true };

    const result = await applyMaskedPasswordToAutofill(actionData, [maskedFrame([1, 2], 10)]);

    expect(result.actionData).toBe(actionData);
  });

  it('replaces the whole password with the characters asked for when the page has only masked password fields', async () => {
    const result = await applyMaskedPasswordToAutofill({ password: PASSWORD, cryptoAvailable: false }, [maskedFrame([0, 4, 14], 32)]);

    expect(result.actionData.password).toBeUndefined();
    expect(JSON.parse(result.actionData.maskedPassword)).toEqual({ groups: [{ positions: [0, 4, 14], boxCount: 32, characters: ['A', 'e', '6'] }] });
  });

  it('decrypts the transport-encrypted password and encrypts the characters again', async () => {
    const result = await applyMaskedPasswordToAutofill({ password: 'cipher', cryptoAvailable: true }, [maskedFrame([1, 2], 32)]);

    expect(decryptValueFromTransmission).toHaveBeenCalledWith('cipher');
    expect(result.actionData.password).toBeUndefined();
    expect(result.actionData.maskedPassword).toBe(`enc(${JSON.stringify({ groups: [{ positions: [1, 2], boxCount: 32, characters: ['b', 'c'] }] })})`);
    expect(encryptValueForTransmission.mock.calls[0][0]).not.toContain(PASSWORD);
  });

  it('keeps the whole password when a frame also has a regular password field', async () => {
    const frames = [maskedFrame([1, 2], 32), { status: 'ok', canAutofillPassword: true, canAutofillRegularPassword: true, maskedPasswordGroups: [] }];

    const result = await applyMaskedPasswordToAutofill({ password: PASSWORD, cryptoAvailable: false }, frames);

    expect(result.actionData.password).toBe(PASSWORD);
    expect(JSON.parse(result.actionData.maskedPassword).groups).toHaveLength(1);
  });

  it('sends no characters for a group the password does not fit', async () => {
    const frames = [
      maskedFrame([1, 20], 32),
      { maskedPasswordGroups: [{ positions: [0, 1, 2, 3], boxCount: 4 }] }
    ];

    const result = await applyMaskedPasswordToAutofill({ password: PASSWORD, cryptoAvailable: false }, frames);

    expect(result.actionData.password).toBeUndefined();
    expect(JSON.parse(result.actionData.maskedPassword)).toEqual({ groups: [] });
  });

  it('fails when the password cannot be decrypted', async () => {
    decryptValueFromTransmission.mockResolvedValue({ status: 'error' });

    expect(await applyMaskedPasswordToAutofill({ password: 'cipher', cryptoAvailable: true }, [maskedFrame([1], 8)])).toEqual({ status: 'error' });
  });

  it('fails when the characters cannot be encrypted', async () => {
    encryptValueForTransmission.mockResolvedValue({ status: 'error' });

    expect(await applyMaskedPasswordToAutofill({ password: 'cipher', cryptoAvailable: true }, [maskedFrame([1], 8)])).toEqual({ status: 'error' });
  });
});

describe('collectMaskedPasswordGroups', () => {
  it('drops malformed groups and repeats', () => {
    const frames = [
      maskedFrame([1, 2], 10),
      maskedFrame([1, 2], 10),
      { maskedPasswordGroups: [{ positions: [2, 1], boxCount: 10 }, { positions: [1, 10], boxCount: 10 }, { positions: [], boxCount: 10 }, { positions: [1.5], boxCount: 10 }, { positions: [1], boxCount: 1000 }] },
      false,
      undefined
    ];

    expect(collectMaskedPasswordGroups(frames)).toEqual([{ positions: [1, 2], boxCount: 10 }]);
  });
});
