// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import S from '../../Fetch.module.scss';
import { useRef, useEffect, useState } from 'react';
import InfoIcon from '@/assets/popup-window/info.svg?react';
import { useI18n } from '@/partials/context/I18nContext';

/**
* Function to render the push notification component.
* @param {Object} props - The component props.
* @param {number} [props.fetchState] - The current fetch state.
* @param {string} [props.description] - The description shown below the animation.
* @param {boolean} [props.openAppRequired] - The push message was not delivered, so the user has to open the mobile app.
* @return {JSX.Element} The rendered component.
*/
const PushNotification = ({ fetchState, description, openAppRequired }) => {
  const { getMessage } = useI18n();
  const [loaded, setLoaded] = useState(false);
  const PushNotificationComponent = useRef(null);

  useEffect(function lazyLoadPushNotificationVariant() {
    if (PushNotificationComponent.current) {
      return false;
    }

    if (import.meta.env.BROWSER === 'safari') {
      import('./safari.jsx').then(module => { PushNotificationComponent.current = module.default; setLoaded(true); });
    } else {
      import('./default.jsx').then(module => { PushNotificationComponent.current = module.default; setLoaded(true); });
    }

    return function clearPushNotificationComponent() {
      PushNotificationComponent.current = null;
    };
  }, [fetchState]);

  return (
    <div className={`${S.fetchCase} ${S.active}`}>
      <h2>{getMessage(openAppRequired ? 'fetch_push_open_app_header' : 'fetch_push_header')}</h2>
      <h3>{getMessage(openAppRequired ? 'fetch_push_open_app_subheader' : 'fetch_push_subheader')}</h3>
      <div className={`${S.fetchCaseAnimation} ${description ? S.withDescription : ''}`}>
        {loaded ? <PushNotificationComponent.current /> : <div style={{ height: '86px' }} />}
      </div>
      {description &&
        <div className={S.fetchCaseDescription}>
          <InfoIcon />
          <p>{description}</p>
        </div>
      }
    </div>
  );
};

export default PushNotification;
