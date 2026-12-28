// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { useI18n } from '@/partials/context/I18nContext';
import { useQrDialog } from '@/entrypoints/popup/context/QrDialogContext';
import handleUriCopyClick from '../functions/handleUriCopyClick';
import handleUriClick from '../functions/handleUriClick';
import isWebUrl from '@/partials/functions/isWebUrl';
import handleForgetPassword from '../functions/handleForgetPassword';
import ClearLink from '@/entrypoints/popup/components/ClearLink';
import CopyIcon from '@/assets/popup-window/copy-to-clipboard.svg?react';
import DetailsIcon from '@/assets/popup-window/details.svg?react';
import MoreUrlIcon from '@/assets/popup-window/more-url.svg?react';
import TrashIcon from '@/assets/popup-window/trash.svg?react';
import QrIcon from '@/assets/popup-window/qr.svg?react';
import ShareIcon from '@/assets/popup-window/share.svg?react';

/**
* Function to render a custom option in the item dropdown.
* @param {Object} option - The option data.
* @return {JSX.Element} The rendered custom option.
*/
const ItemCustomOption = option => {
  const { getMessage } = useI18n();
  const { showQr } = useQrDialog();

  switch (option?.data?.type) {
    case 'details': {
      return (
        <div className='react-select-dropdown__option details'>
          <ClearLink
            to={`/details/${option.data.deviceId}/${option.data.vaultId}/${option.data.id}`}
            className='react-select-dropdown__option--uri details'
            prefetch='intent'
          >
            <DetailsIcon />
            <span>{getMessage('this_tab_more_details')}</span>
          </ClearLink>
        </div>
      );
    }

    case 'share': {
      return (
        <div className='react-select-dropdown__option share'>
          <ClearLink
            to={`/share/${option.data.deviceId}/${option.data.vaultId}/${option.data.id}`}
            className='react-select-dropdown__option--uri share'
          >
            <ShareIcon />
            <span>{getMessage('this_tab_more_share')}</span>
          </ClearLink>
        </div>
      );
    }

    case 'forget': {
      return (
        <div className='react-select-dropdown__option forget'>
          <a
            href='#'
            className='react-select-dropdown__option--uri forget'
            onClick={async e => await handleForgetPassword(e, option.data.id, option.selectProps.setMore)}
          >
            <TrashIcon />
            <span>{option.data.label}</span>
          </a>
        </div>
      );
    }

    case 'showQr': {
      return (
        <div className='react-select-dropdown__option show-qr'>
          <a
            href='#'
            className='react-select-dropdown__option--uri show-qr'
            onClick={e => {
              e.preventDefault();
              option.selectProps.setMore(false);
              showQr(option.selectProps.wifiItem);
            }}
          >
            <QrIcon />
            <span>{option.data.label}</span>
          </a>
        </div>
      );
    }

    case 'urisHeader': {
      return (
        <div className='react-select-dropdown__option uris'>
          <span className='react-select-dropdown__option--uri uris'>
            {option.data.label}
          </span>
        </div>
      );
    }

    default: {
      return (
        <div className='react-select-dropdown__option uri'>
          {isWebUrl(option.data.value) ? (
            <a
              href={option.data.value}
              target='_blank'
              rel='noreferrer noopener'
              className='react-select-dropdown__option--uri'
              title={option.data.value}
              onClick={e => handleUriClick(e, option)}
            >
              <MoreUrlIcon />
              <span>{option.data.label}</span>
            </a>
          ) : (
            <span
              className='react-select-dropdown__option--uri'
              title={option.data.value}
            >
              <MoreUrlIcon />
              <span>{option.data.label}</span>
            </span>
          )}
          <button
            className={`react-select-dropdown__option--copy ${option.data.value === 'details' || option.data.value === 'uris:' ? 'hidden' : ''}`}
            onClick={() => handleUriCopyClick(option)}
            title={getMessage('this_tab_copy_to_clipboard')}
            type='button'
          >
            <CopyIcon />
          </button>
        </div>
      );
    }
  }
};

export default ItemCustomOption;
