// SPDX-License-Identifier: BUSL-1.1
//
// Copyright © 2025 Two Factor Authentication Service, Inc.
// Licensed under the Business Source License 1.1
// See LICENSE file for full terms

const LOGS_INDEXES = Object.freeze([
  ['by-t', 't'],
  ['by-l', 'l'],
  ['by-c', 'c'],
  ['by-x', 'x']
]);

let dbPromise = null;
let trimPromise = null;
let trimRequested = false;

/**
* Checks whether IndexedDB exists in the current context.
* @return {boolean} True when IndexedDB is available.
*/
const isIdbAvailable = () => typeof indexedDB !== 'undefined';

/**
* Estimates the stored size of a log entry.
* @param {Object} entry - Log entry.
* @return {number} Size in bytes (JSON length).
*/
const estimateSize = entry => {
  try {
    return JSON.stringify(entry).length;
  } catch {
    return 256;
  }
};

/**
* Returns the stored size of an entry, estimating it when the entry has none.
* @param {Object} entry - Stored log entry.
* @return {number} Size in bytes.
*/
const entrySize = entry => typeof entry?.s === 'number' ? entry.s : estimateSize(entry);

/**
* Returns the index of a name in a list, or null when it is not there.
* @param {string[]} names - Names.
* @param {string} value - Name to look up.
* @return {number|null} Index or null.
*/
const indexOrNull = (names, value) => {
  const idx = names.indexOf(value);

  return idx === -1 ? null : idx;
};

/**
* Converts a stored entry (current or pre-1.8 format) into the current format, without its key.
* The first logger build stored `{ ts, level, cat, ctx, msg, meta, size }` keyed by `id`.
* @param {Object} entry - Stored entry.
* @return {Object} Entry in the current format.
*/
const toCurrentEntry = entry => {
  if (typeof entry.ts === 'number' && typeof entry.t !== 'number') {
    const migrated = {
      t: entry.ts,
      v: null,
      l: indexOrNull(LOGGER_CONSTANTS.LEVEL_NAMES, entry.level),
      c: indexOrNull(LOGGER_CONSTANTS.CATEGORY_NAMES, entry.cat),
      x: indexOrNull(LOGGER_CONSTANTS.CONTEXT_NAMES, entry.ctx),
      m: typeof entry.msg === 'string' ? entry.msg : String(entry.msg ?? ''),
      e: entry.meta ?? null
    };

    return { ...migrated, s: estimateSize(migrated) };
  }

  const rest = { ...entry };

  delete rest.id;
  delete rest.i;

  return { ...rest, s: entrySize(rest) };
};

/**
* Creates the logs object store with its indexes.
* @param {IDBDatabase} db - Database in a version change transaction.
* @return {IDBObjectStore} Created store.
*/
const createLogsStore = db => {
  const store = db.createObjectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS, { keyPath: 'i', autoIncrement: true });

  for (const [name, keyPath] of LOGS_INDEXES) {
    store.createIndex(name, keyPath, { unique: false });
  }

  return store;
};

/**
* Checks whether the logs store has the current key path and indexes.
* @param {IDBObjectStore} store - Logs store.
* @return {boolean} True for the current shape.
*/
const hasCurrentLogsShape = store => store.keyPath === 'i' && LOGS_INDEXES.every(([name]) => store.indexNames.contains(name));

