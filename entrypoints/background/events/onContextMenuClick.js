// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { openPopupWindowInNewWindow, sendAutofillToTab, sendCardAutofillToTab, showPrivateAccessInfo } from '../utils';
import { AUTOFILL_REGEX, FETCH_REGEX, PULL_REQUEST_TYPES } from '@/constants';
import getItem from '@/partials/sessionStorage/getItem';
import { PaymentCard } from '@/models/itemModels';
import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import initContextMenu from '../contextMenu/initContextMenu';
import isLoginForPage from '../contextMenu/isLoginForPage';
import TwofasNotification from '@/partials/TwofasNotification';

/**
* Function to handle a click on an item that can no longer be read, e.g. one left in the menu after the extension
* was locked. Rebuilds the menu to match the current state and, when the extension is locked, opens the popup so
* the user can unlock it.
* @async
* @return {Promise<boolean>} Always false, because nothing was filled.
*/
const handleMissingItem = async () => {
  await initContextMenu();

  if (!(await getConfiguredBoolean())) {
    await openPopupWindowInNewWindow();
  }

  return false;
};

/**
* Function to handle context menu click events.
* @async
* @param {Object} info - The context menu click event information.
* @param {Object} tab - The tab where the context menu was clicked.
* @return {Promise<boolean>} A promise that resolves to true if the context menu click is handled successfully, otherwise false.
*/
const onContextMenuClick = async (info, tab) => {
  const { menuItemId } = info;
  const autofillRegexTest = AUTOFILL_REGEX.exec(menuItemId);

  logger.info(LOGGER_CONSTANTS.CATEGORIES.USER_ACTION, 'ContextMenuHandler - clicked', {
    menuItemId,
    tabId: tab?.id
  });

  try {
    if (autofillRegexTest) {
      const [, deviceId, vaultId, itemId] = autofillRegexTest;

      let item;

      try {
        item = await getItem(deviceId, vaultId, itemId);
      } catch (e) {
        await CatchError(e);
        return handleMissingItem();
      }

      if (!item) {
        return handleMissingItem();
      }

      if (!tab?.id) {
        await showPrivateAccessInfo();
        return false;
      }

      if (item.contentType === PaymentCard.contentType) {
        await sendCardAutofillToTab(tab.id, deviceId, vaultId, itemId, item);
      } else {
        if (!isLoginForPage(item, info, tab)) {
          logger.info(LOGGER_CONSTANTS.CATEGORIES.USER_ACTION, 'ContextMenuHandler - login does not match the page', { tabId: tab.id });

          await TwofasNotification.show({
            Title: getMessage('notification_send_autofill_to_tab_lack_of_service_title'),
            Message: getMessage('notification_send_autofill_to_tab_lack_of_service_message')
          }, tab.id, true);

          return false;
        }

        await sendAutofillToTab(tab.id, deviceId, vaultId, itemId, item);
      }

      return true;
    }

    const fetchRegexTest = FETCH_REGEX.exec(menuItemId);

    if (fetchRegexTest) {
      const [, deviceId, vaultId, itemId, contentType] = fetchRegexTest;
      const data = encodeURIComponent(JSON.stringify({
        action: PULL_REQUEST_TYPES.SIF_REQUEST,
        from: 'contextMenu',
        data: { deviceId, vaultId, itemId, contentType }
      }));

      await openPopupWindowInNewWindow({ pathname: `/fetch/${data}` });

      return true;
    }

    switch (menuItemId) {
      case '2fas-pass-configured':
      case '2fas-pass-not-configured': {
        await openPopupWindowInNewWindow();
        return true;
      }

      case '2fas-pass-add-account': {
        await openPopupWindowInNewWindow({ pathname: '/add-new/Login' });
        return true;
      }

      default: {
        return false;
      }
    }
  } catch (e) {
    await CatchError(e);
    return false;
  }
};

export default onContextMenuClick;
