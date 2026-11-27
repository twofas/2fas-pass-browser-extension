// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import setUsernameSkips from '@/partials/inputFunctions/setUsernameSkips';
import getAutofillPasswordInputs from '@/partials/inputFunctions/getAutofillPasswordInputs';
import getLoginInputs from './autofillFunctions/getLoginInputs';

/**
* Function to check and set autofill inputs. Also reports the masked password (partial password) groups whose
* positions can be trusted — the positions asked for and the number of boxes, never any value — so the sender can
* send only the characters they need, and whether the frame has a regular password field that needs the whole password.
* @return {{canAutofillPassword: boolean, canAutofillUsername: boolean, canAutofillRegularPassword: boolean, passwordInputsCount: number, usernameInputsCount: number, maskedPasswordGroups: Array<{positions: number[], boxCount: number}>}} Autofill capability status.
*/
const checkAutofillInputs = () => {
  const { passwordInputs, passwordForms, usernameInputs, maskedPasswordGroups = [] } = getLoginInputs();

  setUsernameSkips(passwordInputs, usernameInputs, false, passwordForms);

  const maskedPasswordBoxes = new Set(maskedPasswordGroups.flatMap(group => group.inputs));
  const regularPasswordInputs = passwordInputs.filter(input => !maskedPasswordBoxes.has(input));

  const result = {
    canAutofillPassword: passwordInputs.length > 0 || maskedPasswordGroups.length > 0,
    canAutofillUsername: usernameInputs.length > 0,
    canAutofillRegularPassword: getAutofillPasswordInputs(regularPasswordInputs, usernameInputs).length > 0,
    passwordInputsCount: passwordInputs.length,
    usernameInputsCount: usernameInputs.length,
    maskedPasswordGroups: maskedPasswordGroups
      .filter(group => group.valid)
      .map(group => ({ positions: group.required.map(({ position }) => position), boxCount: group.inputs.length }))
  };

  logger.debug(LOGGER_CONSTANTS.CATEGORIES.AUTOFILL, 'ContentScript-FormDetect - inputs scanned', result);

  return result;
};

export default checkAutofillInputs;