/**
* Brings the database to the current schema inside the version change transaction.
* Version 1 databases created before the logger format change keep the old store
* (keyPath `id`, `by-ts` indexes), so their entries are rewritten into a new store.
* The bytesUsed counter is recomputed from the stored entries, which also repairs a
* counter inflated by the trimming bug of earlier builds.
* @param {IDBDatabase} db - Database being upgraded.
* @param {IDBTransaction} tx - Version change transaction.
* @return {void}
*/
const upgradeSchema = (db, tx) => {
  if (!db.objectStoreNames.contains(LOGGER_CONSTANTS.IDB.STORE_META)) {
    db.createObjectStore(LOGGER_CONSTANTS.IDB.STORE_META, { keyPath: 'k' });
  }

  const metaStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_META);

  if (!db.objectStoreNames.contains(LOGGER_CONSTANTS.IDB.STORE_LOGS)) {
    createLogsStore(db);
    metaStore.put({ k: LOGGER_CONSTANTS.IDB.META_BYTES_USED, v: 0 });

    return;
  }

  const oldStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
  const getAllReq = oldStore.getAll();

  getAllReq.onsuccess = () => {
    const stored = getAllReq.result || [];

    if (hasCurrentLogsShape(oldStore)) {
      const total = stored.reduce((acc, entry) => acc + entrySize(entry), 0);
      metaStore.put({ k: LOGGER_CONSTANTS.IDB.META_BYTES_USED, v: total });

      return;
    }

    const migrated = stored
      .map(toCurrentEntry)
      .sort((a, b) => (a.t || 0) - (b.t || 0));

    db.deleteObjectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
    const newStore = createLogsStore(db);
    let total = 0;

    for (const entry of migrated) {
      newStore.add(entry);
      total += entry.s;
    }

    metaStore.put({ k: LOGGER_CONSTANTS.IDB.META_BYTES_USED, v: total });
  };
};

/**
* Opens the logs database once.
* @param {number} [version] - Version to open; omitted opens the existing version.
* @return {Promise<IDBDatabase>} Open database.
*/
const openRequest = version => new Promise((resolve, reject) => {
  const req = typeof version === 'number'
    ? indexedDB.open(LOGGER_CONSTANTS.IDB.NAME, version)
    : indexedDB.open(LOGGER_CONSTANTS.IDB.NAME);
  let settled = false;

  req.onupgradeneeded = () => {
    upgradeSchema(req.result, req.transaction);
  };

  req.onsuccess = () => {
    const db = req.result;

    if (settled) {
      db.close();

      return;
    }

    settled = true;

    db.onversionchange = () => {
      db.close();
      dbPromise = null;
    };

    resolve(db);
  };

  req.onerror = () => {
    settled = true;
    reject(req.error || new Error('IDB open failed'));
  };

  req.onblocked = () => {
    settled = true;
    reject(new Error('IDB blocked'));
  };
});

/**
* Deletes the logs database.
* @return {Promise<void>} Resolves when deleted.
*/
const deleteDatabase = () => new Promise((resolve, reject) => {
  const req = indexedDB.deleteDatabase(LOGGER_CONSTANTS.IDB.NAME);

  req.onsuccess = () => resolve();
  req.onerror = () => reject(req.error || new Error('IDB delete failed'));
});

/**
* Checks whether the database has both object stores.
* @param {IDBDatabase} db - Open database.
* @return {boolean} True when both stores exist.
*/
const hasRequiredStores = db =>
  db.objectStoreNames.contains(LOGGER_CONSTANTS.IDB.STORE_LOGS) &&
  db.objectStoreNames.contains(LOGGER_CONSTANTS.IDB.STORE_META);

/**
* Opens the database, accepting one left at a newer version by a later build and
* recreating one whose object stores are missing (nothing readable is lost then).
* @return {Promise<IDBDatabase>} Open database with both stores.
*/
const openAndValidate = async () => {
  let db;

  try {
    db = await openRequest(LOGGER_CONSTANTS.IDB.VERSION);
  } catch (e) {
    if (e?.name !== 'VersionError') {
      throw e;
    }

    db = await openRequest();
  }

  if (hasRequiredStores(db)) {
    return db;
  }

  db.close();
  await deleteDatabase();

  return openRequest(LOGGER_CONSTANTS.IDB.VERSION);
};

