// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const { TEST_MAX_BYTES, TEST_TRIM_BATCH_BYTES } = vi.hoisted(() => ({
  TEST_MAX_BYTES: 20000,
  TEST_TRIM_BATCH_BYTES: 2000
}));

vi.mock('@/utils/LOGGER_CONSTANTS.js', async importOriginal => {
  const original = await importOriginal();

  return {
    LOGGER_CONSTANTS: Object.freeze({
      ...original.LOGGER_CONSTANTS,
      MAX_BYTES: TEST_MAX_BYTES,
      TRIM_BATCH_BYTES: TEST_TRIM_BATCH_BYTES
    })
  };
});

const DB_NAME = 'twofas-logs';
const LEGACY_VERSION = 1;

/**
* Loads a fresh copy of the IDB module so its cached connection does not leak between tests.
* @return {Promise<Object>} The idb module.
*/
const loadIdb = async () => {
  vi.resetModules();

  return import('@/partials/logger/idb');
};

/**
* Wraps an IDB request in a promise.
* @param {IDBRequest} req - Request.
* @return {Promise<*>} Request result.
*/
const asPromise = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/**
* Opens the logs database directly, running an optional upgrade callback.
* @param {number} [version] - Version to open; omitted opens the current one.
* @param {Function} [onUpgrade] - Called with the database during upgrade.
* @return {Promise<IDBDatabase>} Open database.
*/
const openRaw = (version, onUpgrade) => new Promise((resolve, reject) => {
  const req = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);

  req.onupgradeneeded = () => {
    if (onUpgrade) {
      onUpgrade(req.result, req.transaction);
    }
  };

  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/**
* Reads every stored log entry and the bytesUsed counter.
* @return {Promise<{ entries: Object[], bytesUsed: number, db: IDBDatabase }>} Snapshot.
*/
const readSnapshot = async () => {
  const db = await openRaw();
  const tx = db.transaction(['logs', 'meta'], 'readonly');
  const entries = await asPromise(tx.objectStore('logs').getAll());
  const meta = await asPromise(tx.objectStore('meta').get('bytesUsed'));

  db.close();

  return { entries, bytesUsed: meta?.v || 0, db };
};

/**
* Builds a log entry in the current format.
* @param {number} t - Timestamp.
* @param {number} [messageLength] - Message length.
* @return {Object} Entry.
*/
const makeEntry = (t, messageLength = 400) => ({
  t,
  v: '1.8.15',
  l: 1,
  c: 4,
  x: 0,
  m: 'x'.repeat(messageLength),
  e: null
});

/**
* Sums the stored sizes of entries.
* @param {Object[]} entries - Entries.
* @return {number} Sum.
*/
const sumSizes = entries => entries.reduce((acc, entry) => acc + entry.s, 0);

describe('partials/logger/idb', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('bytesUsed counter and trimming', () => {
    it('keeps the counter equal to the stored entries when a burst of writes crosses the limit', async () => {
      const idb = await loadIdb();

      for (let i = 0; i < 40; i++) {
        await idb.writeLogDirect(makeEntry(i));
      }

      const burst = [];

      for (let i = 40; i < 60; i++) {
        burst.push(idb.writeLogDirect(makeEntry(i)));
      }

      await Promise.all(burst);
      await new Promise(resolve => setTimeout(resolve, 50));

      const { entries, bytesUsed } = await readSnapshot();

      expect(entries.length).toBeGreaterThan(0);
      expect(bytesUsed).toBe(sumSizes(entries));
      expect(bytesUsed).toBeLessThanOrEqual(TEST_MAX_BYTES);
      expect(bytesUsed).toBeGreaterThan(TEST_MAX_BYTES - 3 * TEST_TRIM_BATCH_BYTES);
    });

    it('recovers from an inflated counter without wiping the stored entries', async () => {
      const idb = await loadIdb();

      for (let i = 0; i < 5; i++) {
        await idb.writeLogDirect(makeEntry(i));
      }

      const db = await openRaw();
      const tx = db.transaction(['meta'], 'readwrite');

      tx.objectStore('meta').put({ k: 'bytesUsed', v: TEST_MAX_BYTES * 3 });
      await new Promise(resolve => {
        tx.oncomplete = resolve;
      });
      db.close();

      await idb.writeLogDirect(makeEntry(5));
      await new Promise(resolve => setTimeout(resolve, 50));

      const { entries, bytesUsed } = await readSnapshot();

      expect(entries.length).toBe(6);
      expect(bytesUsed).toBe(sumSizes(entries));

      const stats = await idb.getLogStats();

      expect(stats.entryCount).toBe(6);
    });
  });

  describe('schema migration', () => {
    it('migrates legacy entries (keyPath id, by-ts indexes, named fields) into the current schema', async () => {
      const legacyDb = await openRaw(LEGACY_VERSION, db => {
        const store = db.createObjectStore('logs', { keyPath: 'id', autoIncrement: true });

        store.createIndex('by-ts', 'ts', { unique: false });
        store.createIndex('by-level', 'level', { unique: false });
        store.createIndex('by-cat', 'cat', { unique: false });
        store.createIndex('by-ctx', 'ctx', { unique: false });
        db.createObjectStore('meta', { keyPath: 'k' });
      });

      const tx = legacyDb.transaction(['logs', 'meta'], 'readwrite');
      const logs = tx.objectStore('logs');

      logs.add({ ts: 100, level: 'warn', cat: 'WS', ctx: 'popup', msg: 'legacy one', meta: { a: 1 }, size: 80 });
      logs.add({ ts: 200, level: 'error', cat: 'AUTOFILL', ctx: 'background', msg: 'legacy two', meta: null, size: 70 });
      logs.add({ t: 300, v: '1.8.0', l: 1, c: 4, x: 0, m: 'current format in legacy store', e: null, s: 90 });
      tx.objectStore('meta').put({ k: 'bytesUsed', v: 999999 });
      await new Promise(resolve => {
        tx.oncomplete = resolve;
      });
      legacyDb.close();

      const idb = await loadIdb();
      const stats = await idb.getLogStats();

      expect(stats.entryCount).toBe(3);

      const db = await openRaw();
      const store = db.transaction(['logs'], 'readonly').objectStore('logs');

      expect(db.version).toBe(LOGGER_CONSTANTS.IDB.VERSION);
      expect(store.keyPath).toBe('i');
      expect([...store.indexNames].sort()).toEqual(['by-c', 'by-l', 'by-t', 'by-x']);
      db.close();

      const logsOut = await idb.readAllLogs();

      expect(logsOut.map(entry => entry.m)).toEqual(['legacy one', 'legacy two', 'current format in legacy store']);
      expect(logsOut[0]).toMatchObject({
        t: 100,
        l: LOGGER_CONSTANTS.LEVELS.WARN,
        c: LOGGER_CONSTANTS.CATEGORIES.WS,
        x: LOGGER_CONSTANTS.CONTEXT_IDS.popup,
        e: { a: 1 },
        v: null
      });
      expect(logsOut[1]).toMatchObject({
        l: LOGGER_CONSTANTS.LEVELS.ERROR,
        c: LOGGER_CONSTANTS.CATEGORIES.AUTOFILL,
        x: LOGGER_CONSTANTS.CONTEXT_IDS.background
      });
      expect(logsOut[2]).toMatchObject({ t: 300, v: '1.8.0', l: 1, c: 4, x: 0, s: 90 });

      for (const entry of logsOut) {
        expect(typeof entry.i).toBe('number');
        expect(typeof entry.s).toBe('number');
        expect(entry).not.toHaveProperty('id');
        expect(entry).not.toHaveProperty('ts');
        expect(entry).not.toHaveProperty('size');
      }

      const { bytesUsed, entries } = await readSnapshot();

      expect(bytesUsed).toBe(sumSizes(entries));
    });

    it('recomputes an inflated counter on upgrade for a database already in the current shape', async () => {
      const oldDb = await openRaw(LEGACY_VERSION, db => {
        const store = db.createObjectStore('logs', { keyPath: 'i', autoIncrement: true });

        store.createIndex('by-t', 't', { unique: false });
        store.createIndex('by-l', 'l', { unique: false });
        store.createIndex('by-c', 'c', { unique: false });
        store.createIndex('by-x', 'x', { unique: false });
        db.createObjectStore('meta', { keyPath: 'k' });
      });

      const tx = oldDb.transaction(['logs', 'meta'], 'readwrite');

      tx.objectStore('logs').add({ ...makeEntry(1), s: 500 });
      tx.objectStore('logs').add({ ...makeEntry(2), s: 600 });
      tx.objectStore('meta').put({ k: 'bytesUsed', v: TEST_MAX_BYTES * 5 });
      await new Promise(resolve => {
        tx.oncomplete = resolve;
      });
      oldDb.close();

      const idb = await loadIdb();
      const stats = await idb.getLogStats();

      expect(stats).toEqual({ entryCount: 2, bytesUsed: 1100 });
    });
  });

  describe('damaged or unexpected databases', () => {
    it('recreates the database when the object stores are missing', async () => {
      const broken = await openRaw(LOGGER_CONSTANTS.IDB.VERSION);

      broken.close();

      const idb = await loadIdb();

      await expect(idb.getLogStats()).resolves.toEqual({ entryCount: 0, bytesUsed: 0 });

      await idb.writeLogDirect(makeEntry(1));

      await expect(idb.getLogStats()).resolves.toMatchObject({ entryCount: 1 });
    });

    it('opens a database left at a newer version by a later build without losing its entries', async () => {
      const newer = await openRaw(LOGGER_CONSTANTS.IDB.VERSION + 1, db => {
        const store = db.createObjectStore('logs', { keyPath: 'i', autoIncrement: true });

        store.createIndex('by-t', 't', { unique: false });
        db.createObjectStore('meta', { keyPath: 'k' });
      });

      const tx = newer.transaction(['logs'], 'readwrite');

      tx.objectStore('logs').add({ ...makeEntry(1), s: 10 });
      await new Promise(resolve => {
        tx.oncomplete = resolve;
      });
      newer.close();

      const idb = await loadIdb();

      await expect(idb.getLogStats()).resolves.toMatchObject({ entryCount: 1 });
      await expect(idb.readAllLogs()).resolves.toHaveLength(1);
    });

    it('rejects getLogStats and readAllLogs when IndexedDB is unavailable instead of reporting zero logs', async () => {
      const idb = await loadIdb();

      delete globalThis.indexedDB;

      await expect(idb.getLogStats()).rejects.toThrow();
      await expect(idb.readAllLogs()).rejects.toThrow();
    });

    it('never throws from writeLogDirect when IndexedDB is unavailable', async () => {
      const idb = await loadIdb();

      delete globalThis.indexedDB;

      await expect(idb.writeLogDirect(makeEntry(1))).resolves.toBeUndefined();
    });
  });
});
