// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import { PaymentCard } from '@/models/itemModels';
import numberDuplicateTitles from './numberDuplicateTitles';

/**
* Function to collect the context menu entries of the items that have one.
* @param {Array} items - The items.
* @return {Object[]} The context menu entries.
*/
const getContextMenuItems = items => items
  .map(item => item?.contextMenuItem)
  .filter(contextMenuItem => contextMenuItem && Object.keys(contextMenuItem).length > 0);

/**
* Function to build the context menu of a configured browser extension. Call it only through initContextMenu, which
* runs the builds one at a time and reads the items right before the build.
* @async
* @param {Array} items - The Login and PaymentCard items to build the context menu for.
* @return {Promise<void>} A promise that resolves when the context menu is built.
*/
const contextMenuConfigured = async items => {
  const contexts = ['all'];

  await browser.contextMenus.removeAll();

  // Top context menu
  try {
    browser.contextMenus.create({
      id: '2fas-pass-configured',
      enabled: true,
      title: '2FAS Pass Browser Extension',
      type: 'normal',
      visible: true,
      contexts
    });
  } catch (e) {
    await CatchError(e);
  }

  const paymentCards = items.filter(item => item.contentType === PaymentCard.contentType);
  const logins = items.filter(item => item.contentType !== PaymentCard.contentType);

  for (const contextMenuItem of numberDuplicateTitles(getContextMenuItems(logins))) {
    try {
      browser.contextMenus.create(contextMenuItem);
    } catch (e) {
      await CatchError(e);
    }
  }

  // No accounts item
  try {
    browser.contextMenus.create({
      id: '2fas-pass-no-accounts',
      enabled: false,
      title: getMessage('background_contextMenuConfigured_no_accounts'),
      type: 'normal',
      visible: false,
      parentId: '2fas-pass-configured',
      contexts
    });
  } catch (e) {
    await CatchError(e);
  }

  // Separator
  try {
    browser.contextMenus.create({
      id: '2fas-pass-separator',
      type: 'separator',
      parentId: '2fas-pass-configured',
      contexts
    });
  } catch (e) {
    await CatchError(e);
  }

  // Add account
  try {
    browser.contextMenus.create({
      id: '2fas-pass-add-account',
      enabled: true,
      title: getMessage('background_contextMenuConfigured_add_account'),
      type: 'normal',
      visible: true,
      parentId: '2fas-pass-configured',
      contexts
    });
  } catch (e) {
    await CatchError(e);
  }

  // Payment Cards section
  if (paymentCards.length > 0) {
    // Cards separator
    try {
      browser.contextMenus.create({
        id: '2fas-pass-cards-separator',
        type: 'separator',
        parentId: '2fas-pass-configured',
        contexts
      });
    } catch (e) {
      await CatchError(e);
    }

    // Cards submenu
    try {
      browser.contextMenus.create({
        id: '2fas-pass-payment-cards',
        enabled: true,
        title: getMessage('background_contextMenuConfigured_cards'),
        type: 'normal',
        visible: true,
        parentId: '2fas-pass-configured',
        contexts
      });
    } catch (e) {
      await CatchError(e);
    }

    // Payment card items
    for (const contextMenuItem of numberDuplicateTitles(getContextMenuItems(paymentCards))) {
      try {
        browser.contextMenus.create(contextMenuItem);
      } catch (e) {
        await CatchError(e);
      }
    }
  }
};

export default contextMenuConfigured;
