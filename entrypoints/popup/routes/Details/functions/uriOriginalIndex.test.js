// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import { withOriginalIndexes, getOriginalUri } from './uriOriginalIndex';

const STORED = [{ text: 'https://a.example', matcher: 0 }, { text: 'https://b.example', matcher: 1 }, { text: 'https://c.example', matcher: 2 }];

let counter = 0;
const createTempId = () => `id-${counter++}`;

describe('URI rows and the stored URIs they came from', () => {
  it('restores B, not A, when B is cancelled after A was removed', () => {
    const rows = withOriginalIndexes(STORED, createTempId);
    const afterRemovingA = rows.slice(1);

    expect(getOriginalUri(STORED, afterRemovingA[0], 0)).toEqual(STORED[1]);
    expect(getOriginalUri(STORED, afterRemovingA[1], 1)).toEqual(STORED[2]);
  });

  it('has no stored URI for a row added while editing, even at a position a stored URI had', () => {
    const rows = withOriginalIndexes(STORED, createTempId).slice(0, 2);
    const added = { text: 'https://new.example', matcher: 0, new: true, _tempId: 'x', _originalIndex: null };

    expect(getOriginalUri(STORED, added, rows.length)).toBeNull();
  });

  it('keeps the positions of rows restored from the popup state', () => {
    const rows = withOriginalIndexes(STORED, createTempId).slice(1);

    expect(withOriginalIndexes(rows, createTempId).map(row => row._originalIndex)).toEqual([1, 2]);
    expect(withOriginalIndexes(rows, createTempId).map(row => row._tempId)).toEqual(rows.map(row => row._tempId));
  });

  it('falls back to the row position for a row restored without its original position', () => {
    expect(getOriginalUri(STORED, { text: 'x', matcher: 0, new: false, _tempId: 'old' }, 2)).toEqual(STORED[2]);
  });

  it('returns an empty list for no URIs', () => {
    expect(withOriginalIndexes(undefined, createTempId)).toEqual([]);
  });
});
