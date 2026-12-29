// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import isNewWindowHash from './isNewWindowHash';

describe('isNewWindowHash', () => {
  it('recognises the hash the background opens a separate popup window with', () => {
    expect(isNewWindowHash('#/fetch/ref-04b85924-7820-43af-bff8-690490ee0254?newWindow')).toBe(true);
    expect(isNewWindowHash('#/?newWindow')).toBe(true);
  });

  it('does not take the toolbar popup for a separate window', () => {
    expect(isNewWindowHash('')).toBe(false);
    expect(isNewWindowHash('#/settings/preferences')).toBe(false);
    expect(isNewWindowHash('#/details/newWindow')).toBe(false);
    expect(isNewWindowHash(undefined)).toBe(false);
  });
});
