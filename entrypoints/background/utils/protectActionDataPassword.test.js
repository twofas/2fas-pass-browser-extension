// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));

import { decryptValueFromTransmission } from '@/partials/functions';
import protectActionDataPassword from './protectActionDataPassword.js';

describe('protectActionDataPassword — keep the at-rest password out of plaintext (finding #5)', () => {
  beforeEach(async () => {
    await storage.removeItem('session:lKey');
  });

  it('encrypts a plaintext password with the local key and marks it when crypto is unavailable', async () => {
    const actionData = { action: 'autofill', username: 'u', password: 'plaintext-pw', cryptoAvailable: false };

    const result = await protectActionDataPassword(actionData);

    expect(result.status).toBe('ok');
    expect(result.actionData.password).not.toBe('plaintext-pw');
    expect(result.actionData.passwordEncryptedAtRest).toBe(true);

    const dec = await decryptValueFromTransmission(result.actionData.password);
    expect(dec.data).toBe('plaintext-pw');
  });

  it('does not mutate the original actionData so the in-memory copy stays plaintext for direct fill', async () => {
    const actionData = { password: 'plaintext-pw', cryptoAvailable: false };

    const result = await protectActionDataPassword(actionData);

    expect(actionData.password).toBe('plaintext-pw');
    expect('passwordEncryptedAtRest' in actionData).toBe(false);
    expect(result.actionData).not.toBe(actionData);
  });

  it('leaves the password untouched when crypto is available (already transport-encrypted)', async () => {
    const actionData = { password: 'enc-transport', cryptoAvailable: true };

    const result = await protectActionDataPassword(actionData);

    expect(result.status).toBe('ok');
    expect(result.actionData).toBe(actionData);
    expect('passwordEncryptedAtRest' in result.actionData).toBe(false);
  });

  it('is a no-op when there is no password', async () => {
    const actionData = { cryptoAvailable: false, noPassword: true };

    const result = await protectActionDataPassword(actionData);

    expect(result.status).toBe('ok');
    expect(result.actionData).toBe(actionData);
  });
});

describe('protectActionDataPassword — characters for masked password fields', () => {
  beforeEach(async () => {
    await storage.removeItem('session:lKey');
  });

  it('encrypts plaintext maskedPassword characters with the local key and marks them when crypto is unavailable', async () => {
    const maskedPassword = JSON.stringify({ groups: [{ positions: [1, 2], boxCount: 8, characters: ['b', 'c'] }] });
    const actionData = { maskedPassword, cryptoAvailable: false };

    const result = await protectActionDataPassword(actionData);

    expect(result.status).toBe('ok');
    expect(result.actionData.maskedPassword).not.toBe(maskedPassword);
    expect(result.actionData.maskedPasswordEncryptedAtRest).toBe(true);
    expect('password' in result.actionData).toBe(false);
    expect((await decryptValueFromTransmission(result.actionData.maskedPassword)).data).toBe(maskedPassword);
  });

  it('leaves transport-encrypted maskedPassword characters untouched when crypto is available', async () => {
    const actionData = { maskedPassword: 'enc', cryptoAvailable: true };

    const result = await protectActionDataPassword(actionData);

    expect(result.actionData).toBe(actionData);
  });
});
