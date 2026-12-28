// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getPaymentCardNumberInputs from '@/partials/inputFunctions/getPaymentCardNumberInputs';
import getPaymentCardholderNameInputs from '@/partials/inputFunctions/getPaymentCardholderNameInputs';
import getPaymentCardExpirationDateInputs from '@/partials/inputFunctions/getPaymentCardExpirationDateInputs';
import getPaymentCardSecurityCodeInputs from '@/partials/inputFunctions/getPaymentCardSecurityCodeInputs';
import getPaymentCardIssuerInputs from '@/partials/inputFunctions/getPaymentCardIssuerInputs';
import { createPaymentCardLabelPass } from '@/partials/inputFunctions/paymentCardLabels';
import { resolvePaymentCardIssuerKey, findPaymentCardIssuerOption } from '@/partials/inputFunctions/paymentCardIssuerMatch';
import { isIssuerRadioUsable } from '@/partials/inputFunctions/getPaymentCardIssuerRadioGroups';
import trimString from '@/partials/functions/trimString';
import inputSetValue from './autofillFunctions/inputSetValue';
import fitsMaxLength from './autofillFunctions/fitsMaxLength';
import planCardNumberFill from './autofillFunctions/planCardNumberFill';
import getShadowRoots from './autofillFunctions/getShadowRoots';
import decryptTransmittedValue from './autofillFunctions/decryptTransmittedValue';
import checkCrossDomainFramePermission from './autofillFunctions/checkCrossDomainFramePermission';
import { AUTOFILL_RESULT_CODES } from '@/constants';

/**
* Parses expiration date string into month and year components.
* @param {string} expirationDate - The expiration date string (e.g., "12/25", "12/2025", "1225").
* @return {{month: string, year: string, monthNumeric: number, yearFull: string, yearShort: string}} Parsed date components.
*/
const parseExpirationDate = expirationDate => {
  if (!expirationDate) {
    return { month: '', year: '', monthNumeric: 0, yearFull: '', yearShort: '' };
  }

  let month = '';
  let year = '';

  if (expirationDate.includes('/')) {
    const parts = expirationDate.split('/');
    month = parts[0];
    year = parts[1];
  } else if (expirationDate.length === 4) {
    month = expirationDate.substring(0, 2);
    year = expirationDate.substring(2, 4);
  } else if (expirationDate.length === 6) {
    month = expirationDate.substring(0, 2);
    year = expirationDate.substring(2, 6);
  }

  const monthNumeric = parseInt(month, 10);
  const yearFull = year.length === 2 ? '20' + year : year;
  const yearShort = year.length === 4 ? year.substring(2, 4) : year;

  const result = {
    month: month.padStart(2, '0'),
    year,
    monthNumeric,
    yearFull,
    yearShort
  };

  return result;
};

/**
* Gets month name from month number.
* @param {number} monthNum - The month number (1-12).
* @return {string} The month name in English.
*/
const getMonthName = monthNum => {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return months[monthNum - 1] || '';
};

/**
* Sets value for a select element by finding matching option.
* @param {HTMLSelectElement} select - The select element.
* @param {string} value - The value to set.
* @param {string[]} alternateValues - Alternative values to try.
* @return {boolean} True if value was set successfully.
*/
const setSelectValue = (select, value, alternateValues = []) => {
  const valuesToTry = [value, ...alternateValues];

  for (const val of valuesToTry) {
    const valLower = val.toLowerCase();

    for (const option of select.options) {
      const optionValue = option.value.toLowerCase();
      const optionText = option.text.toLowerCase();

      if (optionValue === valLower || optionText === valLower) {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
        return true;
      }
    }
  }

  for (const val of valuesToTry) {
    const valLower = val.toLowerCase();

    for (const option of select.options) {
      const optionValue = option.value.toLowerCase();
      const optionText = option.text.toLowerCase();

      if (optionValue.includes(valLower) || optionText.includes(valLower)) {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
        return true;
      }
    }
  }

  return false;
};

const cardAutofillOptions = { respectSkipAttribute: false };

/**
* Splits a full name into given name (first name) and family name (last name).
* @param {string} fullName - The full name string to split.
* @return {{givenName: string, familyName: string}} Object with given and family name parts.
*/
const splitFullName = fullName => {
  if (!fullName || typeof fullName !== 'string') {
    return { givenName: '', familyName: '' };
  }

  const trimmedName = fullName.trim();
  const nameParts = trimmedName.split(/\s+/);

  if (nameParts.length === 0) {
    return { givenName: '', familyName: '' };
  }

  if (nameParts.length === 1) {
    return { givenName: nameParts[0], familyName: '' };
  }

  const givenName = nameParts[0];
  const familyName = nameParts.slice(1).join(' ');

  return { givenName, familyName };
};

