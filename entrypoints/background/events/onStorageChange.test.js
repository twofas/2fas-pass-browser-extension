// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/utils/getMessage.js', () => ({
  getMessage: key => key,
  resetI18nCache: vi.fn(() => { calls.push('resetI18nCache'); }),
  initI18n: vi.fn(async () => { calls.push('initI18n'); }),
  getI18nState: vi.fn()
}));
vi.mock('./onConfiguredChange', () => ({ default: vi.fn(async () => true) }));
vi.mock('./onStorageVersionChange', () => ({ default: vi.fn(async () => true) }));
vi.mock('@/partials/sessionStorage/getKey', () => ({ default: vi.fn(async () => 'configured-key') }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => true) }));
vi.mock('../contextMenu/initContextMenu', () => ({ default: vi.fn(async () => { calls.push('initContextMenu'); }) }));

import initContextMenu from '../contextMenu/initContextMenu';
import onConfiguredChange from './onConfiguredChange';
import onStorageChange from './onStorageChange';

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe('onStorageChange', () => {
  it('rebuilds the context menu in the new language, after the texts are loaded', async () => {
    await onStorageChange({ lang: { oldValue: 'en', newValue: 'pl' } }, 'local', { state: true });

    expect(calls).toEqual(['resetI18nCache', 'initI18n', 'initContextMenu']);
  });

  it('rebuilds the context menu when its setting changes', async () => {
    await onStorageChange({ contextMenu: { oldValue: true, newValue: false } }, 'local', { state: true });

    expect(initContextMenu).toHaveBeenCalledTimes(1);
  });

  it('rebuilds the context menu once when the setting and the language change together', async () => {
    await onStorageChange({ contextMenu: { newValue: true }, lang: { newValue: 'de' } }, 'local', { state: true });

    expect(calls).toEqual(['resetI18nCache', 'initI18n', 'initContextMenu']);
  });

  it('ignores every change while the migrations run', async () => {
    await onStorageChange({ lang: { newValue: 'pl' }, contextMenu: { newValue: false } }, 'local', { state: 'running' });
    await onStorageChange({ 'configured-key': { newValue: 'x' } }, 'session', { state: 'running' });

    expect(calls).toEqual([]);
    expect(onConfiguredChange).not.toHaveBeenCalled();
  });
});
