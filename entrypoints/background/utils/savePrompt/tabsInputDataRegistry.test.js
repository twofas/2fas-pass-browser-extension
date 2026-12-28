// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { registerTabsInputData, forgetTabInputData } from './tabsInputDataRegistry';

describe('tabsInputDataRegistry', () => {
  it('drops the typed values of one tab in the object the background keeps', () => {
    const tabsInputData = { 5: { 'frame-0': { username: 'jan', password: 'wrong' } }, 6: { 'frame-0': { username: 'ewa' } } };

    registerTabsInputData(tabsInputData);

    expect(forgetTabInputData(5)).toBe(true);
    expect(tabsInputData).toEqual({ 5: {}, 6: { 'frame-0': { username: 'ewa' } } });
  });

  it('does nothing without a tab', () => {
    const tabsInputData = { 5: { a: 1 } };

    registerTabsInputData(tabsInputData);

    expect(forgetTabInputData(undefined)).toBe(false);
    expect(tabsInputData).toEqual({ 5: { a: 1 } });
  });
});
