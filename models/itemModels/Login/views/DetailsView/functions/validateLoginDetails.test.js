// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import validateLoginDetails from './validateLoginDetails';

const getMessage = key => key;
const LAB_NAME = '\u{1F525}\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}Długa nazwa\u{1F9EA} ABCDEFGHIJ'.repeat(10);

/**
* Function to build form values of a Login item.
* @param {Object} content - The item content.
* @return {Object} The form values.
*/
const values = content => ({ content: { name: 'Example', username: 'john', ...content } });

describe('validateLoginDetails', () => {
  it('lets the password be updated when the name and username set on the phone are longer than 255 characters', () => {
    const errors = validateLoginDetails(
      values({ name: 'n'.repeat(400), username: 'u'.repeat(400) }),
      { passwordEditable: true },
      getMessage
    );

    expect(errors).toEqual({});
  });

  it('lets other fields be updated when the name set on the phone has only spaces', () => {
    expect(validateLoginDetails(values({ name: '   ' }), { tagsEditable: true }, getMessage)).toEqual({});
  });

  it('rejects an edited name that is empty or longer than 255 characters', () => {
    expect(validateLoginDetails(values({ name: '  ' }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_required' });
    expect(validateLoginDetails(values({ name: 'n'.repeat(256) }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_max_length' });
  });

  it('counts characters, not UTF-16 code units, in an edited name', () => {
    expect(validateLoginDetails(values({ name: LAB_NAME }), { nameEditable: true }, getMessage)).toEqual({});
    expect(validateLoginDetails(values({ name: '\u{1F525}'.repeat(256) }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_max_length' });
  });

  it('rejects an edited username longer than 255 characters and accepts 255 emoji', () => {
    expect(validateLoginDetails(values({ username: 'u'.repeat(256) }), { usernameEditable: true }, getMessage)).toEqual({ username: 'details_username_max_length' });
    expect(validateLoginDetails(values({ username: '\u{1F525}'.repeat(255) }), { usernameEditable: true }, getMessage)).toEqual({});
  });

  it('does not check the username typed on the phone (usernameMobile)', () => {
    expect(validateLoginDetails(values({ username: 'u'.repeat(256) }), { usernameEditable: true, usernameMobile: true }, getMessage)).toEqual({});
  });
});
