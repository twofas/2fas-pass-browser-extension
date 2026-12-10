// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import S from '../../Connect.module.scss';
import bS from '@/partials/global-styles/buttons.module.scss';
import { memo } from 'react';
import { useI18n } from '@/partials/context/I18nContext';

/**
* Notice shown in the Connect route when the saved device list cannot be read from the browser storage.
* @param {Object} props - Component props.
* @param {Function} props.onRetry - Called when the user asks to read the device list again.
* @return {JSX.Element} The rendered notice.
*/
function StorageUnavailable ({ onRetry }) {
  const { getMessage } = useI18n();

  return (
    <div className={S.deviceNewContainer}>
      <h1>{getMessage('connect_storage_unavailable_header')}</h1>
      <p className={S.deviceNewSubtitle}>{getMessage('connect_storage_unavailable_description')}</p>

      <button
        className={`${bS.btn} ${bS.btnTheme} ${S.deviceNewButton}`}
        onClick={onRetry}
      >
        <span>{getMessage('try_again')}</span>
      </button>
    </div>
  );
}

export default memo(StorageUnavailable);
