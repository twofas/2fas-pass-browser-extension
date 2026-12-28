// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// Spec: autofillCard() never writes a value longer than a field's maxlength. A card number split over several short
// fields is filled part by part; a field the value does not fit is left empty and reported.

import { describe, it, expect, vi, beforeEach } from 'vitest';

const inputSetValueMock = vi.fn();
const inputs = {};

vi.mock('./autofillFunctions/inputSetValue', () => ({ default: (...args) => inputSetValueMock(...args) }));
vi.mock('./autofillFunctions/decryptTransmittedValue', () => ({ default: vi.fn() }));
vi.mock('./autofillFunctions/checkCrossDomainFramePermission', () => ({ default: () => ({ allowed: true }) }));
vi.mock('./autofillFunctions/getShadowRoots', () => ({ default: () => [] }));
vi.mock('@/partials/inputFunctions/getPaymentCardNumberInputs', () => ({ default: () => inputs.cardNumber }));
vi.mock('@/partials/inputFunctions/getPaymentCardholderNameInputs', () => ({ default: () => inputs.cardholderName }));
vi.mock('@/partials/inputFunctions/getPaymentCardExpirationDateInputs', () => ({ default: () => inputs.expirationDate }));
vi.mock('@/partials/inputFunctions/getPaymentCardSecurityCodeInputs', () => ({ default: () => inputs.securityCode }));
vi.mock('@/partials/inputFunctions/getPaymentCardIssuerInputs', () => ({ default: () => inputs.cardIssuer }));

import autofillCard from './autofillCard';

const createInput = (name, maxLength = -1, form = null) => ({ name, maxLength, form, getAttribute: () => null });
const filledValues = () => inputSetValueMock.mock.calls.map(call => [call[0].name, call[1]]);
const fill = request => autofillCard({ cryptoAvailable: false, iframePermissionGranted: true, ...request });

describe('autofillCard and maxlength', () => {
  beforeEach(() => {
    inputSetValueMock.mockClear();
    inputs.cardNumber = [];
    inputs.cardholderName = [];
    inputs.expirationDate = [];
    inputs.securityCode = [];
    inputs.cardIssuer = [];
  });

  it('splits the card number over four fields of four characters', async () => {
    const form = {};

    inputs.cardNumber = [1, 2, 3, 4].map(index => createInput(`cardnumber${index}`, 4, form));

    const result = await fill({ cardNumber: '4111 2222 3333 4444' });

    expect(result.status).toBe('ok');
    expect(filledValues()).toEqual([['cardnumber1', '4111'], ['cardnumber2', '2222'], ['cardnumber3', '3333'], ['cardnumber4', '4444']]);
  });

  it('splits a 15-digit number over fields of 4, 6 and 5 characters', async () => {
    const form = {};

    inputs.cardNumber = [createInput('a', 4, form), createInput('b', 6, form), createInput('c', 5, form)];

    await fill({ cardNumber: '3782 822463 10005' });

    expect(filledValues()).toEqual([['a', '3782'], ['b', '822463'], ['c', '10005']]);
  });

  it('splits the number in each form on its own', async () => {
    const first = {};
    const second = {};

    inputs.cardNumber = [
      ...[1, 2, 3, 4].map(index => createInput(`first${index}`, 4, first)),
      ...[1, 2, 3, 4].map(index => createInput(`second${index}`, 4, second))
    ];

    await fill({ cardNumber: '4111222233334444' });

    expect(filledValues()).toHaveLength(8);
    expect(filledValues()[4]).toEqual(['second1', '4111']);
  });

  it('writes nothing into short fields that do not add up to the number and reports the number as not filled', async () => {
    const form = {};

    inputs.cardNumber = [createInput('a', 4, form), createInput('b', 4, form), createInput('c', 4, form)];

    const result = await fill({ cardNumber: '4111222233334444' });

    expect(filledValues()).toEqual([]);
    expect(result.status).toBe('partial');
    expect(result.failedFields).toEqual(['cardNumber']);
  });

  it('fills the whole number into a field it fits and skips a short field next to it', async () => {
    inputs.cardNumber = [createInput('whole', 19), createInput('short', 4)];

    const result = await fill({ cardNumber: '4111222233334444' });

    expect(result.status).toBe('ok');
    expect(filledValues()).toEqual([['whole', '4111222233334444']]);
  });

  it('does not write a four-digit security code into a field of three characters', async () => {
    inputs.securityCode = [createInput('cvc', 3)];

    const result = await fill({ securityCode: '1234' });

    expect(filledValues()).toEqual([]);
    expect(result.failedFields).toEqual(['securityCode']);
  });

  it('writes the security code only into the fields it fits', async () => {
    inputs.securityCode = [createInput('cvc3', 3), createInput('cvc4', 4), createInput('free')];

    const result = await fill({ securityCode: '1234' });

    expect(result.status).toBe('ok');
    expect(filledValues()).toEqual([['cvc4', '1234'], ['free', '1234']]);
  });
});
