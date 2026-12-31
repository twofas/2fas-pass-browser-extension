// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { onTabUpdated, onTabActivated, onTabCreated, onTabRemoved, onFrameNavigationCompleted, onFrameDomContentLoaded, onTabDomContentLoaded } from './tabs';
import { createMessageRouter, onInstalled, onContextMenuClick, onStorageChange, onAlarm, onCommand, onStartup } from './events';
import nonSafariBackground from './nonSafariBackground';
import registerSavePromptWebRequest from './registerSavePromptWebRequest';
import firefoxBackground from './firefoxBackground';
import initBadgeState from './utils/badge/initBadgeState';
import { resumeWsSession } from './websocket/wsManager.js';
import initializeStorage from './migrations/initializeStorage';
import restoreContextMenu from './contextMenu/restoreContextMenu';
import { registerTabsInputData } from './utils/savePrompt/tabsInputDataRegistry';

export default defineBackground({
  /**
  * Main function that initializes the background script.
  * @return {void}
  */
  main () {
    initI18n();

    try {
      const manifest = browser.runtime.getManifest();
      logger.info(LOGGER_CONSTANTS.CATEGORIES.SYSTEM, 'BackgroundSW - service worker start', {
        appVersion: manifest?.version,
        browser: import.meta.env.BROWSER,
        manifestVersion: import.meta.env.MANIFEST_VERSION
      });
    } catch {}

    const tabsInputData = {};
    const tabUpdateData = {};
    const savePromptActions = [];

    registerTabsInputData(tabsInputData);
    const migrations = { state: false, freshStorage: false };

    // Safari gives every profile its own empty storage and may not fire onInstalled there, so initialize on every start.
    initializeStorage(migrations).catch(e => CatchError(e));

    browser.runtime.onInstalled.addListener(async details => await onInstalled(details, migrations));
    browser.runtime.onMessage.addListener(createMessageRouter({ migrations, tabsInputData, savePromptActions, tabUpdateData }));
    browser.runtime.onStartup.addListener(() => onStartup(migrations));

    if (browser?.commands?.onCommand) {
      browser.commands.onCommand.addListener(onCommand);
    }
    
    browser.contextMenus.onClicked.addListener(onContextMenuClick);

    browser.tabs.onCreated.addListener(tab => onTabCreated(tab, tabsInputData));
    browser.tabs.onUpdated.addListener((tab, changeInfo) => onTabUpdated(tab, changeInfo, savePromptActions, tabUpdateData));
    browser.tabs.onActivated.addListener(onTabActivated);
    browser.tabs.onRemoved.addListener(tabId => onTabRemoved(tabId, tabsInputData, savePromptActions));

    if (browser?.webNavigation?.onCompleted) {
      browser.webNavigation.onCompleted.addListener(details => onFrameNavigationCompleted(details).catch(() => {}));
    }

    if (browser?.webNavigation?.onDOMContentLoaded) {
      browser.webNavigation.onDOMContentLoaded.addListener(details => {
        if (details?.frameId === 0) {
          onTabDomContentLoaded(details, savePromptActions, tabUpdateData).catch(() => {});
        } else {
          onFrameDomContentLoaded(details).catch(() => {});
        }
      });
    }

    browser.alarms.onAlarm.addListener(onAlarm);

    browser.storage.onChanged.addListener((change, areaName) => onStorageChange(change, areaName, migrations));

    // The popup opens a `popup-lifecycle` port purely to keep the service worker alive
    // while it is open (Chrome); it needs no background handling. Only devpanel needs a
    // handler.
    browser.runtime.onConnect.addListener(port => {
      if (import.meta.env.DEV && port.name === 'devpanel-ws') {
        import('./websocket/devPanelTap').then(mod => {
          mod.registerDevPanelPort(port);
        }).catch(() => {});
      }
    });

    registerSavePromptWebRequest(tabsInputData, savePromptActions);

    if (import.meta.env.BROWSER !== 'safari') {
      nonSafariBackground();
    }

    if (import.meta.env.BROWSER === 'firefox') {
      firefoxBackground();
    }

    initBadgeState();
    restoreContextMenu().catch(e => CatchError(e));

    // The SW may have just been woken from a termination mid-session (Safari) — run the
    // session-resume decision tree without blocking startup.
    resumeWsSession().catch(() => {});
}});