/**
* Returns the shared database connection, opening it when needed.
* @return {Promise<IDBDatabase>} Open database.
*/
const openDb = () => {
  if (!isIdbAvailable()) {
    return Promise.reject(new Error('IDB not available'));
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = openAndValidate().catch(e => {
    dbPromise = null;
    throw e;
  });

  return dbPromise;
};

/**
* Wraps an IDB request in a promise.
* @param {IDBRequest} req - Request.
* @return {Promise<*>} Request result.
*/
const requestPromise = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/**
* Resolves when a transaction completes.
* @param {IDBTransaction} tx - Transaction.
* @return {Promise<void>} Completion promise.
*/
const transactionDone = tx => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error || new Error('IDB transaction aborted'));
});

let broadcastChannel = null;

/**
* Returns the logs broadcast channel, creating it when possible.
* @return {BroadcastChannel|null} Channel or null.
*/
const getBroadcastChannel = () => {
  if (broadcastChannel) {
    return broadcastChannel;
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      broadcastChannel = new BroadcastChannel(LOGGER_CONSTANTS.BROADCAST_CHANNEL);
    }
  } catch {
    broadcastChannel = null;
  }

  return broadcastChannel;
};

/**
* Posts a message on the logs broadcast channel.
* @param {Object} msg - Message.
* @return {void}
*/
const broadcast = msg => {
  try {
    const ch = getBroadcastChannel();

    if (ch) {
      ch.postMessage(msg);
    }
  } catch {}
};

/**
* Reads the bytesUsed counter.
* @param {IDBObjectStore} metaStore - Meta store.
* @return {Promise<number>} Counter value.
*/
const readBytesUsed = async metaStore => {
  const rec = await requestPromise(metaStore.get(LOGGER_CONSTANTS.IDB.META_BYTES_USED));

  return rec?.v || 0;
};

/**
* Writes the bytesUsed counter.
* @param {IDBObjectStore} metaStore - Meta store.
* @param {number} bytes - Counter value.
* @return {void}
*/
const writeBytesUsed = (metaStore, bytes) => {
  metaStore.put({ k: LOGGER_CONSTANTS.IDB.META_BYTES_USED, v: Math.max(0, bytes) });
};

/**
* Writes the time of the last trim.
* @param {IDBObjectStore} metaStore - Meta store.
* @param {number} ts - Timestamp.
* @return {void}
*/
const writeLastTrim = (metaStore, ts) => {
  metaStore.put({ k: LOGGER_CONSTANTS.IDB.META_LAST_TRIM, v: ts });
};

/**
* Trims the oldest entries once the stored logs exceed the limit.
* The size is recomputed from the entries inside the trim transaction: a counter
* passed in from a writer is stale when several writes cross the limit together,
* and trusting it made every trim of a burst delete another batch until the store
* was empty while the counter stayed above the limit.
* @param {IDBDatabase} db - Open database.
* @return {Promise<void>} Resolves when done.
*/
const trimOnce = async db => {
  const tx = db.transaction([LOGGER_CONSTANTS.IDB.STORE_LOGS, LOGGER_CONSTANTS.IDB.STORE_META], 'readwrite');
  const done = transactionDone(tx);
  const logsStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
  const metaStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_META);
  const source = logsStore.indexNames.contains('by-t') ? logsStore.index('by-t') : logsStore;

  const [entries, primaryKeys] = await Promise.all([
    requestPromise(source.getAll()),
    requestPromise(source.getAllKeys())
  ]);

  let bytes = entries.reduce((acc, entry) => acc + entrySize(entry), 0);
  let removedBytes = 0;

  if (bytes > LOGGER_CONSTANTS.MAX_BYTES) {
    const targetBytes = LOGGER_CONSTANTS.MAX_BYTES - LOGGER_CONSTANTS.TRIM_BATCH_BYTES;

    for (let idx = 0; idx < entries.length && bytes > targetBytes; idx++) {
      const size = entrySize(entries[idx]);

      logsStore.delete(primaryKeys[idx]);
      bytes -= size;
      removedBytes += size;
    }

    writeLastTrim(metaStore, Date.now());
  }

  writeBytesUsed(metaStore, bytes);

  await done;

  if (removedBytes > 0) {
    broadcast({ type: 'trim', removedBytes });
  }
};

