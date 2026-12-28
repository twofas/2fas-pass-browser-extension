// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Words in a field's name or id that mark an expiry date of something other than a payment card
* (a travel document, a licence, a membership, an insurance policy).
*/
const paymentCardExpirationDateDeniedKeywords = /* @__PURE__ */ Object.freeze([
  'passport',
  'paszport',
  'reisepass',
  'license',
  'licence',
  'prawo_jazdy',
  'prawojazdy',
  'fuehrerschein',
  'fuhrerschein',
  'permit',
  'document',
  'dokument',
  'ausweis',
  'membership',
  'subscription',
  'insurance',
  'warranty',
  'certificate',
  'voucher',
  'coupon'
]);

export default paymentCardExpirationDateDeniedKeywords;
