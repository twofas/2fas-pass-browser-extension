// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

// The browser handles removeAll() and create() in the order they were sent, and removeAll() answers later. Two menu
// builds running at once therefore both clear the menu and then both fill it. Safari then shows the connect item
// next to the unlocked item tree, grouped under the extension name.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/utils/CatchError.js', () => ({ default: vi.fn() }));
vi.mock('@/partials/sessionStorage/configured/getConfiguredBoolean', () => ({ default: vi.fn(async () => false) }));
vi.mock('@/partials/sessionStorage/getItems', () => ({ default: vi.fn(async () => []) }));

import getConfiguredBoolean from '@/partials/sessionStorage/configured/getConfiguredBoolean';
import getItems from '@/partials/sessionStorage/getItems';
import initContextMenu from './initContextMenu.js';

const OVERLAP_WINDOW_MS = 20;
let menu;
let pendingReplies;
let replyPump;

/**
* Builds a login-like item that carries a context menu entry.
* @param {string} name - The suffix of the menu item id.
* @return {Object} The item.
*/
const loginItem = name => ({
  contentType: 'login',
  contextMenuItem: {
    id: `2fas-pass-autofill-${name}`,
    title: name,
    type: 'normal',
    parentId: '2fas-pass-configured',
    contexts: ['all']
  }
});

/**
* Returns the ids of the top-level menu items.
* @return {string[]} The ids.
*/
const topLevelIds = () => [...menu.values()].filter(item => !item.parentId).map(item => item.id);

/**
* Starts answering the removeAll() calls, oldest first.
* @return {void}
*/
const answerRemoveAll = () => {
  replyPump = setInterval(() => pendingReplies.splice(0).forEach(reply => reply()), 1);
};

/**
* Starts a build, holds the answer to its removeAll() so that a second build can overlap it, then starts the second
* build and lets the browser answer.
* @param {Function} changeState - Called between the two builds.
* @return {Promise<void>} A promise that resolves when both builds finished.
*/
const runOverlappingBuilds = async changeState => {
  const firstBuild = initContextMenu();

  await vi.waitFor(() => {
    expect(browser.contextMenus.removeAll).toHaveBeenCalledTimes(1);
  });

  changeState();

  const secondBuild = initContextMenu();

  await new Promise(resolve => setTimeout(resolve, OVERLAP_WINDOW_MS));
  answerRemoveAll();
  await Promise.all([firstBuild, secondBuild]);
};

beforeEach(async () => {
  vi.clearAllMocks();
  menu = new Map();
  pendingReplies = [];

  browser.contextMenus.removeAll = vi.fn(() => {
    menu.clear();

    return new Promise(resolve => pendingReplies.push(resolve));
  });

  browser.contextMenus.create = vi.fn(properties => {
    const parentMissing = properties.parentId && !menu.has(properties.parentId);

    if (!menu.has(properties.id) && !parentMissing) {
      menu.set(properties.id, properties);
    }

    return properties.id;
  });

  browser.i18n.getMessage = vi.fn(key => key);
  getConfiguredBoolean.mockResolvedValue(false);
  getItems.mockResolvedValue([]);
  await browser.storage.local.clear();
});

afterEach(() => {
  clearInterval(replyPump);
});

describe('initContextMenu — menu builds never overlap', () => {
  it('leaves only the unlocked tree when unlocking overlaps a locked build', async () => {
    await runOverlappingBuilds(() => getConfiguredBoolean.mockResolvedValue(true));

    expect(topLevelIds()).toEqual(['2fas-pass-configured']);
  });

  it('leaves only the connect item when locking overlaps an unlocked build', async () => {
    getConfiguredBoolean.mockResolvedValue(true);

    await runOverlappingBuilds(() => getConfiguredBoolean.mockResolvedValue(false));

    expect(topLevelIds()).toEqual(['2fas-pass-not-configured']);
  });

  it('does not drop a build requested while another one is running', async () => {
    getConfiguredBoolean.mockResolvedValue(true);
    getItems.mockResolvedValue([loginItem('first')]);

    await runOverlappingBuilds(() => getItems.mockResolvedValue([loginItem('first'), loginItem('second')]));

    expect(menu.has('2fas-pass-autofill-second')).toBe(true);
  });

  it('merges builds requested before the pending one starts', async () => {
    getConfiguredBoolean.mockResolvedValue(true);
    answerRemoveAll();

    await Promise.all([initContextMenu(), initContextMenu(), initContextMenu()]);

    expect(browser.contextMenus.removeAll).toHaveBeenCalledTimes(1);
  });
});

describe('initContextMenu — the menu follows the state read inside the build', () => {
  it('reads the items itself instead of trusting a snapshot taken before unlocking', async () => {
    getConfiguredBoolean.mockResolvedValue(true);
    getItems.mockResolvedValue([loginItem('fresh')]);
    answerRemoveAll();

    await initContextMenu([]);

    expect(menu.has('2fas-pass-autofill-fresh')).toBe(true);
  });

  it('builds the connect item when the extension gets locked while the items are read', async () => {
    getConfiguredBoolean.mockResolvedValue(true);
    getItems.mockImplementation(async () => {
      getConfiguredBoolean.mockResolvedValue(false);

      return [];
    });
    answerRemoveAll();

    await initContextMenu();

    expect(topLevelIds()).toEqual(['2fas-pass-not-configured']);
  });

  it('removes every item when the user turned the context menu off', async () => {
    getConfiguredBoolean.mockResolvedValue(true);
    await storage.setItem('local:contextMenu', false);
    answerRemoveAll();

    await initContextMenu();

    expect(browser.contextMenus.removeAll).toHaveBeenCalledTimes(1);
    expect(browser.contextMenus.create).not.toHaveBeenCalled();
  });

  it('numbers the entries that would show the same title on one page', async () => {
    const sameTitle = name => {
      const item = loginItem(name);

      return { ...item, contextMenuItem: { ...item.contextMenuItem, title: 'Autofill john', documentUrlPatterns: ['*://domain.com/*'] } };
    };

    getConfiguredBoolean.mockResolvedValue(true);
    getItems.mockResolvedValue([sameTitle('first'), sameTitle('second')]);
    answerRemoveAll();

    await initContextMenu();

    expect(menu.get('2fas-pass-autofill-first').title).toBe('Autofill john (1)');
    expect(menu.get('2fas-pass-autofill-second').title).toBe('Autofill john (2)');
  });
});
