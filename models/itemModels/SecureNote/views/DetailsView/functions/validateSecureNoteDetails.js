// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import trimNote from '@/partials/functions/trimNote';
import { isItemTextTooLong } from '@/partials/functions/itemTextLength';

/**
* Function to validate the Secure Note details form before an update. Only edited fields are checked: values set on the phone must not block updates of other fields.
* @param {Object} values - The form values.
* @param {Object} data - The popup state data (editable flags).
* @param {Function} getMessage - The i18n message getter.
* @return {Object} The errors keyed by field name (nested under `content` for the note fields); empty when the form is valid.
*/
const validateSecureNoteDetails = (values, data, getMessage) => {
  const errors = {};

  if (data?.nameEditable) {
    if (!values?.content?.name?.trim()) {
      errors.name = getMessage('details_name_required');
    } else if (isItemTextTooLong(values.content.name)) {
      errors.name = getMessage('details_name_max_length');
    }
  }

  if (data?.sifEditable) {
    const tempText = values?.editedSif || '';

    if (trimNote(tempText).length > 16384) {
      if (errors?.content === undefined) {
        errors.content = {};
      }

      errors.content.s_text = getMessage('details_secure_note_text_max_length');
    }
  }

  if (data?.additionalInfoEditable && values?.content?.additionalInfo && trimNote(values.content.additionalInfo).length > 16384) {
    if (errors?.content === undefined) {
      errors.content = {};
    }

    errors.content.additionalInfo = getMessage('details_additional_info_max_length');
  }

  return errors;
};

export default validateSecureNoteDetails;
