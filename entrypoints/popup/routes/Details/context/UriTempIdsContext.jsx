// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import usePopupState from '@/entrypoints/popup/store/popupState/usePopupState';
import { withOriginalIndexes } from '../functions/uriOriginalIndex';

const UriTempIdsContext = createContext(null);

/**
* Generates tempIds for an array of URIs and records the position each has in the stored item.
* @param {Array} uris - Array of URI objects.
* @return {Array} Array of URI objects with _tempId and _originalIndex properties.
*/
const generateTempIds = uris => withOriginalIndexes(uris, uuidv4);

/**
* Provider component for managing URI tempIds locally in the Details view.
* @param {Object} props - The component props.
* @param {Array} props.initialUris - Initial URIs from the item.
* @param {React.ReactNode} props.children - Child components.
* @return {JSX.Element} The provider component.
*/
export function UriTempIdsProvider ({ initialUris, children }) {
  const { data, setData } = usePopupState();

  const [urisWithTempIds, setUrisWithTempIds] = useState(() => {
    if (data?.urisWithTempIds && data.urisWithTempIds.length > 0) {
      return data.urisWithTempIds;
    }

    return generateTempIds(initialUris);
  });

  const addUri = useCallback((text = '', matcher = 0) => {
    const newUri = {
      text,
      matcher,
      new: true,
      _tempId: uuidv4(),
      _originalIndex: null
    };

    setUrisWithTempIds(prev => [...prev, newUri]);

    return newUri;
  }, []);

  const updateUri = useCallback((tempId, updates) => {
    setUrisWithTempIds(prev => prev.map(uri => {
      if (uri._tempId === tempId) {
        return { ...uri, ...updates };
      }

      return uri;
    }));
  }, []);

  const removeUri = useCallback(tempId => {
    setUrisWithTempIds(prev => prev.filter(uri => uri._tempId !== tempId));
  }, []);

  const resetUri = useCallback((tempId, originalUri) => {
    setUrisWithTempIds(prev => prev.map(uri => {
      if (uri._tempId === tempId) {
        return {
          text: originalUri?.text || '',
          matcher: originalUri?.matcher ?? 0,
          new: false,
          _tempId: tempId,
          _originalIndex: uri._originalIndex ?? null
        };
      }

      return uri;
    }));
  }, []);

  const getUriByTempId = useCallback(tempId => {
    return urisWithTempIds.find(uri => uri._tempId === tempId);
  }, [urisWithTempIds]);

  const getUriByIndex = useCallback(index => {
    return urisWithTempIds[index];
  }, [urisWithTempIds]);

  useEffect(function syncUriTempIdsToPopupState() {
    setData('urisWithTempIds', urisWithTempIds);
  }, [urisWithTempIds, setData]);

  const value = useMemo(() => ({
    urisWithTempIds,
    addUri,
    updateUri,
    removeUri,
    resetUri,
    getUriByTempId,
    getUriByIndex
  }), [urisWithTempIds, addUri, updateUri, removeUri, resetUri, getUriByTempId, getUriByIndex]);

  return (
    <UriTempIdsContext.Provider value={value}>
      {children}
    </UriTempIdsContext.Provider>
  );
}

/**
* Hook to access the URI tempIds context.
* @return {Object} The context value with urisWithTempIds and management functions.
*/
export function useUriTempIds () {
  const context = useContext(UriTempIdsContext);

  if (!context) {
    throw new Error('useUriTempIds must be used within a UriTempIdsProvider');
  }

  return context;
}

export default UriTempIdsContext;
