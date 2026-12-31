// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Controls the browser activates itself: Enter or Space on them fires a click event, which reports the submit.
* @type {string}
*/
const NATIVE_CONTROL_SELECTOR = 'button, input, select, textarea, summary, a[href]';

/**
* Function to tell whether a keydown activates a control that is a button only by its role (e.g. div role="button").
* The browser fires no click event for it: the page submits from the keydown itself, so the keydown is the only sign
* of the submit. Whether the control belongs to a login form is decided by the caller.
* @param {KeyboardEvent} e - The keydown event.
* @param {Element} target - The element the event was dispatched to.
* @return {boolean} True when Enter or Space was pressed on such a control.
*/
const isRoleButtonActivation = (e, target) => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || typeof target.closest !== 'function') {
    return false;
  }

  const control = target.closest('[role="button"]');

  return Boolean(control && !control.matches(NATIVE_CONTROL_SELECTOR) && !target.closest(NATIVE_CONTROL_SELECTOR));
};

/**
* Function to tell whether a keydown submits a login form: Enter pressed by the user (not dispatched from a script,
* not confirming composed text) in a password field, a tracked field or any field of a form with a password, or
* Enter or Space pressed on a control that is a button only by its role.
* @param {KeyboardEvent} e - The keydown event.
* @param {HTMLInputElement[]} allInputs - The tracked input elements.
* @return {boolean} True when the keydown submits a login form.
*/
const isSubmitKeydown = (e, allInputs) => {
  if (!e || e.isComposing || e.isTrusted === false) {
    return false;
  }

  const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
  const target = (path && path[0]) || e.target;

  if (!target) {
    return false;
  }

  if (isRoleButtonActivation(e, target)) {
    return true;
  }

  if (e.key !== 'Enter' || target.tagName !== 'INPUT') {
    return false;
  }

  const isTracked = target.getAttribute?.('twofas-pass-id') || allInputs.includes(target);
  const form = target.closest?.('form');
  const formHasPassword = form ? form.querySelector('input[type="password"]') : null;

  return Boolean(isTracked || formHasPassword || target.type === 'password');
};

export default isSubmitKeydown;