/**
* Sets cardholder name value for an input based on its type.
* @param {{element: HTMLInputElement, type: string}} inputData - The input data object with element and type.
* @param {string} fullName - The full cardholder name.
* @param {{givenName: string, familyName: string}} splitName - The split name parts.
* @return {void}
*/
const setCardholderNameValue = (inputData, fullName, splitName) => {
  const { element, type } = inputData;

  if (type === 'given') {
    inputSetValue(element, splitName.givenName, cardAutofillOptions);
  } else if (type === 'family') {
    inputSetValue(element, splitName.familyName, cardAutofillOptions);
  } else if (type === 'additional') {
    // Middle name is not derivable from a full cardholder name; leave the field untouched
    // rather than writing the entire name into it.
  } else {
    inputSetValue(element, fullName, cardAutofillOptions);
  }
};

/**
* Sets expiration date value for an input or select element.
* @param {Object} inputData - The input data object with element, type, and isSelect properties.
* @param {Object} parsedDate - The parsed date object.
* @return {{success: boolean, type: string}} Result object indicating success and field type.
*/
const setExpirationDateValue = (inputData, parsedDate) => {
  const { element, type, isSelect } = inputData;
  let success = true;

  if (type === 'month') {
    if (isSelect) {
      const monthName = getMonthName(parsedDate.monthNumeric);
      success = setSelectValue(element, parsedDate.month, [
        String(parsedDate.monthNumeric),
        monthName,
        monthName.substring(0, 3)
      ]);
    } else {
      inputSetValue(element, parsedDate.month, cardAutofillOptions);
    }
  } else if (type === 'year') {
    if (isSelect) {
      success = setSelectValue(element, parsedDate.yearFull, [parsedDate.yearShort]);
    } else {
      const yearValue = element.maxLength === 2 ? parsedDate.yearShort : parsedDate.yearFull;
      inputSetValue(element, yearValue, cardAutofillOptions);
    }
  } else if (type === 'combined') {
    if (isSelect) {
      const combinedValue = `${parsedDate.month}/${parsedDate.yearShort}`;
      success = setSelectValue(element, combinedValue, [
        `${parsedDate.month}/${parsedDate.yearFull}`,
        `${parsedDate.monthNumeric}/${parsedDate.yearShort}`,
        `${parsedDate.monthNumeric}/${parsedDate.yearFull}`
      ]);
    } else {
      let combinedValue;
      const placeholder = (element.getAttribute('placeholder') || '').toLowerCase();
      const expectsFourDigitYear = placeholder.includes('yyyy') || placeholder.includes('mm/yyyy');

      if (element.maxLength === 5) {
        combinedValue = `${parsedDate.month}/${parsedDate.yearShort}`;
      } else if (element.maxLength === 7 || expectsFourDigitYear) {
        combinedValue = `${parsedDate.month}/${parsedDate.yearFull}`;
      } else if (element.maxLength === 4) {
        combinedValue = `${parsedDate.month}${parsedDate.yearShort}`;
      } else {
        combinedValue = `${parsedDate.month}/${parsedDate.yearShort}`;
      }

      inputSetValue(element, combinedValue, cardAutofillOptions);
    }
  }

  return { success, type };
};

/**
* Picks the option of a brand select that names the card issuer and notifies the page; a select without such an
* option is left as it is.
* @param {HTMLSelectElement} select - The brand select.
* @param {string} issuerValue - The card issuer to set.
* @return {void}
*/
const setIssuerSelectValue = (select, issuerValue) => {
  const option = findPaymentCardIssuerOption(select, issuerValue);

  if (!option || select.value === option.value) {
    return;
  }

  select.value = option.value;
  select.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
};

/**
* Checks the radio of the card's brand in a brand radio group with a click, as the user would, so the page gets
* its click/input/change events; no radio value is ever written. Nothing happens when the brand is not offered
* exactly once or its radio cannot be picked.
* @param {{radios: HTMLInputElement[], issuerKeys: string[]}} radioGroup - The brand radio group.
* @param {string} issuerValue - The card issuer to set.
* @return {void}
*/
const checkIssuerRadio = (radioGroup, issuerValue) => {
  const issuerKey = resolvePaymentCardIssuerKey(issuerValue);

  if (!issuerKey) {
    return;
  }

  const matchingRadios = radioGroup.radios.filter((radio, index) => radioGroup.issuerKeys[index] === issuerKey);

  if (matchingRadios.length !== 1) {
    return;
  }

  const [radio] = matchingRadios;

  if (radio.checked || !isIssuerRadioUsable(radio)) {
    return;
  }

  radio.click();
};

