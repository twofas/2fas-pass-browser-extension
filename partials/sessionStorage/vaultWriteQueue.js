// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

/**
* Name of the Web Lock held by every read-modify-write of the items kept in the session storage. Web Locks are shared
* by all contexts of the extension (the background and the popup alike), and a lock held by a context that ends is
* released.
* @type {string}
*/
export const VAULT_WRITE_LOCK = '2fas-pass-vault-write';

let queue = Promise.resolve();

/**
* Runs a task after the ones queued before it in this context, used only where the Web Locks API is missing.
* @param {Function} task - The async write.
* @return {Promise<*>} The result of the task; a rejection does not stop the queue.
*/
const enqueueInMemory = task => {
  const run = queue.then(task);

  queue = run.then(() => {}, () => {});

  return run;
};

/**
* Runs a write of the stored items after the ones queued before it, in any context of the extension. The items of a
* vault are saved as a whole (read all, change one, remove the chunks, save all), so two writers running at once (two
* secret reset alarms after a wake-up, an alarm and an answer from the mobile app, the popup and the background)
* would undo each other's change or leave a vault that cannot be read. A write must never wait for another enqueued
* write: that never ends.
* @param {Function} write - The async write.
* @return {Promise<*>} The result of the write; a rejection does not stop the queue.
*/
const enqueueVaultWrite = write => {
  const locks = globalThis.navigator?.locks;

  if (typeof locks?.request === 'function') {
    return locks.request(VAULT_WRITE_LOCK, () => write());
  }

  return enqueueInMemory(write);
};

export default enqueueVaultWrite;
