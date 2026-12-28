// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import getCancelNavigation from './getCancelNavigation';

describe('getCancelNavigation', () => {
  it('returns to the details view without a state, so the pending edits and their flags stay together', () => {
    expect(getCancelNavigation({ from: 'details', data: { deviceId: 'd', vaultId: 'v', itemId: 'i' } }, false)).toEqual({ to: '/details/d/v/i', options: undefined });
  });

  it('returns to the add-new form with the values the user had typed', () => {
    const originalData = { name: 'x' };

    expect(getCancelNavigation({ from: 'add-new', originalData, model: 'Login' }, false)).toEqual({ to: '/add-new/Login', options: { state: { data: originalData, from: 'fetch' } } });
  });

  it.each(['contextMenu', 'shortcut', 'savePrompt', 'share-import'])('goes to the main view for a request from %s', from => {
    expect(getCancelNavigation({ from }, false)).toEqual({ to: '/', options: undefined });
  });

  it('goes back when nothing says where the request came from', () => {
    expect(getCancelNavigation(null, false)).toEqual({ to: -1, options: undefined });
  });

  it('goes to the main view after a connection error', () => {
    expect(getCancelNavigation(null, true)).toEqual({ to: '/', options: undefined });
  });
});
