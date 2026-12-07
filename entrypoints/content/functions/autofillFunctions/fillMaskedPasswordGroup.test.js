// @vitest-environment jsdom
// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('@/partials/functions/isVisible', () => ({ default: () => false }));
vi.mock('./animateAutofilledInput', () => ({ default: () => {} }));

import fillMaskedPasswordGroup from './fillMaskedPasswordGroup';

afterEach(() => {
  document.body.innerHTML = '';
});

/**
* Builds a group of boxes; the ones at the given positions are the boxes the page asks for.
* @param {number} count - Number of boxes.
* @param {number[]} required - Positions the page asks for.
* @param {Object} [options] - Box options.
* @param {boolean} [options.shown=true] - What checkVisibility() answers for the boxes asked for.
* @param {{width: number, height: number}} [options.size] - Rendered size of the boxes asked for.
* @return {{inputs: HTMLInputElement[], required: Array<{input: HTMLInputElement, position: number}>, valid: boolean}} The group.
*/
const buildGroup = (count, required, { shown = true, size = { width: 23, height: 0 } } = {}) => {
  const inputs = Array.from({ length: count }, (_, index) => {
    const input = document.createElement('input');
    input.type = 'password';
    input.maxLength = 1;
    input.disabled = !required.includes(index);
    input.checkVisibility = () => shown;
    input.getBoundingClientRect = () => ({ ...size, top: 0, left: 0, right: size.width, bottom: size.height, x: 0, y: 0 });
    document.body.appendChild(input);

    return input;
  });

  return { inputs, required: required.map(position => ({ input: inputs[position], position })), valid: true };
};

const approve = (boxCount, positions, characters) => [{ boxCount, positions, characters }];

describe('fillMaskedPasswordGroup', () => {
  it('types the approved characters into the boxes the page asks for', () => {
    const group = buildGroup(10, [1, 4, 7]);

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 7], ['b', 'e', 'h']))).toBe(true);
    expect(group.required.map(({ input }) => input.value)).toEqual(['b', 'e', 'h']);
  });

  it('fills boxes the page keeps 0 pixels high until they get focus', () => {
    const group = buildGroup(10, [1, 4, 7], { size: { width: 23, height: 0 } });

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 7], ['b', 'e', 'h']))).toBe(true);
  });

  it('fills nothing without characters approved for exactly this row', () => {
    const group = buildGroup(10, [1, 4, 7]);

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 8], ['b', 'e', 'i']))).toBe(false);
    expect(fillMaskedPasswordGroup(group, approve(12, [1, 4, 7], ['b', 'e', 'h']))).toBe(false);
    expect(fillMaskedPasswordGroup(group, [])).toBe(false);
    expect(group.inputs.every(input => input.value === '')).toBe(true);
  });

  it('fills nothing when a box the page asks for is hidden', () => {
    const group = buildGroup(10, [1, 4, 7], { shown: false });

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 7], ['b', 'e', 'h']))).toBe(false);
    expect(group.inputs.every(input => input.value === '')).toBe(true);
  });

  it('fills nothing when a box the page asks for has no size at all', () => {
    const group = buildGroup(10, [1, 4, 7], { size: { width: 0, height: 0 } });

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 7], ['b', 'e', 'h']))).toBe(false);
  });

  it('fills nothing for a group whose positions cannot be trusted', () => {
    const group = { ...buildGroup(10, [1, 4, 7]), valid: false };

    expect(fillMaskedPasswordGroup(group, approve(10, [1, 4, 7], ['b', 'e', 'h']))).toBe(false);
  });

  it('fills nothing when an approved value is not one character fitting the maxlength of its box', () => {
    expect(fillMaskedPasswordGroup(buildGroup(10, [0, 2]), approve(10, [0, 2], ['a', 'cd']))).toBe(false);
    expect(fillMaskedPasswordGroup(buildGroup(10, [0, 2]), approve(10, [0, 2], ['a', '\u{1F511}']))).toBe(false);
  });
});
