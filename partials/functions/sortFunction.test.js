// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import sortFunction from './sortFunction';

const item = (name, createdAt) => ({ content: { name }, createdAt });
const names = items => items.map(entry => entry.content.name ?? null);

describe('sortFunction', () => {
  it('sorts by name whatever the case', () => {
    expect(names(sortFunction([item('b', 1), item('A', 2), item('c', 3)]))).toEqual(['A', 'b', 'c']);
    expect(names(sortFunction([item('b', 1), item('A', 2), item('c', 3)], 'za'))).toEqual(['c', 'b', 'A']);
  });

  it('keeps the named items in order when some items have no name', () => {
    const input = () => [item('d', 1), item('c', 2), item(undefined, 3), item('b', 4), item('a', 5), item(undefined, 6), item('e', 7), item('0', 8)];

    expect(names(sortFunction(input()))).toEqual([null, null, '0', 'a', 'b', 'c', 'd', 'e']);
    expect(names(sortFunction(input(), 'za'))).toEqual(['e', 'd', 'c', 'b', 'a', '0', null, null]);
  });

  it('orders items of the same name by creation time', () => {
    expect(sortFunction([item('a', 3), item('a', 1), item('a', 2)]).map(entry => entry.createdAt)).toEqual([1, 2, 3]);
    expect(sortFunction([item('a', 3), item('a', 1), item('a', 2)], 'za').map(entry => entry.createdAt)).toEqual([3, 2, 1]);
  });

  it('sorts by creation time', () => {
    expect(sortFunction([item('a', 2), item('b', 3), item('c', 1)], 'newest').map(entry => entry.createdAt)).toEqual([3, 2, 1]);
    expect(sortFunction([item('a', 2), item('b', 3), item('c', 1)], 'oldest').map(entry => entry.createdAt)).toEqual([1, 2, 3]);
  });
});