/**
* Runs a trim, coalescing requests made while one is already running into one more pass.
* @param {IDBDatabase} db - Open database.
* @return {Promise<void>} Resolves when the store is within the limit.
*/
const requestTrim = db => {
  if (trimPromise) {
    trimRequested = true;

    return trimPromise;
  }

  trimPromise = (async () => {
    try {
      do {
        trimRequested = false;
        await trimOnce(db);
      } while (trimRequested);
    } finally {
      trimPromise = null;
    }
  })();

  return trimPromise;
};

/**
* Stores a log entry. Never throws: logging must not break the caller.
* @param {Object} entry - Log entry.
* @return {Promise<void>} Resolves when stored (or skipped).
*/
export const writeLogDirect = async entry => {
  if (!isIdbAvailable()) {
    return;
  }

  let db;

  try {
    db = await openDb();
  } catch {
    return;
  }

  const size = estimateSize(entry);
  const record = { ...entry, s: size };

  const tx = db.transaction([LOGGER_CONSTANTS.IDB.STORE_LOGS, LOGGER_CONSTANTS.IDB.STORE_META], 'readwrite');
  const logsStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
  const metaStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_META);

  const id = await requestPromise(logsStore.add(record));
  const stored = { ...record, i: id };

  const prev = await readBytesUsed(metaStore);
  const next = prev + size;
  writeBytesUsed(metaStore, next);

  await transactionDone(tx);

  broadcast({ type: 'append', entry: stored });

  if (next > LOGGER_CONSTANTS.MAX_BYTES) {
    try {
      await requestTrim(db);
    } catch {}
  }
};

/**
* Reads every stored log entry, oldest first.
* @return {Promise<Object[]>} Entries; rejects when the database cannot be read.
*/
export const readAllLogs = async () => {
  const db = await openDb();
  const tx = db.transaction([LOGGER_CONSTANTS.IDB.STORE_LOGS], 'readonly');
  const store = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
  // A database left at a newer version by a later build may lack the `by-t` index;
  // read the store then and sort by timestamp so the export order stays the same.
  const hasTimeIndex = store.indexNames.contains('by-t');
  const source = hasTimeIndex ? store.index('by-t') : store;

  const out = await requestPromise(source.getAll());

  if (!hasTimeIndex) {
    out.sort((a, b) => (a.t || 0) - (b.t || 0));
  }

  return out;
};

/**
* Returns the number of stored entries and the bytesUsed counter.
* @return {Promise<{ entryCount: number, bytesUsed: number }>} Stats; rejects when the database cannot be read.
*/
export const getLogStats = async () => {
  const db = await openDb();
  const tx = db.transaction([LOGGER_CONSTANTS.IDB.STORE_LOGS, LOGGER_CONSTANTS.IDB.STORE_META], 'readonly');
  const logsStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS);
  const metaStore = tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_META);

  const [entryCount, bytesRec] = await Promise.all([
    requestPromise(logsStore.count()),
    requestPromise(metaStore.get(LOGGER_CONSTANTS.IDB.META_BYTES_USED))
  ]);

  return {
    entryCount,
    bytesUsed: bytesRec?.v || 0
  };
};

/**
* Removes every stored entry and resets the counter.
* @return {Promise<void>} Resolves when cleared.
*/
export const clearLogs = async () => {
  if (!isIdbAvailable()) {
    return;
  }

  let db;

  try {
    db = await openDb();
  } catch {
    return;
  }

  const tx = db.transaction([LOGGER_CONSTANTS.IDB.STORE_LOGS, LOGGER_CONSTANTS.IDB.STORE_META], 'readwrite');
  tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_LOGS).clear();
  tx.objectStore(LOGGER_CONSTANTS.IDB.STORE_META).put({ k: LOGGER_CONSTANTS.IDB.META_BYTES_USED, v: 0 });

  await transactionDone(tx);

  broadcast({ type: 'clear' });
};
