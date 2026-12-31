// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import getPromptInputType from './getPromptInputType';

/**
* How many ancestors of a form-less control are searched for the password field.
* @type {number}
*/
const MAX_FORMLESS_DEPTH = 6;

/**
* Function to get the parent of an element in the composed tree: the parent element, or the host of the shadow root
* the element is a direct child of.
* @param {Element} element - The element.
* @return {Element|null} The parent, or null at the top of the document.
*/
const getComposedParent = element => element?.parentElement || element?.getRootNode?.()?.host || null;

/**
* Function to tell whether an element contains another one, looking through shadow roots (a design-system field keeps
* the real input in the shadow root of a custom element).
* @param {Element} ancestor - The possible ancestor.
* @param {Element} element - The element.
* @return {boolean} True when the ancestor is the element or holds it, shadow roots included.
*/
const composedContains = (ancestor, element) => {
  let node = element;

  while (node) {
    if (node === ancestor) {
      return true;
    }

    node = getComposedParent(node);
  }

  return false;
};

/**
* Function to find the form an element belongs to, looking through shadow roots.
* @param {Element} element - The element.
* @return {HTMLFormElement|null} The form, or null.
*/
const getComposedForm = element => {
  if (element.form) {
    return element.form;
  }

  let node = element;

  while (node) {
    if (node.tagName === 'FORM') {
      return node;
    }

    node = getComposedParent(node);
  }

  return null;
};

/**
* Function to tell whether an element (a submit control, a field or a form) belongs to the login form of a tracked
* password field: the same form, or without a form, a block at most 6 ancestors up that holds the password field.
* Shadow roots are looked through on both sides: the field or the control may sit in the shadow root of a custom element.
* @param {Element} element - The element.
* @param {HTMLInputElement[]} allInputs - The tracked input elements.
* @return {boolean} True when the element belongs to a login form.
*/
const isInLoginForm = (element, allInputs) => {
  if (!element || !Array.isArray(allInputs)) {
    return false;
  }

  const passwordInputs = allInputs.filter(input => input?.isConnected && getPromptInputType(input) === 'password');

  if (passwordInputs.length <= 0) {
    return false;
  }

  if (passwordInputs.includes(element)) {
    return true;
  }

  const form = getComposedForm(element);

  if (form) {
    return passwordInputs.some(input => input.form === form || composedContains(form, input));
  }

  let node = getComposedParent(element);

  for (let depth = 0; depth < MAX_FORMLESS_DEPTH && node && node !== document.body && node !== document.documentElement; depth++) {
    const ancestor = node;

    if (passwordInputs.some(input => composedContains(ancestor, input))) {
      return true;
    }

    node = getComposedParent(node);
  }

  return false;
};

export default isInLoginForm;