/**
* Sets the card issuer value for a select, a text input or a brand radio group.
* @param {Object} inputData - The issuer control from getPaymentCardIssuerInputs().
* @param {string} issuerValue - The card issuer value to set.
* @return {void}
*/
const setCardIssuerValue = (inputData, issuerValue) => {
  const { element, isSelect, isRadioGroup } = inputData;

  if (isRadioGroup) {
    checkIssuerRadio(inputData, issuerValue);
  } else if (isSelect) {
    setIssuerSelectValue(element, issuerValue);
  } else {
    inputSetValue(element, issuerValue, cardAutofillOptions);
  }
};

/**
* Checks if expiration date was successfully filled.
* Returns true if the combined field was filled, or if every separate month/year
* field present on the page was filled (tolerating the absence of one of them).
* @param {Array<{success: boolean, type: string}>} expirationResults - Results from expiration date autofill.
* @return {boolean} True if expiration date is considered filled.
*/
export const isExpirationDateFilled = expirationResults => {
  if (!expirationResults || expirationResults.length === 0) {
    return false;
  }

  const combinedResult = expirationResults.find(r => r.type === 'combined');

  if (combinedResult?.success) {
    return true;
  }

  // Evaluate every month/year field on the page (not just the first of each type), so a
  // duplicated month/year input that was left unfilled is not masked by an earlier success.
  const presentResults = expirationResults.filter(r => r.type === 'month' || r.type === 'year');

  return presentResults.length > 0 && presentResults.every(r => r.success);
};

