// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import S from '../Settings.module.scss';
import bS from '@/partials/global-styles/buttons.module.scss';
import { useState, useRef, useCallback } from 'react';
import { useI18n } from '@/partials/context/I18nContext';
import NavigationButton from '@/entrypoints/popup/components/NavigationButton';
import { exportLogsToFile } from '@/partials/logger/exportLogs';

/**
* Diagnostic logs settings screen with the export button.
* The button is disabled only while an export runs; any problem is shown as text under it.
* @param {Object} props - Component props.
* @param {string} [props.className] - Extra class name.
* @return {JSX.Element} Element.
*/
function SettingsLogs (props) {
  const { getMessage } = useI18n();
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState(null);
  const busyRef = useRef(false);

  const handleDownload = useCallback(async () => {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setErrorKey(null);

    try {
      const result = await exportLogsToFile();

      if (!result.exported && result.reason === 'empty') {
        setErrorKey('settings_logs_empty_toast');

        return;
      }

      showToast(getMessage('settings_logs_download_success'), 'success');
    } catch (e) {
      CatchError(e);
      setErrorKey('settings_logs_download_error');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [getMessage]);

  return (
    <div className={`${props.className ? props.className : ''}`}>
      <div>
        <section className={S.settings}>
          <NavigationButton type='back' />
          <NavigationButton type='cancel' />

          <div className={`${S.settingsContainer} ${S.submenuContainer}`}>
            <div className={S.settingsSubmenu}>
              <div className={S.settingsSubmenuHeader}>
                <h3>{getMessage('settings_logs_title')}</h3>
              </div>

              <div className={S.settingsSubmenuBody}>
                <p className={S.settingsLogsDescription}>
                  {getMessage('settings_logs_description')}
                </p>

                <p className={S.settingsLogsDescription}>
                  {getMessage('settings_logs_send_to_team')}
                </p>

                <div className={S.settingsLogsActions}>
                  <button
                    type='button'
                    className={`${bS.btn} ${bS.btnTheme}`}
                    onClick={handleDownload}
                    disabled={busy}
                  >
                    {getMessage('settings_logs_download_button')}
                  </button>

                  {errorKey && (
                    <p className={S.settingsLogsError} role='alert'>
                      {getMessage(errorKey)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default SettingsLogs;
