// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { describe, it, expect } from 'vitest';
import validateWifiDetails from './validateWifiDetails';

const getMessage = key => key;

/**
* Function to build form values of a Wi-Fi item.
* @param {Object} content - The item content.
* @return {Object} The form values.
*/
const values = content => ({ content: { name: 'Home', ssid: 'home-net', ...content } });

describe('validateWifiDetails', () => {
  it('lets the password be updated when the name and SSID set on the phone are longer than 255 characters', () => {
    const errors = validateWifiDetails(
      values({ name: 'n'.repeat(400), ssid: 's'.repeat(400) }),
      { wifiPasswordEditable: true },
      getMessage
    );

    expect(errors).toEqual({});
  });

  it('lets other fields be updated when the name set on the phone has only spaces', () => {
    expect(validateWifiDetails(values({ name: ' ' }), { hiddenEditable: true }, getMessage)).toEqual({});
  });

  it('rejects an edited name that is empty or longer than 255 characters', () => {
    expect(validateWifiDetails(values({ name: '' }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_required' });
    expect(validateWifiDetails(values({ name: '\u{1F525}'.repeat(256) }), { nameEditable: true }, getMessage)).toEqual({ name: 'details_name_max_length' });
    expect(validateWifiDetails(values({ name: '\u{1F525}'.repeat(255) }), { nameEditable: true }, getMessage)).toEqual({});
  });

  it('rejects an edited SSID longer than 255 characters', () => {
    expect(validateWifiDetails(values({ ssid: 's'.repeat(256) }), { ssidEditable: true }, getMessage)).toEqual({ ssid: 'details_wifi_ssid_max_length' });
    expect(validateWifiDetails(values({ ssid: '\u{1F525}'.repeat(255) }), { ssidEditable: true }, getMessage)).toEqual({});
  });

  it('still checks the notes only when they are edited', () => {
    expect(validateWifiDetails(values({ notes: 'x'.repeat(16385) }), {}, getMessage)).toEqual({});
    expect(validateWifiDetails(values({ notes: 'x'.repeat(16385) }), { notesEditable: true }, getMessage)).toEqual({ notes: 'details_wifi_notes_max_length' });
  });
});
