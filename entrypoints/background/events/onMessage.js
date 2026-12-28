// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { isText, checkStorageAutoClearActions } from '@/partials/functions';
import { openBrowserPage, openPopupWindowInNewWindow, openInstallPage, getLocalKey, sendAutoClearAction, handleAutofillCardWithPermission, handleAutofillWithPermission, processCrossDomainDialogResult, processMatchingLoginsResult, processSavePromptResult, handleLogEvent } from '../utils';
import { resetStorage } from '../migrations/initializeStorage';
import onTabFocused from '../tabs/onTabFocused';
import shouldHandleTabFocus from '../tabs/shouldHandleTabFocus';
import handleCheckShareLinkSupport from './handleCheckShareLinkSupport';
import getLocalKeyId from '../utils/getLocalKeyId';
import isExtensionPageSender from '../utils/isExtensionPageSender';

const EXTENSION_PAGE_ONLY_ACTIONS = /* @__PURE__ */ new Set([
  REQUEST_ACTIONS.OPEN_BROWSER_PAGE,
  REQUEST_ACTIONS.OPEN_POPUP_WINDOW_IN_NEW_WINDOW,
  REQUEST_ACTIONS.RESET_EXTENSION,
  REQUEST_ACTIONS.AUTOFILL_CARD_WITH_PERMISSION,
  REQUEST_ACTIONS.AUTOFILL_WITH_PERMISSION,
  REQUEST_ACTIONS.CLEAR_SAVE_PROMPT_STATE
]);

