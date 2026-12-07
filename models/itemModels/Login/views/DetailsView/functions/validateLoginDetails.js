// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { isItemTextTooLong } from '@/partials/functions/itemTextLength';

/**
* Function to validate the Login details form before an update. Only edited fields are checked: values set on the phone have no length limit there and must not block updates of other fields.
* @param {Object} values - The form values.
* @param {Object} data - The popup state data (editable flags).
* @param {Function} getMessage - The i18n message getter.
* @return {Object} The errors keyed by field name; empty when the form is valid.
*/
const validateLoginDetails = (values, data, getMessage) => {
  const errors = {};

  if (data?.nameEditable) {
    if (!values?.content?.name?.trim()) {
      errors.name = getMessage('details_name_required');
    } else if (isItemTextTooLong(values.content.name)) {
      errors.name = getMessage('details_name_max_length');
    }
  }

  if (data?.usernameEditable && !data?.usernameMobile && isItemTextTooLong(values?.content?.username)) {
    errors.username = getMessage('details_username_max_length');
  }

  return errors;
};

export default validateLoginDetails;
