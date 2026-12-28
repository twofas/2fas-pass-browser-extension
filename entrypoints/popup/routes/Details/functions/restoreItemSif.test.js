// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => key }));

import Login from '@/models/itemModels/Login';
import PaymentCard from '@/models/itemModels/PaymentCard';
import restoreItemSif from './restoreItemSif';

const BASE = {
  id: '11111111-1111-4111-8111-111111111111',
  deviceId: '22222222-2222-4222-8222-222222222222',
  vaultId: '33333333-3333-4333-8333-333333333333',
  createdAt: 1,
  updatedAt: 2,
  securityType: 2
};

const login = content => new Login({ ...BASE, content: { iconType: 0, ...content } });

describe('restoreItemSif', () => {
  it('takes the password back from the stored item and keeps the other pending edits', () => {
    const original = login({ name: 'Bank', username: 'jan', uris: [{ text: 'https://a.example', matcher: 0 }, { text: 'https://b.example', matcher: 0 }], s_password: 'b3JpZ2luYWw=' });
    const edited = login({ name: 'Bank (new)', username: 'jan', uris: [{ text: 'https://changed.example', matcher: 1 }], s_password: 'ZWRpdGVk' }).toJSON();

    const restored = restoreItemSif(Login, edited, original, 's_password').toJSON();

    expect(restored.content.s_password).toBe('b3JpZ2luYWw=');
    expect(restored.content.name).toBe('Bank (new)');
    expect(restored.content.uris).toEqual([{ text: 'https://changed.example', matcher: 1 }]);
  });

  it('returns a new instance and leaves the edited item as it was', () => {
    const original = login({ s_password: 'b3JpZ2luYWw=' });
    const edited = login({ s_password: 'ZWRpdGVk' });

    const restored = restoreItemSif(Login, edited.toJSON(), original, 's_password');

    expect(restored).toBeInstanceOf(Login);
    expect(edited.toJSON().content.s_password).toBe('ZWRpdGVk');
  });

  it('restores only the named secret field of a payment card', () => {
    const card = content => new PaymentCard({ ...BASE, content });
    const original = card({ name: 'Card', s_cardNumber: 'b3JpZ051bQ==', s_securityCode: 'b3JpZ0NvZGU=' });
    const edited = card({ name: 'Card', s_cardNumber: 'ZWRpdE51bQ==', s_securityCode: 'ZWRpdENvZGU=' }).toJSON();

    const restored = restoreItemSif(PaymentCard, edited, original, 's_cardNumber').toJSON();

    expect(restored.content.s_cardNumber).toBe('b3JpZ051bQ==');
    expect(restored.content.s_securityCode).toBe('ZWRpdENvZGU=');
  });
});
