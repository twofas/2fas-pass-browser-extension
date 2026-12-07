// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import validateSecureNoteDetails from './validateSecureNoteDetails';

const getMessage = key => key;

/**
* Function to build form values of a Secure Note item.
* @param {Object} content - The item content.
* @param {Object} rest - Other form values.
* @return {Object} The form values.
*/
const values = (content, rest = {}) => ({ content: { name: 'Note', ...content }, ...rest });

describe('validateSecureNoteDetails', () => {
  it('lets the text be updated when the name and additional info set on the phone are too long', () => {
    const errors = validateSecureNoteDetails(
      values({ name: 'n'.repeat(400), additionalInfo: 'a'.repeat(16385) }, { editedSif: 'secret' }),
      { sifEditable: true },
      getMessage
    );

    expect(errors).toEqual({});
  });

  it('lets other fields be updated when the name set on the phone has only spaces', () => {
    expect(validateSecureNoteDetails(values({ name: '  ' }), { tierEditable: true }, getMessage)).toEqual({});
  });

  it('rejects an edited name that is empty or longer than 255 characters', () => {
    expect(validateSecureNoteDetails(values({ name: '' }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_required' });
    expect(validateSecureNoteDetails(values({ name: '\u{1F525}'.repeat(256) }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_max_length' });
    expect(validateSecureNoteDetails(values({ name: '\u{1F525}'.repeat(255) }), { nameEditable: true }, getMessage)).toEqual({});
  });

  it('rejects edited text and additional info longer than 16384 characters', () => {
    expect(validateSecureNoteDetails(values({}, { editedSif: 'x'.repeat(16385) }), { sifEditable: true }, getMessage))
      .toEqual({ content: { s_text: 'details_secure_note_text_max_length' } });
    expect(validateSecureNoteDetails(values({ additionalInfo: 'a'.repeat(16385) }), { additionalInfoEditable: true }, getMessage))
      .toEqual({ content: { additionalInfo: 'details_additional_info_max_length' } });
  });
});
