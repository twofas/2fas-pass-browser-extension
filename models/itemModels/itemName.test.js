// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/utils/getMessage.js', () => ({ getMessage: key => key }));

import SecureNote from './SecureNote';
import Wifi from './Wifi';

const BASE = {
  id: '11111111-1111-4111-8111-111111111111',
  deviceId: '22222222-2222-4222-8222-222222222222',
  vaultId: '33333333-3333-4333-8333-333333333333',
  createdAt: 1,
  updatedAt: 2,
  securityType: 2
};

describe.each([
  ['SecureNote', SecureNote, {}],
  ['Wifi', Wifi, { securityType: 'wpa2', hidden: false }]
])('%s name', (_, Model, requiredContent) => {
  const create = content => new Model({ ...BASE, content: { ...requiredContent, ...content } });

  it('accepts an item without a name, as the mobile apps allow', () => {
    expect(create({}).toJSON().content.name).toBeUndefined();
    expect(create({ name: '' }).toJSON().content.name).toBe('');
  });

  it('accepts a text name', () => {
    expect(create({ name: 'Home' }).toJSON().content.name).toBe('Home');
  });

  it.each([[123], [{ a: 1 }], [['x']], [true]])('rejects the name %j, which is not text', name => {
    expect(() => create({ name })).toThrow(/name/);
  });
});
