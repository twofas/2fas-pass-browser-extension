// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import pI from '@/partials/global-styles/pass-input.module.scss';
import bS from '@/partials/global-styles/buttons.module.scss';
import { Field } from 'react-final-form';
import { useCallback, useEffect, useRef } from 'react';
import copyValue from '@/partials/functions/copyValue';
import usePopupState from '../../../store/popupState/usePopupState';
import getItem from '@/partials/sessionStorage/getItem';
import updateItem from '../functions/updateItem';
import CopyIcon from '@/assets/popup-window/copy-to-clipboard.svg?react';
import CopyTooltip from '@/entrypoints/popup/components/CopyTooltip';
import { useI18n } from '@/partials/context/I18nContext';
import { limitInputCharacters } from '@/partials/functions/itemTextLength';

/** 
* Function to render the cardholder input field.
* @param {Object} props - The component props.
* @return {JSX.Element} The rendered component.
*/
function CardHolder (props) {
  const { getMessage } = useI18n();
  const { data, setData, setItem } = usePopupState();
  const inputRef = useRef(null);
  const hasFocusedRef = useRef(false);

  const { formData } = props;
  const { inputError } = formData;

  const handleCopyCardholder = useCallback(async cardholder => {
    if (!cardholder || cardholder.length === 0) {
      showToast(getMessage('this_tab_copy_disabled_no_card_holder'), 'error');
      return;
    }

    await copyValue(cardholder, data.item.deviceId, data.item.vaultId, data.item.id, 'cardHolder');
    showToast(getMessage('details_cardholder_copied'), 'success');
  }, [data.item.id]);

  const handleCardholderEditable = async () => {
    if (data.cardHolderEditable) {
      let item = await getItem(data.item.deviceId, data.item.vaultId, data.item.id);

      const updatedItem = await updateItem(data.item, {
        content: { cardHolder: item.content.cardHolder },
        internalData: { ...data.item.internalData }
      });

      item = null;

      setItem(updatedItem);
      setData('cardHolderEditable', false);
    } else {
      setData('cardHolderEditable', true);
    }
  };

  const handleCardholderChange = useCallback(async e => {
    const newCardHolder = e.target.value;

    const updatedItem = await updateItem(data.item, {
      content: { cardHolder: newCardHolder },
      internalData: { ...data.item.internalData }
    });

    setItem(updatedItem);
  }, [data.item, setItem]);

  useEffect(function focusCardHolderInputWhenEditable() {
    if (data.cardHolderEditable && inputRef.current && !hasFocusedRef.current) {
      hasFocusedRef.current = true;
      inputRef.current.focus();
    }

    if (!data.cardHolderEditable) {
      hasFocusedRef.current = false;
    }
  }, [data.cardHolderEditable]);

  return (
    <Field name="content.cardHolder">
      {({ input }) => (
        <div className={`${pI.passInput} ${data.cardHolderEditable ? '' : pI.disabled} ${inputError === 'cardHolder' ? pI.error : ''}`}>
          <div className={pI.passInputTop}>
            <label htmlFor="cardHolder">{getMessage('payment_card_cardholder')}</label>
            <button
              type='button'
              className={`${bS.btn} ${bS.btnClear}`}
              onClick={handleCardholderEditable}
              tabIndex={-1}
            >
              {data.cardHolderEditable ? getMessage('cancel') : getMessage('edit')}
            </button>
          </div>
          <div className={pI.passInputBottom}>
            <input
              type='text'
              {...input}
              ref={inputRef}
              onChange={e => {
                limitInputCharacters(e.target);
                input.onChange(e);
                handleCardholderChange(e);
              }}
              placeholder={getMessage('placeholder_payment_card_cardholder')}
              id='cardHolder'
              disabled={!data.cardHolderEditable ? 'disabled' : ''}
              dir='ltr'
              spellCheck='true'
              autoCorrect='true'
              autoComplete='true'
              autoCapitalize='off'
            />
          <CopyTooltip text={getMessage('this_tab_copy_disabled_no_card_holder')} active={!input.value}>
            <button
              type='button'
              className={`${bS.btn} ${pI.iconButton}`}
              onClick={() => handleCopyCardholder(input.value)}
              disabled={!input.value}
              title={!input.value ? undefined : getMessage('this_tab_copy_to_clipboard')}
              tabIndex={-1}
            >
              <CopyIcon />
            </button>
          </CopyTooltip>
        </div>
      </div>
      )}
    </Field>
  );
}

export default CardHolder;
