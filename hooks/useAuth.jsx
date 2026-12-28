// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { createContext, useContext, useMemo, useEffect, useState, memo, useCallback } from 'react';
import { useNavigate } from 'react-router';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import cleanupDevices from '@/partials/functions/cleanupDevices';
import regenerateLocalKey from '@/entrypoints/background/utils/regenerateLocalKey';
import usePopupStateStore from '@/entrypoints/popup/store/popupState';
import clearSessionOnLock from '@/partials/sessionStorage/clearSessionOnLock';

const AuthStateContext = createContext();
const AuthActionsContext = createContext();

const LoadingSkeleton = memo(() => <div style={{ opacity: 0 }} />);

/**
* AuthProviderInner - The actual provider that renders after loading
* @param {ReactNode} children - The child components.
* @param {boolean} configured - The configured state.
* @param {Object} actions - The auth actions.
* @return {JSX.Element} The context provider.
*/
const AuthProviderInner = memo(({ children, configured, actions }) => {
  const stateValue = useMemo(
    () => ({ configured }),
    [configured]
  );

  return (
    <AuthActionsContext.Provider value={actions}>
      <AuthStateContext.Provider value={stateValue}>
        {children}
      </AuthStateContext.Provider>
    </AuthActionsContext.Provider>
  );
});

/**
* Function to provide authentication context.
* @param {ReactNode} children - The child components.
* @return {JSX.Element|null} The context provider or null while loading.
*/
export const AuthProvider = memo(({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [configured, setStateConfigured] = useState(false);
  const navigate = useNavigate();

  const login = useCallback(async () => {
    // The background stores the configured state before it sends the login signal
    // (handleCloseSignalAction). Writing it here again changed storage twice, so every
    // unlock ran onConfiguredChange (badge, context menu, prompt injection) twice.
    const store = usePopupStateStore.getState();
    store.clearAllData();
    store.clearHref();

    setStateConfigured(true);
    logger.info(LOGGER_CONSTANTS.CATEGORIES.AUTH, 'AuthHook - login success');
    navigate('/', { replace: true });
  }, [navigate]);

  const logout = useCallback(async (clear = true) => {
    logger.info(LOGGER_CONSTANTS.CATEGORIES.AUTH, 'AuthHook - logout', { clearedSession: clear });

    await cleanupDevices();

    if (clear) {
      await clearSessionOnLock();
      logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'Popup - session write - useAuth logout (clear all)');
      await regenerateLocalKey();
    }

    const store = usePopupStateStore.getState();
    store.clearAllData();
    store.clearHref();

    setStateConfigured(false);
    navigate('/connect', { replace: true });
  }, [navigate]);

  const actions = useMemo(() => ({ login, logout }), [login, logout]);

  useEffect(function loadAuthConfiguredState() {
    const getData = async () => {
      const dateStorage = await getConfiguredBoolean();
      logger.debug(LOGGER_CONSTANTS.CATEGORIES.AUTH, 'AuthHook - configured state loaded', { configured: !!dateStorage });
      setStateConfigured(dateStorage);
      setIsLoading(false);
    };

    getData();
  }, []);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  return (
    <AuthProviderInner
      configured={configured}
      actions={actions}
    >
      {children}
    </AuthProviderInner>
  );
});

export const useAuthState = () => {
  const context = useContext(AuthStateContext);

  if (context === undefined) {
    return { configured: false };
  }

  return context;
};

export const useAuthActions = () => {
  const context = useContext(AuthActionsContext);

  if (context === undefined) {
    return { login: () => {}, logout: () => {} };
  }

  return context;
};