/** 
* Function to handle messages sent to the background script.
* @param {Object} request - The request object containing the action and data.
* @param {Object} sender - The sender object containing information about the message sender.
* @param {Function} sendResponse - The function to send a response back to the sender.
* @param {Object} migrations - The state object to track migrations.
* @return {Promise<boolean>} A promise that resolves to true if the message is handled successfully, otherwise false.
*/
const onMessage = (request, sender, sendResponse, migrations, savePromptActions, tabUpdateData, tabsInputData) => {
  try {
    if (!request || !request.action || request.target !== REQUEST_TARGETS.BACKGROUND) {
      return false;
    }

    if (request.action !== REQUEST_ACTIONS.LOG_EVENT) {
      logger.debug(LOGGER_CONSTANTS.CATEGORIES.USER_ACTION, 'BackgroundSW - incoming message', {
        action: request.action,
        target: request.target,
        senderTabId: sender?.tab?.id
      });
    }

    if (EXTENSION_PAGE_ONLY_ACTIONS.has(request.action) && !isExtensionPageSender(sender)) {
      logger.warn(LOGGER_CONSTANTS.CATEGORIES.USER_ACTION, 'BackgroundSW - popup-only action refused', { action: request.action });
      sendResponse({ status: 'error', message: 'Sender not allowed' });

      return false;
    }

    switch (request.action) {
      case REQUEST_ACTIONS.OPEN_BROWSER_PAGE: {
        if (
          request?.url &&
          isText(request.url)
        ) {
          openBrowserPage(request.url)
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Empty or wrong URL' });
        }

        break;
      }

      case REQUEST_ACTIONS.OPEN_POPUP_WINDOW_IN_NEW_WINDOW: {
        if (
          request?.pathname &&
          isText(request.pathname)
        ) {
          openPopupWindowInNewWindow({ pathname: request.pathname })
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Empty or wrong data' });
        }

        break;
      }

      case REQUEST_ACTIONS.RESET_EXTENSION: {
        resetStorage(migrations)
          .then(async () => { await openInstallPage(); })
          .then(() => { sendResponse({ status: 'ok' }); })
          .catch(e => { sendResponse({ status: 'error', message: e.message }); });

        break;
      }

      case REQUEST_ACTIONS.GET_LOCAL_KEY: {
        getLocalKey()
          .then(async lKey => { sendResponse({ status: 'ok', data: lKey, keyId: await getLocalKeyId(lKey) }); })
          .catch(e => { sendResponse({ status: 'error', message: e.message }); });

        break;
      }

      case REQUEST_ACTIONS.TAB_FOCUS: {
        if (!shouldHandleTabFocus(sender?.tab?.id)) {
          sendResponse({ status: 'ok' });
          break;
        }

        onTabFocused(sender.tab)
          .finally(async () => {
            sendResponse({ status: 'ok' });

            if (import.meta.env.BROWSER !== 'safari') {
              const autoClearValue = await checkStorageAutoClearActions();

              if (autoClearValue) {
                await sendAutoClearAction(autoClearValue, request.cryptoAvailable, sender);
              }
            }
          });

        break;
      }

      case REQUEST_ACTIONS.AUTOFILL_CARD_WITH_PERMISSION: {
        if (request?.tabId && request?.storageKey && request?.domains) {
          handleAutofillCardWithPermission(request.tabId, request.storageKey, request.domains)
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Missing required parameters' });
        }

        break;
      }

      case REQUEST_ACTIONS.AUTOFILL_WITH_PERMISSION: {
        if (request?.tabId && request?.storageKey && request?.domains) {
          handleAutofillWithPermission(request.tabId, request.storageKey, request.domains)
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Missing required parameters' });
        }

        break;
      }

      case REQUEST_ACTIONS.CROSS_DOMAIN_DIALOG_RESULT: {
        if (request?.storageKey) {
          processCrossDomainDialogResult(request)
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Missing storageKey' });
        }

        break;
      }

      case REQUEST_ACTIONS.MATCHING_LOGINS_RESULT: {
        processMatchingLoginsResult(request)
          .then(() => { sendResponse({ status: 'ok' }); })
          .catch(e => { sendResponse({ status: 'error', message: e.message }); });

        break;
      }

      case REQUEST_ACTIONS.SAVE_PROMPT_RESULT: {
        if (request?.storageKey) {
          processSavePromptResult(request, savePromptActions, tabUpdateData, tabsInputData)
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Missing storageKey' });
        }

        break;
      }

      case REQUEST_ACTIONS.CLEAR_SAVE_PROMPT_STATE: {
        savePromptActions.splice(0, savePromptActions.length);

        Object.keys(tabsInputData).forEach(tabId => {
          delete tabsInputData[tabId];
        });

        const tabIds = Object.keys(tabUpdateData);

        Promise.all(tabIds.map(async tabId => {
          if (tabUpdateData[tabId]?.savePromptVisible) {
            tabUpdateData[tabId].savePromptVisible = false;

            try {
              await browser.tabs.sendMessage(Number(tabId), {
                action: REQUEST_ACTIONS.DISMISS_SAVE_PROMPT,
                target: REQUEST_TARGETS.CONTENT
              });
            } catch {}
          }

          await storage.removeItem(`session:savePromptContext-${tabId}`).catch(() => {});
          await storage.removeItem(`session:savePromptSuppressed-${tabId}`).catch(() => {});
          logger.debug(LOGGER_CONSTANTS.CATEGORIES.STORAGE, 'BackgroundSW - session write - onMessage (CLEAR_SAVE_PROMPT_STATE)');
        }))
          .then(() => { sendResponse({ status: 'ok' }); })
          .catch(() => { sendResponse({ status: 'ok' }); });

        break;
      }

      case REQUEST_ACTIONS.GET_I18N_DATA: {
        const i18nState = getI18nState();
        sendResponse({
          status: 'ok',
          lang: i18nState.lang,
          messages: i18nState.messages,
          isInitialized: i18nState.isInitialized
        });

        break;
      }

      case REQUEST_ACTIONS.CHECK_SHARE_LINK_SUPPORT: {
        handleCheckShareLinkSupport(sendResponse);
        break;
      }

      case REQUEST_ACTIONS.SHARE_LINK_IMPORT: {
        const VALID_TYPES = new Set(['v1p', 'v1k']);
        const SAFE_PARAM_RE = /^[A-Za-z0-9_-]+$/;

        if (
          request?.id && SAFE_PARAM_RE.test(request.id) &&
          request?.type && VALID_TYPES.has(request.type) &&
          request?.nonce && SAFE_PARAM_RE.test(request.nonce) &&
          request?.key && SAFE_PARAM_RE.test(request.key)
        ) {
          openPopupWindowInNewWindow({ pathname: `/share-import/${request.id}/${request.type}/${request.nonce}/${request.key}?fresh` })
            .then(() => { sendResponse({ status: 'ok' }); })
            .catch(e => { sendResponse({ status: 'error', message: e.message }); });
        } else {
          sendResponse({ status: 'error', message: 'Invalid share link parameters' });
        }

        break;
      }

      case REQUEST_ACTIONS.LOG_EVENT: {
        handleLogEvent(request?.payload)
          .then(() => { sendResponse({ status: 'ok' }); })
          .catch(() => { sendResponse({ status: 'ok' }); });

        break;
      }

      default: {
        sendResponse({ status: 'error', message: 'Wrong action' });
        break;
      }
    }
  } catch (e) {
    sendResponse({ status: 'error', message: 'Unknown error' });
    CatchError(e);
  }

  return true;
};

export default onMessage;