/**
* Function to autofill payment card input fields with the card values trimmed; a blank value is not filled.
* @param {Object} request - The request object containing card data.
* @param {string} [request.cardholderName] - The cardholder name to fill.
* @param {string} [request.cardNumber] - The card number to fill (may be encrypted).
* @param {string} [request.expirationDate] - The expiration date to fill (may be encrypted).
* @param {string} [request.securityCode] - The security code to fill (may be encrypted).
* @param {string} [request.cardIssuer] - The card issuer/type to fill.
* @param {boolean} [request.cryptoAvailable] - Flag indicating encrypted fields need decryption.
* @param {boolean} [request.iframePermissionGranted] - Flag indicating cross-domain permission was granted.
* @return {Promise<{status: string, code?: string, message?: string, filledFields?: Object}>} The status of the autofill operation.
*/
const autofillCard = async request => {
  const shadowRoots = getShadowRoots();
  const labelPass = createPaymentCardLabelPass();
  const cardNumberInputs = getPaymentCardNumberInputs(shadowRoots, labelPass);
  const cardholderNameInputs = getPaymentCardholderNameInputs(shadowRoots);
  const expirationDateInputs = getPaymentCardExpirationDateInputs(shadowRoots, labelPass);
  const securityCodeInputs = getPaymentCardSecurityCodeInputs(shadowRoots, labelPass);
  const cardIssuerInputs = getPaymentCardIssuerInputs(shadowRoots, labelPass);

  const cardholderName = trimString(request.cardholderName);
  const cardIssuer = trimString(request.cardIssuer);
  const cardNumberEncrypted = request.cryptoAvailable && request.cardNumberEncrypted;
  const expirationDateEncrypted = request.cryptoAvailable && request.expirationDateEncrypted;
  const securityCodeEncrypted = request.cryptoAvailable && request.securityCodeEncrypted;

  const hasCardNumberData = (cardNumberEncrypted ? request.cardNumber : request.cardNumber?.replace(/\s/g, ''))?.length > 0;
  const hasCardholderNameData = cardholderName?.length > 0;
  const hasExpirationDateData = (expirationDateEncrypted ? request.expirationDate : trimString(request.expirationDate))?.length > 0;
  const hasSecurityCodeData = (securityCodeEncrypted ? request.securityCode : trimString(request.securityCode))?.length > 0;
  const hasCardIssuerData = cardIssuer?.length > 0;

  const hasCardNumberInput = cardNumberInputs.length > 0;
  const hasCardholderNameInput = cardholderNameInputs.length > 0;
  const hasExpirationDateInput = expirationDateInputs.length > 0;
  const hasSecurityCodeInput = securityCodeInputs.length > 0;
  const hasCardIssuerInput = cardIssuerInputs.length > 0;

  const canFillCardNumber = hasCardNumberData && hasCardNumberInput;
  const canFillCardholderName = hasCardholderNameData && hasCardholderNameInput;
  const canFillExpirationDate = hasExpirationDateData && hasExpirationDateInput;
  const canFillSecurityCode = hasSecurityCodeData && hasSecurityCodeInput;
  const canFillCardIssuer = hasCardIssuerData && hasCardIssuerInput;

  const filledFields = {
    cardNumber: false,
    cardholderName: false,
    expirationDate: false,
    securityCode: false,
    cardIssuer: false
  };

  if (!canFillCardNumber && !canFillCardholderName && !canFillExpirationDate && !canFillSecurityCode && !canFillCardIssuer) {
    return { status: 'error', code: AUTOFILL_RESULT_CODES.NO_INPUT_FIELDS, message: 'No input fields found', filledFields };
  }

  const { allowed } = checkCrossDomainFramePermission(request);

  if (!allowed) {
    return { status: 'cancelled', code: AUTOFILL_RESULT_CODES.CROSS_DOMAIN_DENIED, message: 'Cross-domain autofill not permitted', filledFields };
  }

  if (canFillCardholderName) {
    const splitName = splitFullName(cardholderName);
    cardholderNameInputs.forEach(inputData => setCardholderNameValue(inputData, cardholderName, splitName));
    filledFields.cardholderName = true;
  }

  if (canFillCardNumber) {
    let cardNumberValue = null;

    try {
      if (cardNumberEncrypted) {
        const decryptResult = await decryptTransmittedValue(request.cardNumber);

        if (decryptResult.status === 'ok') {
          cardNumberValue = decryptResult.data;
        }
      } else if (request.cardNumber) {
        cardNumberValue = request.cardNumber;
      }
    } catch {
      cardNumberValue = null;
    }

    const cardNumberWithoutSpaces = cardNumberValue ? cardNumberValue.replace(/\s/g, '') : '';
    cardNumberValue = null;

    if (cardNumberWithoutSpaces) {
      const cardNumberPlan = planCardNumberFill(cardNumberInputs, cardNumberWithoutSpaces);

      cardNumberPlan.forEach(({ input, value }) => {
        inputSetValue(input, value, cardAutofillOptions);
      });
      filledFields.cardNumber = cardNumberPlan.length > 0;
    }
  }

  let expirationResults = [];

  if (canFillExpirationDate) {
    let expirationDateValue = null;

    try {
      if (expirationDateEncrypted) {
        const decryptResult = await decryptTransmittedValue(request.expirationDate);

        if (decryptResult.status === 'ok') {
          expirationDateValue = trimString(decryptResult.data);
        }
      } else if (request.expirationDate) {
        expirationDateValue = trimString(request.expirationDate);
      }
    } catch {
      expirationDateValue = null;
    }

    if (expirationDateValue) {
      const parsedDate = parseExpirationDate(expirationDateValue);
      expirationDateValue = null;

      expirationResults = expirationDateInputs.map(inputData => {
        return setExpirationDateValue(inputData, parsedDate);
      });
      filledFields.expirationDate = isExpirationDateFilled(expirationResults);
    }
  }

  if (canFillSecurityCode) {
    let securityCodeValue = null;

    try {
      if (securityCodeEncrypted) {
        const decryptResult = await decryptTransmittedValue(request.securityCode);

        if (decryptResult.status === 'ok') {
          securityCodeValue = trimString(decryptResult.data);
        }
      } else if (request.securityCode) {
        securityCodeValue = trimString(request.securityCode);
      }
    } catch {
      securityCodeValue = null;
    }

    if (securityCodeValue) {
      const fittingSecurityCodeInputs = securityCodeInputs.filter(input => fitsMaxLength(input, securityCodeValue));

      fittingSecurityCodeInputs.forEach(input => {
        inputSetValue(input, securityCodeValue, cardAutofillOptions);
      });
      securityCodeValue = null;
      filledFields.securityCode = fittingSecurityCodeInputs.length > 0;
    }
  }

  if (canFillCardIssuer) {
    cardIssuerInputs.forEach(inputData => {
      setCardIssuerValue(inputData, cardIssuer);
    });
    filledFields.cardIssuer = true;
  }

  const failedCriticalFields = [];

  if (canFillCardNumber && !filledFields.cardNumber) {
    failedCriticalFields.push('cardNumber');
  }

  if (canFillExpirationDate && !filledFields.expirationDate) {
    failedCriticalFields.push('expirationDate');
  }

  if (canFillSecurityCode && !filledFields.securityCode) {
    failedCriticalFields.push('securityCode');
  }

  const missingInputFields = [];

  if (hasCardNumberData && !hasCardNumberInput) {
    missingInputFields.push('cardNumber');
  }

  if (hasExpirationDateData && !hasExpirationDateInput) {
    missingInputFields.push('expirationDate');
  }

  if (hasSecurityCodeData && !hasSecurityCodeInput) {
    missingInputFields.push('securityCode');
  }

  const anyFieldFilled = filledFields.cardNumber || filledFields.cardholderName ||
                         filledFields.expirationDate || filledFields.securityCode || filledFields.cardIssuer;

  if (failedCriticalFields.length > 0) {
    return {
      status: 'partial',
      message: 'Some critical fields could not be filled',
      failedFields: failedCriticalFields,
      missingInputFields,
      filledFields
    };
  }

  if (anyFieldFilled) {
    return { status: 'ok', filledFields, missingInputFields };
  }

  return { status: 'error', message: 'No fields were filled', filledFields, missingInputFields };
};

export default autofillCard;
