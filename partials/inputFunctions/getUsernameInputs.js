// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { ignoredTypes, userNameSelectors, userNameAttributes, userNameWords, userNameDeniedKeywords, personalInfoDeniedKeywords, personalInfoDeniedAutocompleteValues } from '@/constants';
import isVisible from '../functions/isVisible';
import getShadowRoots from '../../entrypoints/content/functions/autofillFunctions/getShadowRoots';
import uniqueElementOnly from '@/partials/functions/uniqueElementOnly';
import hasParentContextDeniedKeyword from '../functions/hasParentContextDeniedKeyword';
import { containsDeniedWord, resolveLabelledByText } from './shared';
import { isRevealedPasswordInput } from './revealedPasswordInputs';
import isNotCredentialField from './isNotCredentialField';

const userNameWordsLower = userNameWords.map(word => word.toLowerCase());
let cachedIgnoredTypes = null;
let cachedUserNameSelector = null;

/**
* Returns the ignored input types selector string, computed once and cached for the content script lifetime.
* @return {string} The ignored types selector suffix.
*/
const getIgnoredTypes = () => {
  if (cachedIgnoredTypes === null) {
    cachedIgnoredTypes = ignoredTypes({ allowUsernameTypes: true });
  }

  return cachedIgnoredTypes;
};

/**
* Returns the combined username selector string, computed once and cached for the content script lifetime.
* The ignored types are not appended to every selector: with ~1700 selectors that made a selector of ~750 KB,
* which took the CSS engine hundreds of milliseconds per query. They are checked on the matches instead
* (isNotIgnoredType), which selects the same elements.
* @return {string} The username CSS selector.
*/
const getUserNameSelector = () => {
  if (cachedUserNameSelector === null) {
    cachedUserNameSelector = userNameSelectors().join(', ');
  }

  return cachedUserNameSelector;
};

/**
* Checks if an element is not excluded by the ignored input types.
* @param {Element} element - The element to check.
* @return {boolean} True if the element is not of an ignored type.
*/
const isNotIgnoredType = element => element.matches(`*${getIgnoredTypes()}`);

/**
* Filters out inputs that contain denied keywords in their name, id, or parent elements, password fields
* revealed by a "show password" toggle, and one-time code, card and Social Security Number fields.
* For an input that shares a form with a password field, only the parent elements inside that form are
* checked: the form is a login form, whatever the page layout around it is called (e.g. "contact-form"),
* while a newsletter box inside a page-wide form is still rejected.
* @param {HTMLInputElement} input - The input element to check.
* @param {Set<HTMLFormElement>} passwordFormsSet - The forms that contain a password input.
* @return {boolean} True if the input should be kept, false otherwise.
*/
const filterDeniedKeywords = (input, passwordFormsSet) => {
  if (isRevealedPasswordInput(input) || isNotCredentialField(input, { username: true })) {
    return false;
  }

  const name = input.name || '';
  const id = input.id || '';
  const autocomplete = (input.getAttribute('autocomplete') || '').toLowerCase().trim();
  const hasDeniedWord = containsDeniedWord(name, userNameDeniedKeywords) || containsDeniedWord(id, userNameDeniedKeywords);

  if (hasDeniedWord) {
    return false;
  }

  if (autocomplete && personalInfoDeniedAutocompleteValues.some(val => autocomplete.includes(val))) {
    return false;
  }

  if (containsDeniedWord(name, personalInfoDeniedKeywords) || containsDeniedWord(id, personalInfoDeniedKeywords)) {
    return false;
  }

  const form = input.closest('form');
  const parentContextBoundary = form && passwordFormsSet.has(form) ? form : null;

  if (hasParentContextDeniedKeyword(input, parentContextBoundary)) {
    return false;
  }

  return true;
};

/**
* Checks if an input matches username-related attributes or has a matching label.
* @param {HTMLInputElement} input - The input element to check.
* @param {Map<string, HTMLLabelElement>} labelMap - Map of label `for` values to label elements within the root node.
* @return {boolean} True if input matches username criteria.
*/
const matchesUsernameInput = (input, labelMap) => {
  const matchesAttribute = userNameAttributes.some(attribute => {
    let attrValue = input.getAttribute(attribute);

    if (!attrValue) {
      return false;
    }

    // aria-labelledby holds IDREFs, not literal text — resolve to the referenced elements' text.
    if (attribute === 'aria-labelledby') {
      attrValue = resolveLabelledByText(input, attrValue);

      if (!attrValue) {
        return false;
      }
    }

    const lowerAttrValue = attrValue.toLowerCase();

    return userNameWordsLower.some(word => lowerAttrValue.includes(word));
  });

  if (matchesAttribute) {
    return true;
  }

  if (input.id) {
    const label = labelMap.get(input.id);
    const labelText = label?.textContent?.toLowerCase();

    if (labelText && userNameWordsLower.some(word => labelText.includes(word))) {
      return true;
    }
  }

  return false;
};

