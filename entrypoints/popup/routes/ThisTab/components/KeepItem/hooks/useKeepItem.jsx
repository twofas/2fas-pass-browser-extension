// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { useCallback } from 'react';
import { toast } from 'react-toastify';
import keepItem from '../functions/keepItem';
import dontKeepItem from '../functions/dontKeepItem';

/**
* Hook for managing keep password popup actions.
* @param {Object} state - The location state containing password data.
* @param {Function} setAutofillFailed - Function to set autofill failed state.
* @return {Object} Object containing handleKeepPassword and handleDontKeepPassword callback functions.
*/
export const useKeepItem = (state, setAutofillFailed) => {
  const handleKeepItem = useCallback(async () => {
    try {
      await keepItem(state);
    } catch (e) {
      await CatchError(e);
      showToast(getMessage('error_general'), 'error');
    }

    window.history.replaceState({}, '');
    setAutofillFailed(false);

    if (state?.toastId) {
      toast.dismiss(state?.toastId);
    }
  }, [state, setAutofillFailed]);

  const handleDontKeepItem = useCallback(() => {
    dontKeepItem(state).catch(CatchError);
    setAutofillFailed(false);
    window.history.replaceState({}, '');

    if (state?.toastId) {
      toast.dismiss(state?.toastId);
    }
  }, [state, setAutofillFailed]);

  return { handleKeepItem, handleDontKeepItem };
};
