// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import getRequestState from './getRequestState';

const ROUTE = { action: 'sifRequest', from: 'details', data: { itemId: 'route' }, originalData: { a: 1 } };
const BACKGROUND = { action: 'sifRequest', from: 'details', data: { itemId: 'background' } };

describe('getRequestState', () => {
  it('uses the navigation state when the view was opened with one', () => {
    expect(getRequestState(ROUTE, BACKGROUND)).toBe(ROUTE);
  });

  it('uses the request held by the background in a popup that was opened again', () => {
    expect(getRequestState(null, BACKGROUND)).toBe(BACKGROUND);
    expect(getRequestState({}, BACKGROUND)).toBe(BACKGROUND);
  });

  it('has no request when neither side has an action', () => {
    expect(getRequestState(null, null)).toBeNull();
    expect(getRequestState(undefined, { data: {} })).toBeNull();
  });
});