/**
* Gets the username input elements from a root node (document or shadow root).
* @param {Document|ShadowRoot} rootNode - The root node to search in.
* @param {string} userNameSelector - The CSS selector for username inputs.
* @return {HTMLInputElement[]} The array of username input elements found.
*/
const getUsernameInputsFromRoot = (rootNode, userNameSelector) => {
  const userNameInputs = Array.from(rootNode.querySelectorAll(userNameSelector)).filter(isNotIgnoredType);
  const allInputs = rootNode.querySelectorAll(`input${getIgnoredTypes()}`);
  const labelMap = new Map();

  rootNode.querySelectorAll('label[for]').forEach(label => {
    const forValue = label.getAttribute('for');

    if (forValue && !labelMap.has(forValue)) {
      labelMap.set(forValue, label);
    }
  });

  allInputs.forEach(input => {
    if (matchesUsernameInput(input, labelMap)) {
      userNameInputs.push(input);
    }
  });

  return userNameInputs;
};

/**
* Checks if an input is inside one of the given forms.
* @param {HTMLInputElement} input - The input element to check.
* @param {Set<HTMLFormElement>} formsSet - The set of forms to check against.
* @return {boolean} True if input is inside one of the forms.
*/
const isInputInForms = (input, formsSet) => {
  if (!formsSet || formsSet.size === 0) {
    return false;
  }

  return formsSet.has(input.closest('form'));
};

/**
* Gets the username input elements from the document, including those inside shadow DOMs.
* Prioritizes inputs that share a form with password inputs.
* @param {HTMLFormElement[]|null} passwordForms - The password form elements to search within.
* @param {ShadowRoot[]|null} [shadowRoots] - Precomputed shadow roots to reuse for the current pass; the DOM is scanned only when omitted.
* @return {HTMLInputElement[]} The array of username input elements.
*/
const getUsernameInputs = (passwordForms = null, shadowRoots = null) => {
  const userNameSelector = getUserNameSelector();
  const regularInputs = getUsernameInputsFromRoot(document, userNameSelector);
  const resolvedShadowRoots = Array.isArray(shadowRoots) ? shadowRoots : getShadowRoots();
  const shadowInputs = resolvedShadowRoots.flatMap(
    root => getUsernameInputsFromRoot(root, userNameSelector)
  );
  const userNameInputs = [...regularInputs, ...shadowInputs];

  if (passwordForms && Array.isArray(passwordForms) && userNameInputs.length === 0) {
    const tryInputSelector = 'input' + getIgnoredTypes() + ':not([type="password"])';

    passwordForms.forEach(form => {
      if (!(form instanceof HTMLFormElement)) {
        return;
      }

      const candidates = Array.from(form.querySelectorAll(tryInputSelector))
        .filter(input => isVisible(input) && !isRevealedPasswordInput(input) && !isNotCredentialField(input, { username: true }));

      if (candidates.length === 0) {
        return;
      }

      const firstPasswordInput = Array.from(form.querySelectorAll('input'))
        .find(input => input.type === 'password' || isRevealedPasswordInput(input));
      let chosen = null;

      if (firstPasswordInput) {
        candidates.forEach(candidate => {
          const passwordFollowsCandidate = (candidate.compareDocumentPosition(firstPasswordInput) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

          if (passwordFollowsCandidate) {
            chosen = candidate;
          }
        });
      }

      if (!chosen) {
        chosen = candidates[0];
      }

      userNameInputs.push(chosen);
    });
  }

  const passwordFormsSet = new Set(Array.isArray(passwordForms) ? passwordForms : []);
  const visibleInputs = userNameInputs.filter(input => isVisible(input));
  const uniqueInputs = visibleInputs.filter(uniqueElementOnly);
  const filteredInputs = uniqueInputs.filter(input => filterDeniedKeywords(input, passwordFormsSet));

  if (passwordFormsSet.size > 0 && filteredInputs.length > 0) {
    const inputsInPasswordForms = filteredInputs.filter(input => isInputInForms(input, passwordFormsSet));

    if (inputsInPasswordForms.length > 0) {
      return inputsInPasswordForms;
    }
  }

  return filteredInputs;
};

export default getUsernameInputs;
